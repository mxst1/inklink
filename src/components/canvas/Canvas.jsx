import { memo, useMemo, useRef } from "react";
import { View } from "react-native";
import { Canvas as SkiaCanvas, Group, Path, Rect, Skia, rect } from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { CANVAS, PAPER, tracePath } from "../../lib/strokes.mjs";
import { usePen } from "../../lib/usePen";

const SHEET = rect(0, 0, CANVAS, CANVAS);

const Stroke = memo(function Stroke({ stroke }) {
	const path = useMemo(() => {
		const p = Skia.Path.Make();
		tracePath(p, stroke.points);
		return p;
	}, [stroke.points]);
	return (
		<Path
			path={path}
			color={stroke.color}
			style="stroke"
			strokeWidth={stroke.width}
			strokeCap="round"
			strokeJoin="round"
		/>
	);
});

export default function Canvas({ width, height, view, onMove, strokes, live, pen }) {
	const { active, start, move, end, cancel } = usePen({ view, ...pen });
	const grab = useRef(null);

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
					<Group transform={[{ translateX: view.x }, { translateY: view.y }, { scale: view.scale }]} clip={SHEET}>
						<Rect rect={SHEET} color={PAPER} />
						{strokes.map((s) => (
							<Stroke key={s.id} stroke={s} />
						))}
						{live.map((s) => (
							<Stroke key={s.id} stroke={s} />
						))}
						{active && <Stroke stroke={active} />}
					</Group>
				</SkiaCanvas>
			</View>
		</GestureDetector>
	);
}
