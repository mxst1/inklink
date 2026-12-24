// Where the paper sits on the desk: { scale, x, y } in screen pixels.
import { CANVAS } from "./strokes.mjs";

const MAX_ZOOM = 8;
const fitScale = (w, h) => Math.min(w, h) / CANVAS;

// Paper smaller than the desk is centered. Bigger paper can't be lost off an edge.
function settle({ scale, x, y }, w, h) {
	const size = CANVAS * scale;
	const hold = (at, room) => (size <= room ? (room - size) / 2 : Math.min(0, Math.max(room - size, at)));
	return { scale, x: hold(x, w), y: hold(y, h) };
}

export const fitView = (w, h) => settle({ scale: fitScale(w, h), x: 0, y: 0 }, w, h);

export const isZoomed = (view, w, h) => view.scale > fitScale(w, h) * 1.01;

/** Moves and zooms so the spot on the paper under `from` ends up under `to`. */
export function moveView(start, from, to, factor, w, h) {
	const least = fitScale(w, h);
	const scale = Math.min(least * MAX_ZOOM, Math.max(least, start.scale * factor));
	const k = scale / start.scale;
	return settle({ scale, x: to.x - (from.x - start.x) * k, y: to.y - (from.y - start.y) * k }, w, h);
}

export function toPaper(view, x, y) {
	const spot = (at, offset) => Math.round(((at - offset) / view.scale) * 10) / 10;
	return [spot(x, view.x), spot(y, view.y)];
}

export const onPaper = ([x, y]) => x >= 0 && y >= 0 && x <= CANVAS && y <= CANVAS;
