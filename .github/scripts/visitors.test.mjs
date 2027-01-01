// node --test .github/scripts/
import test from "node:test";
import assert from "node:assert/strict";
import { applyVisits, passTime } from "./lib/visitors.mjs";

const fresh = () => ({ lamp: { on: true }, plant: { level: 3, wateredAt: null }, cat: { fedAt: null }, log: { total: 0, recent: [] } });
const now = new Date("2027-01-01T12:00:00Z");
const visit = (title, login = "someone", number = 1) => ({ title, login, number });

test("each action changes its own object", () => {
  const s = fresh();
  const replies = applyVisits(s, ["flip the lamp", "feed the cat", "water the plant", "sign the log"].map((a, i) => visit(`room: ${a}`, "someone", i)), now);
  assert.equal(replies.length, 4);
  assert.equal(s.lamp.on, false);
  assert.equal(s.cat.fedAt, now.toISOString());
  assert.equal(s.plant.level, 4);
  assert.deepEqual(s.log, { total: 1, recent: ["someone"] });
  assert.deepEqual(s.last, { login: "someone", did: "signed the log" });
});

test("unknown titles and odd logins are ignored", () => {
  const s = fresh();
  const bad = [visit("room: $(rm -rf /)"), visit("constructor"), visit("__proto__"), visit("room: sign the log", '"><script>')];
  assert.deepEqual(applyVisits(s, bad, now), []);
  assert.deepEqual(s, fresh());
});

test("signing twice counts once and moves the name up", () => {
  const s = fresh();
  applyVisits(s, [visit("Room:  Sign the log", "a"), visit("room: sign the log", "b"), visit("room: sign the log", "A")], now);
  assert.deepEqual(s.log, { total: 2, recent: ["A", "b"] });
});

test("one visitor cannot flood a run", () => {
  const s = fresh();
  const r = applyVisits(s, Array.from({ length: 7 }, (_, i) => visit("room: flip the lamp", "x", i)), now);
  assert.equal(r.length, 7);
  assert.equal(s.lamp.on, false); // five flips, two skipped
});

test("wet soil does not grow the plant, dry soil shrinks it", () => {
  const s = fresh();
  applyVisits(s, [visit("room: water the plant", "a"), visit("room: water the plant", "b")], now);
  assert.equal(s.plant.level, 4);
  passTime(s, new Date("2027-01-03T12:00:00Z"));
  assert.equal(s.plant.level, 4);
  passTime(s, new Date("2027-01-05T12:00:00Z"));
  assert.equal(s.plant.level, 3);
  passTime(s, new Date("2027-01-05T18:00:00Z"));
  assert.equal(s.plant.level, 3);
});
