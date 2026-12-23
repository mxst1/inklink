import { useEffect, useRef } from "react";
import { CANVAS, PAPER, tracePath } from "../../lib/strokes.mjs";
import { usePen } from "../../lib/usePen";

function paint(ctx, stroke) {
	ctx.beginPath();
	ctx.strokeStyle = stroke.color;
	ctx.lineWidth = stroke.width;
	tracePath(ctx, stroke.points);
	ctx.stroke();
}

export default function Canvas({ size, strokes, live, isEraser, ...pen }) {
	const canvasRef = useRef(null);
	const saved = useRef(null); // finished strokes, kept so each frame only draws what moved
	const { active, start, move, end } = usePen({ size, ...pen });
	const pixels = Math.round(size * (window.devicePixelRatio || 1));

	const prepare = (canvas) => {
		if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
		const ctx = canvas.getContext("2d");
		ctx.setTransform(pixels / CANVAS, 0, 0, pixels / CANVAS, 0, 0);
		ctx.lineCap = ctx.lineJoin = "round";
		return ctx;
	};

	useEffect(() => {
		saved.current ??= document.createElement("canvas");
		const layer = saved.current;
		const old = layer.drawn ?? [];
		const added = layer.width === pixels && old.every((s, i) => s === strokes[i]);
		const ctx = prepare(layer);
		if (!added) {
			ctx.fillStyle = PAPER;
			ctx.fillRect(0, 0, CANVAS, CANVAS);
		}
		strokes.slice(added ? old.length : 0).forEach((s) => paint(ctx, s));
		layer.drawn = strokes;
	}, [strokes, pixels]);

	useEffect(() => {
		const ctx = prepare(canvasRef.current);
		ctx.drawImage(saved.current, 0, 0, CANVAS, CANVAS);
		live.forEach((s) => paint(ctx, s));
		if (active) paint(ctx, active);
	}, [strokes, live, active, pixels]);

	const at = (e) => {
		const box = canvasRef.current.getBoundingClientRect();
		return [e.clientX - box.left, e.clientY - box.top];
	};

	return (
		<canvas
			ref={canvasRef}
			aria-label="Drawing canvas"
			style={{
				display: "block",
				width: size,
				height: size,
				touchAction: "none",
				cursor: isEraser ? "cell" : "crosshair",
			}}
			onPointerDown={(e) => {
				if (!e.isPrimary || e.button !== 0) return;
				e.currentTarget.setPointerCapture(e.pointerId);
				start(...at(e));
			}}
			onPointerMove={(e) => e.isPrimary && move(...at(e))}
			onPointerUp={(e) => e.isPrimary && end()}
			onPointerCancel={(e) => e.isPrimary && end()}
		/>
	);
}
