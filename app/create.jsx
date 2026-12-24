import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Button, Field } from "../src/components/ui";
import { useAuth } from "../src/lib/AuthProvider";
import { supabase } from "../src/services/supabase/auth";
import { BOLD, DESK, FAINT, FONT, INK, PAPER } from "../src/theme";

const IDEAS = ["Game night", "Brainstorm", "Just for fun", "Art session"];

export default function CreateScreen() {
	const { user, loading } = useAuth();
	const [title, setTitle] = useState("");
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState(null);

	useEffect(() => {
		if (!loading && !user) {
			router.replace({ pathname: "/auth", params: { mode: "signup", next: "/create" } });
		}
	}, [user, loading]);

	const createDrawing = async () => {
		if (busy || !user) return;
		setBusy(true);
		setProblem(null);
		const { data: drawing, error } = await supabase
			.from("drawings")
			.insert({ owner_id: user.id, name: title.trim() || "Untitled drawing" })
			.select("id")
			.single();
		if (drawing) {
			const { error: participantError } = await supabase
				.from("drawing_participants")
				.insert({ drawing_id: drawing.id, user_id: user.id, role: "owner" });
			// Owners can use their canvas either way, so don't stop here.
			if (participantError) console.error("Adding the owner failed:", participantError.message);
		}
		setBusy(false);

		if (error) {
			console.error("Creating a drawing failed:", error.message);
			setProblem("The drawing wasn't created. Check your connection and try again.");
			return;
		}
		router.replace(`/canvas?id=${drawing.id}`);
	};

	return (
		<KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
			<View style={styles.paper}>
				<Text style={styles.title}>New drawing</Text>
				<Field
					label="Name"
					placeholder="Untitled drawing"
					value={title}
					onChangeText={setTitle}
					onSubmitEditing={createDrawing}
					maxLength={60}
					returnKeyType="done"
					autoFocus={Platform.OS === "web"}
				/>
				<View style={styles.ideas}>
					{IDEAS.map((idea) => (
						<Pressable key={idea} accessibilityRole="button" onPress={() => setTitle(idea)} style={styles.idea}>
							<Text style={styles.ideaText}>{idea}</Text>
						</Pressable>
					))}
				</View>
				<Text style={styles.note}>Saves automatically. Up to 8 people can draw on it.</Text>
				{problem && <Text style={styles.problem}>{problem}</Text>}
				<Button title={busy ? "Creating…" : "Start drawing"} onPress={createDrawing} disabled={busy} />
				<Button
					title="Cancel"
					kind="outline"
					onPress={() => (router.canGoBack() ? router.back() : router.replace("/dashboard"))}
				/>
			</View>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1, backgroundColor: DESK, alignItems: "center", justifyContent: "center", padding: 16 },
	paper: { width: "100%", maxWidth: 460, backgroundColor: PAPER, borderRadius: 6, padding: 28, gap: 18 },
	title: { fontFamily: BOLD, fontSize: 34, lineHeight: 42, color: INK },
	ideas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	idea: { minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, borderColor: INK },
	ideaText: { fontFamily: FONT, fontSize: 15, color: INK },
	note: { fontFamily: FONT, fontSize: 15, lineHeight: 22, color: FAINT },
	problem: { fontFamily: BOLD, fontSize: 15, lineHeight: 22, color: "#B3123F" },
});
