// Everyone shares the same coordinates, so a line lands in the same place on a
// phone and a laptop. A new drawing opens on this square, and goes on forever.
export const CANVAS = 1200;
export const PAPER = "#F5F0FF";
// The eraser is a stroke in the color of the paper. No marker has this color.
export const isEraser = (s) => s.color === PAPER;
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
		s.width <= 10000 &&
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

const boxes = new WeakMap();

/** The rectangle a stroke covers, including its thickness. */
export function strokeBox(s) {
	let box = boxes.get(s);
	if (!box) {
		box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
		for (let i = 0; i < s.points.length; i += 2) {
			box.x1 = Math.min(box.x1, s.points[i]);
			box.x2 = Math.max(box.x2, s.points[i]);
			box.y1 = Math.min(box.y1, s.points[i + 1]);
			box.y2 = Math.max(box.y2, s.points[i + 1]);
		}
		const half = s.width / 2;
		box = { x1: box.x1 - half, y1: box.y1 - half, x2: box.x2 + half, y2: box.y2 + half };
		boxes.set(s, box);
	}
	return box;
}

/** The rectangle around everything drawn, or null. Eraser marks don't count. */
export function contentBox(strokes) {
	let all = null;
	for (const s of strokes) {
		if (isEraser(s)) continue;
		const b = strokeBox(s);
		all = all
			? { x1: Math.min(all.x1, b.x1), y1: Math.min(all.y1, b.y1), x2: Math.max(all.x2, b.x2), y2: Math.max(all.y2, b.y2) }
			: b;
	}
	return all;
}

/** Scale and offset that make a drawing fill a preview, whatever its size. */
export function fit(strokes, width, height) {
	const { x1, y1, x2, y2 } = contentBox(strokes) ?? { x1: 0, y1: 0, x2: CANVAS, y2: CANVAS };
	// A lone dot shouldn't be blown up to fill the whole card.
	const scale = Math.min(width / Math.max(300, (x2 - x1) * 1.12), height / Math.max(300, (y2 - y1) * 1.12));
	return { scale, x: width / 2 - ((x1 + x2) / 2) * scale, y: height / 2 - ((y1 + y2) / 2) * scale };
}
