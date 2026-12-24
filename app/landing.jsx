import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Markers from "../src/components/Markers";
import Sheet from "../src/components/Sheet";
import { Button, Logo } from "../src/components/ui";
import { useDoodles } from "../src/lib/useDoodles";
import { BOLD, DESK, FONT, INK, PAPER } from "../src/theme";

const SIZES = [6, 14, 30];
let count = 0;
const newId = () => `me-${++count}`;

export default function Landing() {
	const insets = useSafeAreaInsets();
	const { width, height } = useWindowDimensions();
	const wide = width >= 900;
	const sheet = Math.floor(wide ? Math.min(width * 0.5, height - 170, 760) : Math.min(width - 32, height * 0.46));

	const { done, live } = useDoodles();
	const [mine, setMine] = useState([]);
	const [color, setColor] = useState("#7C6AFB");
	const [size, setSize] = useState(1);
	const [eraser, setEraser] = useState(false);
	const strokes = useMemo(() => [...done, ...mine], [done, mine]);

	return (
		<ScrollView
			style={{ backgroundColor: DESK }}
			contentContainerStyle={[
				styles.page,
				wide && styles.pageWide,
				{ paddingTop: insets.top + (wide ? 24 : 14), paddingBottom: insets.bottom + 24 },
			]}
		>
			<View style={[styles.words, wide && styles.wordsWide]}>
				<Logo />
				<Text style={[styles.headline, wide && { fontSize: Math.min(92, width * 0.065), lineHeight: Math.min(94, width * 0.067) }]}>
					Draw with your friends.
				</Text>
				{wide && <Pitch />}
			</View>
			<View style={{ gap: 12 }}>
				<Sheet
					width={sheet}
					height={sheet}
					zoom={false}
					strokes={strokes}
					live={live}
					isEraser={eraser}
					pen={{
						color: eraser ? PAPER : color,
						width: SIZES[size] * (eraser ? 2.5 : 1),
						newId,
						onDraw: () => {},
						onFinish: (s) => setMine((all) => [...all, s]),
					}}
				/>
				<Markers
					color={color}
					onColor={(c) => {
						setColor(c);
						setEraser(false);
					}}
					eraser={eraser}
					onEraser={() => setEraser(true)}
					size={size}
					onSize={() => setSize((s) => (s + 1) % SIZES.length)}
					canUndo={mine.length > 0}
					onUndo={() => setMine((all) => all.slice(0, -1))}
				/>
			</View>
			{!wide && <Pitch />}
		</ScrollView>
	);
}

function Pitch() {
	return (
		<View style={{ gap: 20, alignSelf: "stretch" }}>
			<Text style={styles.body}>
				Share a link and everyone draws on the same canvas, live. You can try the markers without an account.
			</Text>
			<View style={styles.buttons}>
				<Button title="Create account" onPress={() => router.push("/auth?mode=signup")} />
				<Button title="Sign in" kind="outline" onPress={() => router.push("/auth?mode=login")} />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	page: { flexGrow: 1, alignItems: "center", gap: 16, paddingHorizontal: 16 },
	pageWide: { flexDirection: "row", justifyContent: "center", gap: 64, paddingHorizontal: 48 },
	words: { alignSelf: "stretch", gap: 8 },
	wordsWide: { alignSelf: "center", flexShrink: 1, maxWidth: 520, gap: 26 },
	headline: { fontFamily: BOLD, fontSize: 38, lineHeight: 42, color: INK },
	body: { fontFamily: FONT, fontSize: 19, lineHeight: 28, color: INK, maxWidth: 440 },
	buttons: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
});
