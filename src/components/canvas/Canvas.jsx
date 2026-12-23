import { memo, useMemo } from "react";
import { View } from "react-native";
import { Canvas as SkiaCanvas, Group, Path, Skia } from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { CANVAS, tracePath } from "../../lib/strokes.mjs";
import { usePen } from "../../lib/usePen";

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

export default function Canvas({ size, strokes, live, isEraser, ...pen }) {
	const { active, start, move, end } = usePen({ size, ...pen });

	const gesture = Gesture.Pan()
		.runOnJS(true)
		.minDistance(0)
		.maxPointers(1)
		.onBegin((e) => start(e.x, e.y))
		.onUpdate((e) => move(e.x, e.y))
		.onFinalize(end);

	return (
		<GestureDetector gesture={gesture}>
			<View style={{ width: size, height: size }} accessibilityLabel="Drawing canvas">
				<SkiaCanvas style={{ flex: 1 }}>
					<Group transform={[{ scale: size / CANVAS }]}>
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
