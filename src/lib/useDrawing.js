import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../services/supabase/auth";
import { createSaveQueue } from "./saveQueue.mjs";
import {
	addStroke,
	fromRow,
	isPoints,
	isStroke,
	lastOwn,
	mergeStrokes,
	toRow,
} from "./strokes.mjs";

const PAGE = 1000; // Supabase returns at most this many rows at a time.
const SEND_EVERY = 80; // ms between live updates while drawing

function newId() {
	return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
		Math.floor(Math.random() * 16).toString(16),
	);
}

async function loadStrokes(drawingId) {
	const all = [];
	for (;;) {
		const { data, error } = await supabase
			.from("strokes")
			.select("id, user_id, points, color, stroke_width")
			.eq("drawing_id", drawingId)
			.order("seq")
			.range(all.length, all.length + PAGE - 1);
		if (error) throw error;
		all.push(...data.map(fromRow));
		if (data.length < PAGE) return all;
	}
}

async function runJob(job) {
	const strokes = supabase.from("strokes");
	const { error } =
		job.type === "add"
			? await strokes.insert(job.row)
			: await strokes.delete().eq("id", job.id);
	// 23505: this stroke was saved by an earlier try whose reply got lost.
	if (error && error.code !== "23505") throw error;
}

/** Everything a canvas needs: saved strokes, live strokes, people and saving. */
export function useDrawing(drawingId, user) {
	const [drawing, setDrawing] = useState(null);
	const [strokes, setStrokes] = useState([]);
	const [live, setLive] = useState({}); // strokes friends are drawing right now
	const [people, setPeople] = useState([]);
	const [status, setStatus] = useState("loading");
	const [error, setError] = useState(null);

	const channel = useRef(null);
	const queue = useRef(null);
	const strokesRef = useRef(strokes);
	const sending = useRef({ at: 0, from: 0 });
	const removed = useRef(new Set()); // undone, so a slow load can't bring them back
	const missed = useRef(false); // friends may not have seen our latest change
	const userId = user?.id;
	const name = user?.user_metadata?.name || "Someone";

	const change = useCallback((next) => {
		strokesRef.current = next(strokesRef.current);
		setStrokes(strokesRef.current);
	}, []);

	useEffect(() => {
		if (!drawingId || !userId) return;
		let open = true;
		const arrived = new Map(); // friends' strokes that may not be saved yet
		removed.current = new Set();
		missed.current = false;
		strokesRef.current = [];
		setStrokes([]);
		setLive({});
		setError(null);
		setStatus("loading");

		// After an outage, have friends reload once our changes are saved.
		const catchUp = () => {
			if (!missed.current || saver.pending() || channel.current?.state !== "joined") return;
			missed.current = false;
			channel.current.send({ type: "broadcast", event: "reload", payload: {} });
		};
		const saver = createSaveQueue(runJob, (s) => {
			if (!open) return;
			setStatus(s);
			if (s === "offline") missed.current = true;
			if (s === "saved") catchUp();
		});
		queue.current = saver;

		const forget = (id) =>
			setLive((all) => {
				const { [id]: _, ...rest } = all;
				return rest;
			});

		supabase
			.from("drawings")
			.select("id, name, owner_id")
			.eq("id", drawingId)
			.maybeSingle()
			.then(({ data, error }) => {
				if (!open) return;
				if (error) setError("This canvas couldn't be loaded. Check your connection and try again.");
				else if (!data) setError("This canvas was deleted, or you haven't joined it.");
				else setDrawing(data);
			});

		// Runs on every (re)connect, so strokes missed while offline show up.
		const refresh = async () => {
			try {
				const saved = await loadStrokes(drawingId);
				if (!open) return;
				change((now) => {
					const unsaved = now.filter((s) =>
						s.user_id === userId
							? first || saver.pending()
							: Date.now() - arrived.get(s.id) < 10000,
					);
					return mergeStrokes(saved, unsaved).filter((s) => !removed.current.has(s.id));
				});
				first = false;
				setStatus((s) => (s === "loading" ? "saved" : s));
				saver.retry();
			} catch (e) {
				console.warn("InkLink could not load strokes:", e.message);
				if (open) setStatus("offline");
			}
		};
		let first = true;

		const room = supabase.channel(`drawing:${drawingId}`, {
			config: { private: true, presence: { key: userId } },
		});
		channel.current = room;
		room
			.on("broadcast", { event: "points" }, ({ payload }) => {
				if (!isPoints(payload?.points)) return;
				setLive((all) => {
					const old = all[payload.id];
					const next = {
						...payload,
						points: old ? [...old.points, ...payload.points] : payload.points,
						name: String(payload.name ?? "").slice(0, 24),
						user_id: String(payload.user_id ?? ""),
						at: Date.now(),
					};
					return isStroke(next) ? { ...all, [payload.id]: next } : all;
				});
			})
			.on("broadcast", { event: "stroke" }, ({ payload }) => {
				forget(payload?.id);
				if (!isStroke(payload)) return;
				arrived.set(payload.id, Date.now());
				change((now) => addStroke(now, payload));
			})
			.on("broadcast", { event: "undo" }, ({ payload }) => {
				removed.current.add(payload?.id);
				forget(payload?.id);
				change((now) => now.filter((s) => s.id !== payload?.id));
			})
			.on("broadcast", { event: "reload" }, () => refresh())
			.on("broadcast", { event: "deleted" }, () =>
				setError("The owner deleted this canvas."),
			)
			.on("presence", { event: "sync" }, () => {
				const here = room.presenceState();
				setPeople(Object.keys(here).map((id) => ({ id, name: here[id][0].name })));
			})
			.subscribe((state) => {
				if (!open) return;
				if (state === "SUBSCRIBED") {
					room.track({ name });
					refresh();
					catchUp();
				} else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
					setStatus("offline");
					setPeople([]);
					// Drawing and saving still work without the live connection.
					if (first) refresh();
				}
			});

		// If a friend disconnects halfway through a stroke, clear the leftover.
		const sweep = setInterval(() => {
			const old = Date.now() - 15000;
			setLive((all) =>
				Object.values(all).some((s) => s.at < old)
					? Object.fromEntries(Object.entries(all).filter(([, s]) => s.at >= old))
					: all,
			);
		}, 5000);

		return () => {
			open = false;
			clearInterval(sweep);
			saver.close();
			supabase.removeChannel(room);
			channel.current = null;
		};
	}, [drawingId, userId, name, change]);

	const send = (event, payload) => {
		// Before the channel is ready, friends get this from the database instead.
		if (channel.current?.state !== "joined") {
			missed.current = true;
			return;
		}
		channel.current.send({ type: "broadcast", event, payload });
	};

	/** Call while a stroke is being drawn. Sends only the new points. */
	const drawLive = useCallback((stroke) => {
		const now = Date.now();
		const s = sending.current;
		if (s.id !== stroke.id) Object.assign(s, { id: stroke.id, from: 0, at: now });
		if (now - s.at < SEND_EVERY || s.from >= stroke.points.length) return;
		send("points", { ...stroke, user_id: userId, name, points: stroke.points.slice(s.from) });
		s.from = stroke.points.length;
		s.at = now;
	}, [userId, name]);

	/** Call when a stroke is dropped, e.g. a second finger landed to zoom. */
	const cancel = useCallback((stroke) => {
		if (sending.current.id === stroke.id && sending.current.from) send("undo", { id: stroke.id });
	}, []);

	const finish = useCallback(
		(stroke) => {
			const mine = { ...stroke, user_id: userId };
			change((now) => addStroke(now, mine));
			send("stroke", mine);
			queue.current?.add({ type: "add", row: toRow(stroke, drawingId) });
		},
		[drawingId, userId, change],
	);

	const undo = useCallback(() => {
		const last = lastOwn(strokesRef.current, userId);
		if (!last) return;
		removed.current.add(last.id);
		change((now) => now.filter((s) => s.id !== last.id));
		send("undo", { id: last.id });
		queue.current?.add({ type: "remove", id: last.id });
	}, [userId, change]);

	const remove = useCallback(async () => {
		const { error } = await supabase.from("drawings").delete().eq("id", drawingId);
		if (error) throw error;
		send("deleted", {});
	}, [drawingId]);

	return {
		drawing,
		strokes,
		live: Object.values(live),
		people,
		status,
		error,
		canUndo: strokes.some((s) => s.user_id === userId),
		newId,
		drawLive,
		cancel,
		finish,
		undo,
		remove,
	};
}
