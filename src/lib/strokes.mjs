// Everyone draws on the same 1200 x 1200 canvas, scaled to fit their screen,
// so a line lands in the same place on a phone and a laptop.
export const CANVAS = 1200;
export const PAPER = "#F5F0FF";
// In the app, points are flat: [x, y, x, y, ...]. This is the most one stroke can have.
export const MAX_NUMBERS = 4000;

// Skip points too close to the last one to be seen.
export function farEnough(points, x, y, gap = 3) {
	const dx = x - points[points.length - 2];
	const dy = y - points[points.length - 1];
	return dx * dx + dy * dy >= gap * gap;
}

// The database stores points as [{ x, y }, ...] and calls the width stroke_width.
export function toRow({ id, color, width, points }, drawingId) {
	const pairs = [];
	for (let i = 0; i < points.length; i += 2) pairs.push({ x: points[i], y: points[i + 1] });
	return { id, drawing_id: drawingId, color, stroke_width: width, points: pairs };
}

export function fromRow({ id, user_id, color, stroke_width, points }) {
	return { id, user_id, color, width: stroke_width, points: points.flatMap((p) => [p.x, p.y]) };
}

export function addStroke(list, stroke) {
	return list.some((s) => s.id === stroke.id) ? list : [...list, stroke];
}

// Saved strokes come first, in the order the database has them. Strokes that
// arrived while loading, or are still being saved, go on top.
export function mergeStrokes(saved, current) {
	const ids = new Set(saved.map((s) => s.id));
	return [...saved, ...current.filter((s) => !ids.has(s.id))];
}

export function lastOwn(list, userId) {
	return list.findLast((s) => s.user_id === userId);
}

// Anything from another device is checked before it is drawn.
export function isStroke(s) {
	return (
		typeof s?.id === "string" &&
		/^#[0-9a-f]{6}$/i.test(s.color) &&
		s.width > 0 &&
		s.width <= 100 &&
		isPoints(s.points)
	);
}

export function isPoints(points) {
	return (
		Array.isArray(points) &&
		points.length >= 2 &&
		points.length <= MAX_NUMBERS &&
		points.length % 2 === 0 &&
		points.every(Number.isFinite)
	);
}

// Draws through the midpoints between points, which rounds off the corners.
// `path` is a web canvas context or a Skia path.
export function tracePath(path, points) {
	const curve = path.quadraticCurveTo ? "quadraticCurveTo" : "quadTo";
	path.moveTo(points[0], points[1]);
	for (let i = 2; i < points.length - 2; i += 2) {
		const [x, y, nextX, nextY] = points.slice(i, i + 4);
		path[curve](x, y, (x + nextX) / 2, (y + nextY) / 2);
	}
	path.lineTo(points[points.length - 2] + 0.01, points[points.length - 1]);
}

/** Scale and offset that make a drawing fill a preview, whatever its size. */
export function fit(strokes, width, height) {
	let [x1, y1, x2, y2] = [CANVAS, CANVAS, 0, 0];
	for (const s of strokes)
		for (let i = 0; i < s.points.length; i += 2) {
			x1 = Math.min(x1, s.points[i]);
			x2 = Math.max(x2, s.points[i]);
			y1 = Math.min(y1, s.points[i + 1]);
			y2 = Math.max(y2, s.points[i + 1]);
		}
	// Lines can run off the edge of the paper, but only the paper is shown.
	[x1, y1, x2, y2] = [x1, y1, x2, y2].map((n) => Math.min(CANVAS, Math.max(0, n)));
	const room = 50;
	// A lone dot shouldn't be blown up to fill the whole card.
	const scale = Math.min(width / Math.max(300, x2 - x1 + room * 2), height / Math.max(300, y2 - y1 + room * 2));
	return { scale, x: width / 2 - ((x1 + x2) / 2) * scale, y: height / 2 - ((y1 + y2) / 2) * scale };
}
