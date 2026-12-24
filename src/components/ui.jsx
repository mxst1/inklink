import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { BOLD, DESK, FAINT, FONT, INK, PAPER, personColor } from "../theme";

export function Button({ title, onPress, kind = "solid", disabled, style }) {
	return (
		<Pressable
			accessibilityRole="button"
			onPress={onPress}
			disabled={disabled}
			style={({ pressed, hovered }) => [
				styles.button,
				kind === "solid" ? styles.solid : styles.outline,
				hovered && { transform: [{ translateY: -2 }] },
				(pressed || disabled) && { opacity: 0.6 },
				style,
			]}
		>
			<Text style={[styles.buttonText, kind === "solid" && { color: PAPER }]}>{title}</Text>
		</Pressable>
	);
}

export function Field({ label, style, ...input }) {
	return (
		<View style={[{ gap: 4 }, style]}>
			<Text style={styles.label}>{label}</Text>
			<TextInput
				accessibilityLabel={label}
				placeholderTextColor="#9C8A99"
				selectionColor={DESK}
				style={styles.input}
				{...input}
			/>
		</View>
	);
}

export function Person({ id, name, size = 30, label = true }) {
	return (
		<View
			accessibilityLabel={label ? name : undefined}
			style={{
				width: size,
				height: size,
				borderRadius: size / 2,
				backgroundColor: personColor(id),
				borderWidth: 2,
				borderColor: INK,
				alignItems: "center",
				justifyContent: "center",
			}}
		>
			<Text style={{ fontFamily: BOLD, fontSize: size * 0.45, color: INK }}>
				{(name || "?").trim().charAt(0).toUpperCase() || "?"}
			</Text>
		</View>
	);
}

export function Logo({ onPress }) {
	return (
		<Pressable accessibilityRole="link" accessibilityLabel="InkLink home" onPress={onPress} disabled={!onPress} style={{ alignSelf: "flex-start" }}>
			<Text style={styles.logo}>InkLink</Text>
		</Pressable>
	);
}

/** Full-screen message, for loading and for things that went wrong. */
export function Message({ children, action, onPress }) {
	return (
		<View style={styles.message}>
			<Text style={styles.messageText}>{children}</Text>
			{action && <Button title={action} onPress={onPress} />}
		</View>
	);
}

const styles = StyleSheet.create({
	button: {
		minHeight: 50,
		paddingHorizontal: 24,
		borderRadius: 25,
		borderWidth: 3,
		borderColor: INK,
		alignItems: "center",
		justifyContent: "center",
	},
	solid: { backgroundColor: INK },
	outline: { backgroundColor: "transparent" },
	buttonText: { fontFamily: BOLD, fontSize: 17, color: INK },
	label: { fontFamily: BOLD, fontSize: 15, color: INK },
	input: {
		fontFamily: FONT,
		fontSize: 18,
		color: INK,
		height: 48,
		borderBottomWidth: 3,
		borderBottomColor: INK,
		outlineStyle: "none",
	},
	logo: { fontFamily: BOLD, fontSize: 28, lineHeight: 36, color: INK },
	message: {
		flex: 1,
		backgroundColor: DESK,
		alignItems: "center",
		justifyContent: "center",
		gap: 22,
		padding: 28,
	},
	messageText: { fontFamily: BOLD, fontSize: 22, lineHeight: 30, color: INK, textAlign: "center", maxWidth: 420 },
});
