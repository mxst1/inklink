import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { LEO, MAYA } from "./doodles.mjs";

const SPEED = 44; // points a second
const PAUSE = 8; // points' worth of rest between strokes

const ARTISTS = [
	{ name: "Maya", steps: MAYA, wait: 0.4 },
	{ name: "Leo", steps: LEO, wait: 1.4 },
].map(({ name, steps, wait }) => {
	let at = wait * SPEED;
	const strokes = [];
	steps.forEach((s, i) => {
		if (s.rest) return void (at += s.rest * SPEED);
		const length = s.points.length / 2;
		strokes.push({ ...s, id: `${name}-${i}`, user_id: name, from: at, to: at + length });
		at += length + PAUSE;
	});
	return { name, strokes };
});
const ALL = ARTISTS.flatMap((a) => a.strokes).sort((a, b) => a.to - b.to);

// Where everyone is after drawing for `time` seconds.
function progress(time) {
	const now = time * SPEED;
	return {
		done: ALL.filter((s) => s.to <= now),
		live: ALL.filter((s) => s.from + 1 <= now && s.to > now).map((s) => ({
			...s,
			name: s.user_id,
			points: s.points.slice(0, Math.floor(now - s.from) * 2),
		})),
	};
}

/** Two friends drawing on the landing page. */
export function useDoodles() {
	const [state, setState] = useState({ done: [], live: [] });
	useEffect(() => {
		let timer;
		let open = true;
		AccessibilityInfo.isReduceMotionEnabled().then((still) => {
			if (!open) return;
			if (still) return setState(progress(999));
			const start = Date.now();
			timer = setInterval(() => {
				const next = progress((Date.now() - start) / 1000);
				setState((old) => (old.done.length === next.done.length ? { done: old.done, live: next.live } : next));
				if (next.done.length === ALL.length) clearInterval(timer);
			}, 33);
		});
		return () => {
			open = false;
			clearInterval(timer);
		};
	}, []);
	return state;
}
