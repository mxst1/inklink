import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../src/lib/AuthProvider";
import { supabase } from "../../src/services/supabase/auth";

/** Opening a share link: signs you in if needed, then adds you to the canvas. */
export default function JoinScreen() {
	const { code } = useLocalSearchParams();
	const { user, loading } = useAuth();
	const [problem, setProblem] = useState(null);
	const userId = user?.id;

	useEffect(() => {
		if (loading) return;
		if (!userId) {
			router.replace({
				pathname: "/auth",
				params: { mode: "signup", next: `/join/${code}` },
			});
			return;
		}
		let open = true;
		supabase.rpc("join_drawing_by_invite", { invite_token: code }).then(({ data, error }) => {
			if (!open) return;
			if (!error) return router.replace(`/canvas?id=${data}`);
			// P0001 is a message we wrote ourselves in the database.
			setProblem(
				error.code === "P0001"
					? error.message
					: error.code === "22P02"
						? "This link isn't complete. Ask for it again."
						: "Couldn't join. Check your connection and open the link again.",
			);
		});
		return () => {
			open = false;
		};
	}, [code, userId, loading]);

	return (
		<View style={styles.root}>
			<Text style={styles.text}>{problem ?? "Joining canvas…"}</Text>
			{problem && (
				<Pressable style={styles.button} onPress={() => router.replace("/dashboard")}>
					<Text style={styles.buttonText}>Go to your canvases</Text>
				</Pressable>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	root: {
		flex: 1,
		backgroundColor: "#0F0C12",
		alignItems: "center",
		justifyContent: "center",
		gap: 20,
		padding: 24,
	},
	text: { color: "#F0EAF5", fontSize: 18, textAlign: "center" },
	button: {
		backgroundColor: "#E8779A",
		borderRadius: 12,
		paddingHorizontal: 20,
		paddingVertical: 14,
	},
	buttonText: { color: "#1A0A11", fontWeight: "700" },
});
