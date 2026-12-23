import { test } from "node:test";
import assert from "node:assert/strict";
import * as s from "../src/lib/strokes.mjs";
import { createSaveQueue } from "../src/lib/saveQueue.mjs";

const stroke = (id, user_id = "a") => ({ id, user_id, color: "#E8779A", width: 5, points: [0, 0, 9, 9] });
const later = (ms) => new Promise((r) => setTimeout(r, ms));

test("the same spot on a phone and a laptop is the same point", () => {
	assert.deepEqual(s.toCanvas(183, 183, 366), s.toCanvas(360, 360, 720));
	assert.deepEqual(s.toCanvas(-5, 9999, 366), [0, 1200]);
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
	for (const bad of [null, { ...stroke("1"), color: "red" }, { ...stroke("1"), points: [1, NaN] }, { ...stroke("1"), points: [1, 2, 3] }, { ...stroke("1"), width: 9999 }]) assert.ok(!s.isStroke(bad));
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
