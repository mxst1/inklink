import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Message } from "../../src/components/ui";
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

	if (!problem) return <Message>Joining the drawing…</Message>;
	return (
		<Message action="Go to your drawings" onPress={() => router.replace("/dashboard")}>
			{problem}
		</Message>
	);
}
