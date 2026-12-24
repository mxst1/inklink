import { useEffect, useRef, useState } from "react";
import { PAPER, isEraser, strokeBox, tracePath } from "../../lib/strokes.mjs";
import { usePen } from "../../lib/usePen";
import { dotGap } from "../../lib/view.mjs";

function paint(ctx, stroke, scale) {
	ctx.beginPath();
	// Erasing removes ink and leaves the paper's dots alone.
	ctx.globalCompositeOperation = isEraser(stroke) ? "destination-out" : "source-over";
	ctx.strokeStyle = stroke.color;
	// Zoomed far out, thin lines would fade away. Keep them at least a pixel wide.
	ctx.lineWidth = isEraser(stroke) ? stroke.width : Math.max(stroke.width, 1 / scale);
	tracePath(ctx, stroke.points);
	ctx.stroke();
}

// Paper goes in last, behind the ink.
function paintPaper(ctx, view, w, h, dpr, dots) {
	ctx.globalCompositeOperation = "destination-over";
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	if (dots) {
		const gap = dotGap(view.scale) * view.scale;
		ctx.fillStyle = "#D5C9EA";
		for (let x = ((view.x % gap) + gap) % gap; x < w; x += gap)
			for (let y = ((view.y % gap) + gap) % gap; y < h; y += gap) ctx.fillRect(x - 1, y - 1, 2, 2);
	}
	ctx.fillStyle = PAPER;
	ctx.fillRect(0, 0, w, h);
	ctx.globalCompositeOperation = "source-over";
}

function wipe(ctx, canvas) {
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	ctx.restore();
}

// Big drawings are redrawn sharply once zooming stops. Until then the last picture is stretched.
function useSharpView(view, heavy) {
	const [sharp, setSharp] = useState(view);
	useEffect(() => {
		if (!heavy) return;
		const timer = setTimeout(() => setSharp(view), 120);
		return () => clearTimeout(timer);
	}, [view, heavy]);
	return heavy ? sharp : view;
}

export default function Canvas({ width: w, height: h, view, onMove, strokes, live, eraser, pen }) {
	const canvasRef = useRef(null);
	const layerRef = useRef(null); // finished strokes, kept so each frame only draws what moved
	const { active, start, move, end, cancel } = usePen({ view, ...pen });
	const dpr = window.devicePixelRatio || 1;
	const heavy = strokes.length > 400;
	const sharp = useSharpView(view, heavy);

	const prepare = (canvas, v) => {
		const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
		if (canvas.width !== cw || canvas.height !== ch) {
			canvas.width = cw;
			canvas.height = ch;
			canvas.drawn = null;
		}
		const ctx = canvas.getContext("2d");
		ctx.setTransform(v.scale * dpr, 0, 0, v.scale * dpr, v.x * dpr, v.y * dpr);
		ctx.lineCap = ctx.lineJoin = "round";
		return ctx;
	};

	useEffect(() => {
		layerRef.current ??= document.createElement("canvas");
		const layer = layerRef.current;
		const ctx = prepare(layer, sharp);
		const old = layer.drawn ?? [];
		const added = layer.drawn && layer.view === sharp && old.every((s, i) => s === strokes[i]);
		if (!added) wipe(ctx, layer);
		// Skip what's off the screen, or too small to see.
		const seen = (s) => {
			const b = strokeBox(s);
			const [x1, y1] = [b.x1 * sharp.scale + sharp.x, b.y1 * sharp.scale + sharp.y];
			const [x2, y2] = [b.x2 * sharp.scale + sharp.x, b.y2 * sharp.scale + sharp.y];
			return x2 > 0 && y2 > 0 && x1 < w && y1 < h && Math.max(x2 - x1, y2 - y1) > 0.3;
		};
		strokes.slice(added ? old.length : 0).filter(seen).forEach((s) => paint(ctx, s, sharp.scale));
		layer.drawn = strokes;
		layer.view = sharp;
	}, [strokes, sharp, w, h, dpr]);

	useEffect(() => {
		const canvas = canvasRef.current;
		const ctx = prepare(canvas, view);
		wipe(ctx, canvas);
		// The layer was drawn for `sharp`. Put it where `view` says it belongs.
		ctx.drawImage(layerRef.current, -sharp.x / sharp.scale, -sharp.y / sharp.scale, w / sharp.scale, h / sharp.scale);
		live.forEach((s) => paint(ctx, s, view.scale));
		if (active) paint(ctx, active, view.scale);
		paintPaper(ctx, view, w, h, dpr, !!onMove);
	}, [strokes, live, active, view, sharp, w, h, dpr]);

	// ── Input. One finger or the mouse draws, two fingers move and zoom. ──
	const hand = useRef({ fingers: new Map(), grab: null, space: false }).current;
	const latest = useRef();
	latest.current = { view, onMove };

	const at = (e) => {
		const box = canvasRef.current.getBoundingClientRect();
		return { x: e.clientX - box.left, y: e.clientY - box.top };
	};
	const grip = () => {
		const [a, b = a] = [...hand.fingers.values()];
		return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
	};

	const down = (e) => {
		if (e.pointerType === "mouse" && e.button > 1) return;
		e.preventDefault();
		canvasRef.current.setPointerCapture(e.pointerId);
		const p = at(e);
		hand.fingers.set(e.pointerId, p);
		if (hand.fingers.size === 1) {
			hand.grab = null;
			if (e.button !== 1 && !hand.space) return start(p.x, p.y);
		} else if (hand.fingers.size === 2) cancel();
		else return;
		if (onMove) hand.grab = { view, grip: grip() };
	};
	const drag = (e) => {
		if (!hand.fingers.has(e.pointerId)) return;
		const p = at(e);
		hand.fingers.set(e.pointerId, p);
		if (hand.grab) {
			const now = grip();
			onMove(hand.grab.view, hand.grab.grip, now, now.gap / hand.grab.grip.gap);
		} else if (hand.fingers.size === 1) {
			// The browser batches fast movement. Use every point it has.
			for (const c of e.nativeEvent.getCoalescedEvents?.() ?? []) {
				const q = at(c);
				move(q.x, q.y);
			}
			move(p.x, p.y);
		}
	};
	const up = (e) => {
		if (!hand.fingers.delete(e.pointerId)) return;
		// After a pinch, the finger that's still down shouldn't start drawing.
		if (hand.grab) hand.grab = hand.fingers.size && onMove ? { view, grip: grip() } : null;
		else end();
	};

	useEffect(() => {
		if (!onMove) return;
		const canvas = canvasRef.current;
		const wheel = (e) => {
			e.preventDefault();
			const p = at(e);
			const { view: v, onMove: go } = latest.current;
			// Trackpads scroll in small steps in both directions. A mouse wheel clicks.
			const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 80);
			if (e.ctrlKey || e.metaKey || mouse) go(v, p, p, Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * (mouse ? 0.002 : 0.01)));
			else go(v, p, { x: p.x - e.deltaX, y: p.y - e.deltaY }, 1);
		};
		const space = (e) => {
			if (e.code !== "Space" || /input|textarea|button/i.test(e.target.tagName) || e.target.getAttribute?.("role") === "button") return;
			hand.space = e.type === "keydown";
			canvas.style.cursor = hand.space ? "grab" : "";
			e.preventDefault();
		};
		canvas.addEventListener("wheel", wheel, { passive: false });
		window.addEventListener("keydown", space);
		window.addEventListener("keyup", space);
		return () => {
			canvas.removeEventListener("wheel", wheel);
			window.removeEventListener("keydown", space);
			window.removeEventListener("keyup", space);
		};
	}, [!!onMove]);

	return (
		<canvas
			ref={canvasRef}
			aria-label="Drawing canvas"
			className={eraser ? "eraser" : "pen"}
			style={{ display: "block", width: w, height: h, touchAction: "none" }}
			onPointerDown={down}
			onPointerMove={drag}
			onPointerUp={up}
			onPointerCancel={up}
			onContextMenu={(e) => e.preventDefault()}
		/>
	);
}
