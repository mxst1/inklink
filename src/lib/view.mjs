// What part of the canvas you're looking at: { scale, x, y } in screen pixels.
import { CANVAS, contentBox } from "./strokes.mjs";

// How far you can zoom from the starting size.
const OUT = 100;
const IN = 20;
const FAR = 5e6; // keeps coordinates sensible

/** The scale a new, empty drawing opens at. */
export const baseScale = (w, h) => Math.min(w, h) / CANVAS;

/** What "Fit" shows: the starting square, or everything drawn if it goes beyond that. */
export function homeBox(strokes) {
	const start = { x1: 0, y1: 0, x2: CANVAS, y2: CANVAS };
	const box = contentBox(strokes);
	if (!box || (box.x1 >= -20 && box.y1 >= -20 && box.x2 <= CANVAS + 20 && box.y2 <= CANVAS + 20)) return start;
	const grow = (a, b) => {
		const room = Math.max((b - a) * 0.06, (CANVAS - (b - a)) / 2);
		return [a - room, b + room];
	};
	const [x1, x2] = grow(box.x1, box.x2);
	const [y1, y2] = grow(box.y1, box.y2);
	return { x1, y1, x2, y2 };
}

const limit = (scale, w, h) => Math.min(baseScale(w, h) * IN, Math.max(baseScale(w, h) / OUT, scale));

export function homeView(strokes, w, h) {
	const b = homeBox(strokes);
	const scale = limit(Math.min(w / (b.x2 - b.x1), h / (b.y2 - b.y1)), w, h);
	return centerOn([(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], scale, w, h);
}

export const centerOn = ([x, y], scale, w, h) => ({ scale, x: w / 2 - x * scale, y: h / 2 - y * scale });

/** Looks at the end of a stroke, zoomed about as far as the person drawing it is. */
export function lookAt(stroke, view, w, h) {
	const [thin, thick] = [2 / stroke.width, 14 / stroke.width];
	const scale = limit(Math.min(Math.max(view.scale, thin), thick), w, h);
	return centerOn(stroke.points.slice(-2), scale, w, h);
}

/** Moves and zooms so the spot on the canvas under `from` ends up under `to`. */
export function moveView(start, from, to, factor, w, h) {
	const scale = limit(start.scale * factor, w, h);
	const k = scale / start.scale;
	return { scale, x: to.x - (from.x - start.x) * k, y: to.y - (from.y - start.y) * k };
}

export function toPaper(view, x, y) {
	const fine = view.scale > 2 ? 100 : 10;
	const spot = (at, offset) => Math.max(-FAR, Math.min(FAR, Math.round(((at - offset) / view.scale) * fine) / fine));
	return [spot(x, view.x), spot(y, view.y)];
}

/** Gap between background dots, in canvas units. Stays readable at every zoom. */
export function dotGap(scale) {
	let gap = 60;
	while (gap * scale < 22) gap *= 4;
	while (gap * scale > 88) gap /= 4;
	return gap;
}
