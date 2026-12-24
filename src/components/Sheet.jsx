import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Canvas from "./canvas/Canvas";
import { fitView, isZoomed, moveView } from "../lib/view.mjs";
import { BOLD, INK, PAPER, personColor } from "../theme";

/** The desk with a sheet of paper on it, and a name tag following each friend's pen. */
export default function Sheet({ width, height, zoom = true, strokes, live, isEraser, pen, children }) {
	const [view, setView] = useState(() => fitView(width, height));
	const zoomed = isZoomed(view, width, height);

	useEffect(() => setView(fitView(width, height)), [width, height]);

	const onMove = useCallback(
		(start, from, to, factor) => setView(moveView(start, from, to, factor, width, height)),
		[width, height],
	);
	const step = (factor) => {
		const middle = { x: width / 2, y: height / 2 };
		setView((v) => moveView(v, middle, middle, factor, width, height));
	};

	return (
		<View style={{ width, height }}>
			<Canvas
				width={width}
				height={height}
				view={view}
				onMove={zoom ? onMove : undefined}
				strokes={strokes}
				live={live}
				isEraser={isEraser}
				pen={pen}
			/>
			{live.map((s) => {
				const x = view.x + s.points[s.points.length - 2] * view.scale;
				const y = view.y + s.points[s.points.length - 1] * view.scale;
				if (x < 0 || y < 0 || x > width || y > height) return null;
				return (
					<View
						key={s.id}
						style={[
							styles.tag,
							{ backgroundColor: personColor(s.user_id), top: Math.min(height - 28, y + 10) },
							x > width * 0.7 ? { right: width - x + 8 } : { left: x + 8 },
						]}
					>
						<Text style={styles.tagText} numberOfLines={1}>
							{s.name || "Friend"}
						</Text>
					</View>
				);
			})}
			{children}
			{zoom && (zoomed || (Platform.OS === "web" && width >= 700)) && (
				<View style={styles.zoom}>
					{zoomed && (
						<Pressable accessibilityRole="button" onPress={() => setView(fitView(width, height))} style={[styles.zoomButton, { width: 58 }]}>
							<Text style={styles.zoomText}>Fit</Text>
						</Pressable>
					)}
					<Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={() => step(1 / 1.5)} disabled={!zoomed} style={[styles.zoomButton, !zoomed && { opacity: 0.4 }]}>
						<View style={styles.bar} />
					</Pressable>
					<Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={() => step(1.5)} style={styles.zoomButton}>
						<View style={styles.bar} />
						<View style={[styles.bar, { position: "absolute", transform: [{ rotate: "90deg" }] }]} />
					</Pressable>
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	tag: {
		position: "absolute",
		pointerEvents: "none",
		maxWidth: 130,
		paddingHorizontal: 9,
		paddingVertical: 2,
		borderRadius: 12,
		borderTopLeftRadius: 2,
	},
	tagText: { fontFamily: BOLD, fontSize: 13, color: INK },
	zoom: { position: "absolute", right: 0, bottom: 4, flexDirection: "row", gap: 6 },
	zoomButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: PAPER, borderWidth: 2, borderColor: INK, alignItems: "center", justifyContent: "center" },
	zoomText: { fontFamily: BOLD, fontSize: 15, color: INK },
	bar: { width: 16, height: 3, borderRadius: 2, backgroundColor: INK },
});
