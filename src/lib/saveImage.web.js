import { PAPER, tracePath } from "./strokes.mjs";
import { homeBox } from "./view.mjs";

const LARGEST = 4000; // pixels. Phones refuse much bigger pictures.

export const canSaveImage = true;

/** Downloads the whole drawing as a PNG, whatever you're zoomed in on. */
export function saveImage(strokes, name) {
	const canvas = document.createElement("canvas");
	const { x1, y1, x2, y2 } = homeBox(strokes);
	const scale = Math.min(2, LARGEST / Math.max(x2 - x1, y2 - y1));
	canvas.width = Math.round((x2 - x1) * scale);
	canvas.height = Math.round((y2 - y1) * scale);
	const ctx = canvas.getContext("2d");
	ctx.fillStyle = PAPER;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.scale(scale, scale);
	ctx.translate(-x1, -y1);
	ctx.lineCap = ctx.lineJoin = "round";
	for (const s of strokes) {
		ctx.beginPath();
		ctx.strokeStyle = s.color;
		ctx.lineWidth = s.width;
		tracePath(ctx, s.points);
		ctx.stroke();
	}
	canvas.toBlob((blob) => {
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = `${(name || "drawing").replace(/[\\/:*?"<>|]+/g, " ").trim() || "drawing"}.png`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(link.href), 10000);
	}, "image/png");
}
