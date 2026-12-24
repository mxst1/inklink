import { test } from "node:test";
import assert from "node:assert/strict";
import * as s from "../src/lib/strokes.mjs";
import * as v from "../src/lib/view.mjs";
import { createSaveQueue } from "../src/lib/saveQueue.mjs";

const stroke = (id, user_id = "a") => ({ id, user_id, color: "#E8779A", width: 5, points: [0, 0, 9, 9] });
const later = (ms) => new Promise((r) => setTimeout(r, ms));

test("the same spot on a phone and a laptop is the same point", () => {
	const phone = v.homeView([], 366, 600), laptop = v.homeView([], 1280, 620);
	assert.deepEqual(v.toPaper(phone, 183, 300), [600, 600]);
	assert.deepEqual(v.toPaper(laptop, 640, 310), [600, 600]);
});

test("a stroke that arrives twice is drawn once", () => {
	assert.equal(s.addStroke([stroke("1")], stroke("1")).length, 1);
	assert.deepEqual(s.mergeStrokes([stroke("1")], [stroke("1"), stroke("2")]).map((x) => x.id), ["1", "2"]);
});

test("undo only finds your own strokes", () => {
	assert.equal(s.lastOwn([stroke("1", "a"), stroke("2", "b")], "a").id, "1");
	assert.equal(s.lastOwn([stroke("2", "b")], "a"), undefined);
});

test("bad data from other devices is ignored", () => {
	assert.ok(s.isStroke(stroke("1")));
	for (const bad of [null, { ...stroke("1"), color: "red" }, { ...stroke("1"), points: [1, NaN] }, { ...stroke("1"), points: [1, 2, 3] }, { ...stroke("1"), width: 99999 }]) assert.ok(!s.isStroke(bad));
});

test("saving keeps its order through a failure", async () => {
	const done = [], seen = [];
	let fail = true;
	const q = createSaveQueue(async (j) => {
		if (fail) { fail = false; throw new Error("offline"); }
		done.push(j);
	}, (x) => seen.push(x), 10);
	q.add("draw"); q.add("undo");
	await later(40);
	assert.deepEqual(done, ["draw", "undo"]);
	assert.ok(seen.includes("offline"));
	assert.equal(seen.at(-1), "saved");
});

test("a stroke survives a trip to the database", () => {
	const { user_id, ...plain } = stroke("1");
	const row = s.toRow(plain, "d");
	assert.deepEqual(row.points, [{ x: 0, y: 0 }, { x: 9, y: 9 }]);
	assert.deepEqual(s.fromRow({ ...row, user_id }), stroke("1"));
});

test("a preview fits the drawing, however small", () => {
	const { scale, x, y } = s.fit([{ color: "#000000", width: 5, points: [100, 100, 700, 700] }], 200, 160);
	for (const p of [100, 700]) {
		assert.ok(p * scale + x >= 0 && p * scale + x <= 200);
		assert.ok(p * scale + y >= 0 && p * scale + y <= 160);
	}
});

test("zooming keeps the spot under your fingers in place", () => {
	const [w, h] = [366, 600];
	const before = v.moveView(v.homeView([], w, h), { x: 183, y: 300 }, { x: 183, y: 300 }, 4, w, h);
	const finger = { x: 120, y: 260 };
	const after = v.moveView(before, finger, finger, 1.5, w, h);
	const [a, b] = [v.toPaper(before, 120, 260), v.toPaper(after, 120, 260)];
	assert.ok(Math.abs(a[0] - b[0]) < 0.3 && Math.abs(a[1] - b[1]) < 0.3);
});

test("there's room in every direction, and a way back", () => {
	const [w, h] = [366, 600], home = v.homeView([], w, h), at = { x: 100, y: 100 };
	const far = v.moveView(home, at, at, 1 / 50, w, h);
	assert.ok(w / far.scale > 50000, "zooms out to 50 times the width");
	assert.deepEqual(v.homeView([stroke("1")], w, h), home, "a normal drawing opens as before");
	const big = v.homeView([stroke("1"), { ...stroke("2"), points: [9000, -4000, 9100, -4100] }], w, h);
	for (const [x, y] of [[0, 0], [9100, -4100]]) {
		const [sx, sy] = [x * big.scale + big.x, y * big.scale + big.y];
		assert.ok(sx >= 0 && sx <= w && sy >= 0 && sy <= h, "Fit shows everything");
	}
});

test("eraser marks don't stretch the drawing", () => {
	const box = s.contentBox([stroke("1"), { ...stroke("2"), color: s.PAPER, points: [5000, 5000, 6000, 6000] }]);
	assert.ok(box.x2 < 20);
	assert.equal(s.contentBox([]), null);
});

test("background dots stay a readable distance apart", () => {
	for (let z = 0.003; z < 12; z *= 1.3) {
		const px = v.dotGap(z) * z;
		assert.ok(px >= 22 && px <= 88);
	}
});

test("going to a friend matches how far they've zoomed", () => {
	const [w, h] = [366, 600], here = v.homeView([], w, h);
	const see = (width) => v.lookAt({ width, points: [0, 0, 9000, 50] }, here, w, h);
	assert.ok(see(256).scale * 256 <= 14.01, "a huge line isn't a wall of ink");
	assert.ok(see(0.5).scale * 0.5 >= 1.99, "a tiny line can be seen");
	assert.equal(see(10).scale, here.scale, "otherwise your zoom stays put");
	assert.deepEqual(v.toPaper(see(256), w / 2, h / 2), [9000, 50]);
});
