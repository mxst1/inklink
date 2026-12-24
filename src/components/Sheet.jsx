import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Canvas from "./canvas/Canvas";
import { baseScale, homeView, lookAt, moveView } from "../lib/view.mjs";
import { BOLD, INK, PAPER, personColor } from "../theme";

/**
 * The paper you draw on. It has no edges unless `zoom` is off, as on the landing page.
 * A name tag follows each friend's pen, and waits at the edge if they're off your screen.
 */
export default function Sheet({ width, height, zoom = true, ready = true, goTo, strokes, live, eraser, pen, children }) {
	const [view, setView] = useState(() => homeView([], width, height));
	const [moved, setMoved] = useState(false);
	const latest = useRef();
	latest.current = { strokes, moved };

	const goHome = useCallback(() => {
		setView(homeView(latest.current.strokes, width, height));
		setMoved(false);
	}, [width, height]);

	// Open on the whole drawing once it has loaded.
	const opened = useRef(false);
	useEffect(() => {
		if (!zoom || !ready || opened.current) return;
		opened.current = true;
		goHome();
	}, [zoom, ready, goHome]);

	// When the window changes size, keep looking at the same spot.
	const before = useRef({ width, height });
	useEffect(() => {
		const old = before.current;
		before.current = { width, height };
		if (old.width === width && old.height === height) return;
		if (!zoom) setView(homeView([], width, height));
		else if (!latest.current.moved) goHome();
		else setView((v) => ({ ...v, x: v.x + (width - old.width) / 2, y: v.y + (height - old.height) / 2 }));
	}, [width, height, zoom, goHome]);

	const onMove = useCallback(
		(start, from, to, factor) => {
			setMoved(true);
			setView(moveView(start, from, to, factor, width, height));
		},
		[width, height],
	);
	const step = (factor) => {
		const middle = { x: width / 2, y: height / 2 };
		setMoved(true);
		setView((v) => moveView(v, middle, middle, factor, width, height));
	};
	const look = useCallback(
		(stroke) => {
			setMoved(true);
			setView((v) => lookAt(stroke, v, width, height));
		},
		[width, height],
	);
	useEffect(() => {
		if (goTo) look(goTo.stroke);
	}, [goTo]);

	// The marker keeps its size on your screen, so it's usable at any zoom.
	const sized = { ...pen, width: (pen.width * (zoom ? baseScale(width, height) : 1)) / (zoom ? view.scale : 1) };

	return (
		<View style={[styles.paper, { width, height }]}>
			<Canvas
				width={width}
				height={height}
				view={view}
				onMove={zoom ? onMove : undefined}
				strokes={strokes}
				live={live}
				eraser={eraser}
				pen={sized}
			/>
			{live.map((s) => (
				<Tag key={s.id} stroke={s} view={view} width={width} height={height} onPress={look} />
			))}
			{children}
			{zoom && (moved || (Platform.OS === "web" && width >= 700)) && (
				<View style={styles.zoom}>
					{moved && (
						<Pressable accessibilityRole="button" onPress={goHome} style={[styles.zoomButton, { width: 58 }]}>
							<Text style={styles.zoomText}>Fit</Text>
						</Pressable>
					)}
					<Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={() => step(1 / 1.5)} style={styles.zoomButton}>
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

function Tag({ stroke, view, width, height, onPress }) {
	const point = stroke.points.slice(-2);
	const x = view.x + point[0] * view.scale;
	const y = view.y + point[1] * view.scale;
	const name = stroke.name || "Friend";
	const color = { backgroundColor: personColor(stroke.user_id) };

	if (x >= 0 && y >= 0 && x <= width && y <= height) {
		const side = x > width * 0.7 ? { right: width - x + 8 } : { left: x + 8 };
		return (
			<View style={[styles.tag, styles.pen, color, side, { top: Math.min(height - 28, y + 10) }]}>
				<Text style={styles.tagText} numberOfLines={1}>
					{name}
				</Text>
			</View>
		);
	}

	// Off the screen: wait at the nearest edge and point the way.
	const [dx, dy] = [x - width / 2, y - height / 2];
	const sideways = Math.abs(dx) * height > Math.abs(dy) * width;
	const arrow = sideways ? (dx < 0 ? "←" : "→") : dy < 0 ? "↑" : "↓";
	const place = {
		...(sideways ? (dx < 0 ? { left: 8 } : { right: 8 }) : { left: Math.max(8, Math.min(width - 120, x - 40)) }),
		...(sideways ? { top: Math.max(8, Math.min(height - 100, y - 18)) } : dy < 0 ? { top: 8 } : { bottom: 56 }),
	};
	return (
		<Pressable accessibilityRole="button" accessibilityLabel={`Go to ${name}`} onPress={() => onPress(stroke)} style={[styles.tag, styles.away, color, place]}>
			<Text style={styles.tagText} numberOfLines={1}>
				{arrow === "←" ? `${arrow} ${name}` : `${name} ${arrow}`}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	paper: { borderRadius: 6, overflow: "hidden", backgroundColor: PAPER },
	tag: { position: "absolute", maxWidth: 150, paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12 },
	pen: { pointerEvents: "none", borderTopLeftRadius: 2 },
	away: { minHeight: 36, borderRadius: 18, paddingHorizontal: 13, justifyContent: "center", borderWidth: 2, borderColor: INK },
	tagText: { fontFamily: BOLD, fontSize: 13, color: INK },
	zoom: { position: "absolute", right: 8, bottom: 8, flexDirection: "row", gap: 6 },
	zoomButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: PAPER, borderWidth: 2, borderColor: INK, alignItems: "center", justifyContent: "center" },
	zoomText: { fontFamily: BOLD, fontSize: 15, color: INK },
	bar: { width: 16, height: 3, borderRadius: 2, backgroundColor: INK },
});
