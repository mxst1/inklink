import { CANVAS, PAPER, tracePath } from "./strokes.mjs";

export const canSaveImage = true;

/** Downloads the whole drawing as a PNG, whatever you're zoomed in on. */
export function saveImage(strokes, name) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = CANVAS * 2;
	const ctx = canvas.getContext("2d");
	ctx.scale(2, 2);
	ctx.fillStyle = PAPER;
	ctx.fillRect(0, 0, CANVAS, CANVAS);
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
