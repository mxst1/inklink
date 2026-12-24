import { memo, useMemo, useRef } from "react";
import { View } from "react-native";
import { Canvas as SkiaCanvas, Fill, Group, Path, Points, Skia, vec } from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { PAPER, isEraser, strokeBox, tracePath } from "../../lib/strokes.mjs";
import { usePen } from "../../lib/usePen";
import { dotGap } from "../../lib/view.mjs";

const Stroke = memo(function Stroke({ stroke, least }) {
	const path = useMemo(() => {
		const p = Skia.Path.Make();
		tracePath(p, stroke.points);
		return p;
	}, [stroke.points]);
	return (
		<Path
			path={path}
			color={stroke.color}
			// Erasing removes ink and leaves the paper's dots alone.
			blendMode={isEraser(stroke) ? "clear" : "srcOver"}
			style="stroke"
			// Zoomed far out, thin lines would fade away. Keep them at least a pixel wide.
			strokeWidth={isEraser(stroke) ? stroke.width : Math.max(stroke.width, least)}
			strokeCap="round"
			strokeJoin="round"
		/>
	);
});

export default function Canvas({ width, height, view, onMove, strokes, live, pen }) {
	const { active, start, move, end, cancel } = usePen({ view, ...pen });
	const grab = useRef(null);

	const dots = useMemo(() => {
		if (!onMove) return [];
		const gap = dotGap(view.scale) * view.scale;
		const all = [];
		for (let x = ((view.x % gap) + gap) % gap; x < width; x += gap)
			for (let y = ((view.y % gap) + gap) % gap; y < height; y += gap) all.push(vec(x, y));
		return all;
	}, [view, width, height, !!onMove]);

	// Only what's on the screen
	const seen = strokes.filter((s) => {
		const b = strokeBox(s);
		return (
			b.x2 * view.scale + view.x > 0 &&
			b.y2 * view.scale + view.y > 0 &&
			b.x1 * view.scale + view.x < width &&
			b.y1 * view.scale + view.y < height
		);
	});

	// One finger draws. A second finger drops the stroke and zooms instead.
	const draw = Gesture.Pan()
		.runOnJS(true)
		.minDistance(0)
		.maxPointers(1)
		.onTouchesDown((e) => {
			if (e.numberOfTouches > 1) cancel();
		})
		.onBegin((e) => start(e.x, e.y))
		.onUpdate((e) => move(e.x, e.y))
		.onFinalize(end);
	const pinch = Gesture.Pinch()
		.runOnJS(true)
		.enabled(!!onMove)
		.onStart((e) => {
			cancel();
			grab.current = { view, spot: { x: e.focalX, y: e.focalY } };
		})
		.onUpdate((e) => {
			if (grab.current) onMove(grab.current.view, grab.current.spot, { x: e.focalX, y: e.focalY }, e.scale);
		})
		.onFinalize(() => {
			grab.current = null;
		});

	return (
		<GestureDetector gesture={Gesture.Simultaneous(draw, pinch)}>
			<View style={{ width, height }} accessibilityLabel="Drawing canvas">
				<SkiaCanvas style={{ flex: 1 }}>
					<Fill color={PAPER} />
					<Points points={dots} mode="points" color="#D5C9EA" style="stroke" strokeWidth={2.4} strokeCap="round" />
					<Group transform={[{ translateX: view.x }, { translateY: view.y }, { scale: view.scale }]} layer>
						{seen.map((s) => (
							<Stroke key={s.id} stroke={s} least={1 / view.scale} />
						))}
						{live.map((s) => (
							<Stroke key={s.id} stroke={s} least={1 / view.scale} />
						))}
						{active && <Stroke stroke={active} least={1 / view.scale} />}
					</Group>
				</SkiaCanvas>
			</View>
		</GestureDetector>
	);
}
