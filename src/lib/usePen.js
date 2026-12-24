import { useRef, useState } from "react";
import { MAX_NUMBERS, farEnough } from "./strokes.mjs";
import { onPaper, toPaper } from "./view.mjs";

/** Turns finger, pen or mouse movement into strokes. Shared by web and phone. */
export function usePen({ view, color, width, newId, onDraw, onFinish, onCancel }) {
	const stroke = useRef(null);
	const [active, setActive] = useState(null);

	const show = (next) => {
		stroke.current = next;
		setActive(next);
	};
	// Returns false if that spot isn't on the paper.
	const start = (x, y) => {
		const point = toPaper(view, x, y);
		if (!onPaper(point)) return false;
		show({ id: newId(), color, width, points: point });
		return true;
	};
	const move = (x, y) => {
		const now = stroke.current;
		if (!now) return;
		const point = toPaper(view, x, y);
		// One screen pixel, however far you're zoomed in.
		if (!farEnough(now.points, ...point, 1 / view.scale)) return;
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
	const cancel = () => {
		if (!stroke.current) return;
		onCancel?.(stroke.current);
		show(null);
	};
	return { active, start, move, end, cancel };
}
