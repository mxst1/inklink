import { useMemo } from "react";
import { Canvas, Group, Path, Skia } from "@shopify/react-native-skia";
import { fit, tracePath } from "../../lib/strokes.mjs";

export default function Preview({ strokes, width, height }) {
	const paths = useMemo(
		() =>
			strokes.map((s) => {
				const path = Skia.Path.Make();
				tracePath(path, s.points);
				return { ...s, path };
			}),
		[strokes],
	);
	const { scale, x, y } = fit(strokes, width, height);
	return (
		<Canvas style={{ width, height }} pointerEvents="none">
			<Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>
				{paths.map((s) => (
					<Path key={s.id} path={s.path} color={s.color} style="stroke" strokeWidth={Math.max(s.width, 1 / scale)} strokeCap="round" strokeJoin="round" />
				))}
			</Group>
		</Canvas>
	);
}
