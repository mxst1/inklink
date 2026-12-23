import { useRef, useState } from "react";
import { MAX_NUMBERS, farEnough, toCanvas } from "./strokes.mjs";

/** Turns finger, pen or mouse movement into strokes. Shared by web and phone. */
export function usePen({ size, color, width, newId, onDraw, onFinish }) {
	const stroke = useRef(null);
	const [active, setActive] = useState(null);

	const show = (next) => {
		stroke.current = next;
		setActive(next);
	};
	const start = (x, y) => {
		if (!size) return;
		show({ id: newId(), color, width, points: toCanvas(x, y, size) });
	};
	const move = (x, y) => {
		const now = stroke.current;
		if (!now) return;
		const point = toCanvas(x, y, size);
		if (!farEnough(now.points, ...point)) return;
		const next = { ...now, points: [...now.points, ...point] };
		if (next.points.length >= MAX_NUMBERS) {
			// Very long stroke: save this part and carry on from the same spot.
			onFinish(next);
			show({ ...next, id: newId(), points: point });
			return;
		}
		show(next);
		onDraw(next);
	};
	const end = () => {
		const now = stroke.current;
		if (!now) return;
		// A tap leaves a dot.
		onFinish(now.points.length === 2 ? { ...now, points: [...now.points, ...now.points] } : now);
		show(null);
	};
	return { active, start, move, end };
}
