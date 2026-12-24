import { router } from "expo-router";
import { Message } from "../src/components/ui";

export default function NotFound() {
	return (
		<Message action="Go to InkLink" onPress={() => router.replace("/")}>
			There's nothing at this address.
		</Message>
	);
}
