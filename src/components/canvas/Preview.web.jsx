import { useEffect, useRef } from "react";
import { fit, tracePath } from "../../lib/strokes.mjs";

export default function Preview({ strokes, width, height }) {
	const ref = useRef(null);
	useEffect(() => {
		const dpr = window.devicePixelRatio || 1;
		const canvas = ref.current;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		if (!strokes.length) return;
		const ctx = canvas.getContext("2d");
		const { scale, x, y } = fit(strokes, width, height);
		ctx.setTransform(scale * dpr, 0, 0, scale * dpr, x * dpr, y * dpr);
		ctx.lineCap = ctx.lineJoin = "round";
		for (const s of strokes) {
			ctx.beginPath();
			ctx.strokeStyle = s.color;
			ctx.lineWidth = Math.max(s.width, 1 / scale); // still visible when shrunk
			tracePath(ctx, s.points);
			ctx.stroke();
		}
	}, [strokes, width, height]);
	return <canvas ref={ref} aria-hidden style={{ display: "block", width, height }} />;
}
