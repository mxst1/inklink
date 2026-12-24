import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { BOLD, DESK_DARK, INK, MARKERS, PAPER, YELLOW } from "../theme";

// Tools stand in the tray and pop up when you pick them.
function Tool({ on, label, onPress, children, width = 34 }) {
	const up = useSharedValue(on ? 1 : 0);
	useEffect(() => {
		up.value = withSpring(on ? 1 : 0, { damping: 11, stiffness: 220 });
	}, [on, up]);
	const lift = useAnimatedStyle(() => ({ transform: [{ translateY: 26 - 24 * up.value }] }));
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={label}
			aria-selected={on}
			onPress={onPress}
			style={{ width, height: 74, alignItems: "center", overflow: "hidden" }}
		>
			<Animated.View style={[{ alignItems: "center" }, lift]}>{children}</Animated.View>
		</Pressable>
	);
}

export default function Markers({ color, onColor, eraser, onEraser, size, onSize, canUndo, onUndo }) {
	return (
		<View style={styles.tray}>
			{MARKERS.map((m) => (
				<Tool key={m.color} on={!eraser && m.color === color} label={`${m.name} marker`} onPress={() => onColor(m.color)}>
					<View style={[styles.nib, { backgroundColor: m.color }]} />
					<View style={styles.neck} />
					<View style={[styles.barrel, { backgroundColor: m.color }]} />
				</Tool>
			))}
			<Tool on={eraser} label="Eraser" onPress={onEraser} width={42}>
				<View style={styles.rubber} />
				<View style={styles.sleeve} />
			</Tool>
			<Pressable accessibilityRole="button" accessibilityLabel="Change line thickness" onPress={onSize} style={styles.round}>
				<View style={{ width: 26, height: [3, 7, 14][size], borderRadius: 7, backgroundColor: INK }} />
			</Pressable>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel="Undo your last stroke"
				onPress={onUndo}
				disabled={!canUndo}
				style={[styles.round, !canUndo && { opacity: 0.4 }]}
			>
				<Text style={styles.undo}>↩</Text>
			</Pressable>
		</View>
	);
}

const styles = StyleSheet.create({
	tray: {
		flexDirection: "row",
		alignItems: "flex-end",
		alignSelf: "center",
		height: 74,
		paddingHorizontal: 8,
		borderBottomWidth: 12,
		borderBottomColor: DESK_DARK,
	},
	nib: { width: 10, height: 13, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 2, borderBottomWidth: 0, borderColor: INK },
	neck: { width: 18, height: 9, backgroundColor: INK, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
	barrel: { width: 26, height: 70, borderWidth: 2, borderColor: INK, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
	rubber: { width: 32, height: 20, backgroundColor: PAPER, borderWidth: 2, borderColor: INK, borderTopLeftRadius: 8, borderTopRightRadius: 8 },
	sleeve: { width: 36, height: 70, backgroundColor: YELLOW, borderWidth: 2, borderColor: INK, marginTop: -2 },
	round: { width: 42, height: 42, marginLeft: 4, marginBottom: 8, borderRadius: 21, backgroundColor: PAPER, alignItems: "center", justifyContent: "center" },
	undo: { fontFamily: BOLD, fontSize: 20, color: INK },
});
