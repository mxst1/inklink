import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Preview from "../src/components/canvas/Preview";
import { Button, Logo, Message, Person } from "../src/components/ui";
import { useAuth } from "../src/lib/AuthProvider";
import { fromRow } from "../src/lib/strokes.mjs";
import { supabase } from "../src/services/supabase/auth";
import { BOLD, DESK, DESK_DARK, FONT, INK, PAPER } from "../src/theme";

function when(date) {
	const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
	if (days <= 0) return "Today";
	if (days === 1) return "Yesterday";
	return new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function DashboardScreen() {
	const insets = useSafeAreaInsets();
	const { width } = useWindowDimensions();
	const { user, loading: userLoading } = useAuth();
	const userId = user?.id;

	const [drawings, setDrawings] = useState(null);
	const [previews, setPreviews] = useState({});
	const [failed, setFailed] = useState(false);
	const [refreshing, setRefreshing] = useState(false);

	useEffect(() => {
		if (!userLoading && !user) router.replace("/auth?mode=login");
	}, [user, userLoading]);

	const load = useCallback(async () => {
		if (!userId) return;
		const { data, error } = await supabase
			.from("drawings")
			.select("id, name, owner_id, updated_at, participants:drawing_participants (user_id)")
			.order("updated_at", { ascending: false });
		setFailed(!!error);
		if (error) return console.error("Loading drawings failed:", error.message);
		setDrawings(data);
		// Each preview appears as soon as it's ready.
		data.slice(0, 24).forEach(async (d) => {
			const { data: rows } = await supabase
				.from("strokes")
				.select("id, user_id, points, color, stroke_width")
				.eq("drawing_id", d.id)
				.order("seq")
				.range(0, 399);
			if (rows) setPreviews((all) => ({ ...all, [d.id]: rows.map(fromRow) }));
		});
	}, [userId]);

	useFocusEffect(
		useCallback(() => {
			load();
		}, [load]),
	);

	const signOut = () => {
		const go = async () => {
			await supabase.auth.signOut();
			router.replace("/");
		};
		if (Platform.OS === "web") {
			if (window.confirm("Sign out of InkLink?")) go();
		} else {
			Alert.alert("Sign out of InkLink?", undefined, [
				{ text: "Cancel", style: "cancel" },
				{ text: "Sign out", onPress: go },
			]);
		}
	};

	if (failed && !drawings) {
		return (
			<Message action="Try again" onPress={load}>
				Your drawings didn't load. Check your connection.
			</Message>
		);
	}
	if (userLoading || !drawings) return <Message>Loading…</Message>;

	const page = Math.min(width, 1160) - 32;
	const columns = page > 900 ? 4 : page > 640 ? 3 : 2;
	const gap = page > 640 ? 28 : 16;
	const w = Math.floor((page - gap * (columns - 1)) / columns);
	const paper = { width: w, height: Math.round(w * 0.8) };
	const name = user?.user_metadata?.name || user?.email;

	return (
		<ScrollView
			style={{ backgroundColor: DESK }}
			contentContainerStyle={[styles.page, { width: page + 32, paddingTop: insets.top + 18, paddingBottom: insets.bottom + 40 }]}
			refreshControl={
				<RefreshControl
					refreshing={refreshing}
					onRefresh={async () => {
						setRefreshing(true);
						await load();
						setRefreshing(false);
					}}
				/>
			}
		>
			<View style={styles.top}>
				<Logo />
				<Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={signOut} hitSlop={8}>
					<Person id={userId} name={name} size={42} />
				</Pressable>
			</View>

			<Text style={styles.heading}>{drawings.length ? "Your drawings" : "Create your first drawing"}</Text>

			<View style={[styles.grid, { gap }]}>
				<Pressable
					accessibilityRole="button"
					onPress={() => router.push("/create")}
					style={({ pressed, hovered }) => [{ width: w }, hovered && styles.lift, pressed && { opacity: 0.6 }]}
				>
					<View style={[styles.blank, paper]}>
						<View style={styles.plus} />
						<View style={[styles.plus, { transform: [{ rotate: "90deg" }], marginTop: -8 }]} />
					</View>
					<Text style={styles.name}>New drawing</Text>
				</Pressable>

				{drawings.map((d) => (
					<Pressable
						key={d.id}
						accessibilityRole="button"
						onPress={() => router.push(`/canvas?id=${d.id}`)}
						style={({ pressed, hovered }) => [{ width: w }, hovered && styles.lift, pressed && { opacity: 0.6 }]}
					>
						<View style={[styles.paper, paper]}>
							<Preview strokes={previews[d.id] ?? []} {...paper} />
						</View>
						<Text style={styles.name} numberOfLines={1}>
							{d.name || "Untitled drawing"}
						</Text>
						<Text style={styles.meta} numberOfLines={1}>
							{when(d.updated_at)}
							{d.owner_id !== userId ? ", shared with you" : d.participants.length > 1 ? `, ${d.participants.length} people` : ""}
						</Text>
					</Pressable>
				))}
			</View>
			{failed && <Button title="Couldn't refresh. Try again" kind="outline" onPress={load} style={{ marginTop: 28 }} />}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	page: { alignSelf: "center", paddingHorizontal: 16 },
	top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
	heading: { fontFamily: BOLD, fontSize: 34, lineHeight: 42, color: INK, marginTop: 30, marginBottom: 20 },
	grid: { flexDirection: "row", flexWrap: "wrap" },
	paper: { backgroundColor: PAPER, borderRadius: 6, overflow: "hidden" },
	blank: { borderRadius: 6, backgroundColor: DESK_DARK, alignItems: "center", justifyContent: "center" },
	plus: { width: 52, height: 8, borderRadius: 4, backgroundColor: PAPER },
	lift: { transform: [{ translateY: -5 }] },
	name: { fontFamily: BOLD, fontSize: 17, lineHeight: 24, color: INK, marginTop: 9 },
	meta: { fontFamily: FONT, fontSize: 14, lineHeight: 20, color: INK },
});
