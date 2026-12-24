import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { ShantellSans_500Medium } from "@expo-google-fonts/shantell-sans/500Medium";
import { ShantellSans_800ExtraBold } from "@expo-google-fonts/shantell-sans/800ExtraBold";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useAuth, AuthProvider } from "../src/lib/AuthProvider";
import { DESK } from "../src/theme";

export default function RootLayout() {
	const [loaded, failed] = useFonts({ ShantellSans_500Medium, ShantellSans_800ExtraBold });
	return (
		<GestureHandlerRootView style={{ flex: 1, backgroundColor: DESK }}>
			<StatusBar style="dark" />
			<AuthProvider>
				<Screens ready={loaded || !!failed} />
			</AuthProvider>
		</GestureHandlerRootView>
	);
}

function Screens({ ready }) {
	const { loading } = useAuth();
	if (loading || !ready) return <View style={{ flex: 1, backgroundColor: DESK }} />;
	return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: DESK } }} />;
}
