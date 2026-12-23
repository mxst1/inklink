import { Platform } from "react-native";
import * as Linking from "expo-linking";

export function shareLink(code) {
	const site =
		Platform.OS === "web"
			? window.location.origin
			: process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/$/, "");
	return site ? `${site}/join/${code}` : Linking.createURL(`/join/${code}`);
}

// Where to go after signing in. Only our own screens, so a crafted link
// can't send someone to another site.
export function safeNext(next) {
	return typeof next === "string" && /^\/(create|join\/[0-9a-f-]{36}|canvas\?id=[0-9a-f-]{36})$/i.test(next)
		? next
		: "/dashboard";
}
