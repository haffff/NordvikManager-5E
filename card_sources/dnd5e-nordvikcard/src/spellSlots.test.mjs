import { test } from "node:test";
import assert from "node:assert/strict";
import { castOptions, ownedSlots, parseSlots, regainSlot, restSlots, setPactLevel, setSlotMax, slotDots, slotName, slotWriter, spendSlot } from "./spellSlots.js";

const slots = { 1: { max: 4, used: 1 }, 3: { max: 2, used: 2 }, pact: { max: 2, used: 1, level: 3 } };

test("unreadable slots read as none", () => {
  for (const value of [undefined, null, "", "x", "[]", "null", "{}"]) assert.deepEqual(parseSlots(value), {});
  assert.deepEqual(parseSlots(JSON.stringify(slots)), JSON.parse(JSON.stringify(slots)));
});

test("a spell can use its level or higher, and Pact Magic when its level is high enough", () => {
  assert.deepEqual(castOptions(slots, 1).map((s) => [s.key, s.left]), [["1", 3], ["3", 0], ["pact", 1]]);
  assert.deepEqual(castOptions(slots, 3).map(slotName), ["Level 3", "Pact Magic (level 3)"]);
  assert.deepEqual(castOptions(slots, 4), []);
  assert.deepEqual(castOptions(slots, 0), []); // a cantrip
  assert.deepEqual(castOptions({}, 1), []); // nothing set up: cast without asking
});

test("up to five slots show as dots, more as a number", () => {
  assert.deepEqual(slotDots({ max: 4, left: 3 }), [true, true, true, false]);
  assert.deepEqual(slotDots({ max: 5, left: 0 }), Array(5).fill(false));
  assert.equal(slotDots({ max: 6, left: 6 }), null);
});

test("spending and getting back stays between none and the maximum", () => {
  assert.equal(spendSlot(slots, "1")["1"].used, 2);
  assert.equal(spendSlot(slots, "3"), slots);
  assert.equal(regainSlot(slots, "3")["3"].used, 1);
  assert.equal(regainSlot({ 1: { max: 1, used: 0 } }, "1")["1"].used, 0);
  assert.equal(spendSlot({}, "2")["2"], undefined);
});

test("maximums: a lower one lowers what's used, nonsense is 0", () => {
  assert.deepEqual(setSlotMax(slots, "3", "1")["3"], { max: 1, used: 1 });
  assert.deepEqual(setSlotMax({}, "2", "3"), { 2: { max: 3, used: 0 } });
  assert.equal(setSlotMax(slots, "1", "abc")["1"].max, 0);
  assert.equal(setSlotMax(slots, "1", "4"), slots); // nothing to save
  assert.equal(setPactLevel(slots, "3"), slots);
  assert.deepEqual(ownedSlots(setPactLevel(setSlotMax({}, "pact", "2"), "5")).map((s) => s.level), [5]);
});

test("a short rest gives back only Pact Magic, a long rest everything", () => {
  const short = restSlots(slots, "short");
  assert.deepEqual([short["1"].used, short["3"].used, short.pact.used, short.pact.level], [1, 2, 0, 3]);
  assert.deepEqual(ownedSlots(restSlots(slots, "long")).map((s) => s.left), [4, 2, 2]);
  assert.equal(restSlots(short, "short"), short);
});

test("changes made before the server answers build on each other", () => {
  const written = [];
  const writer = slotWriter((value) => written.push(value));
  writer.received(JSON.stringify({ 1: { max: 4, used: 0 } }));
  writer.apply((s) => spendSlot(s, "1"));
  writer.apply((s) => spendSlot(s, "1"));
  writer.received(written[0]); // the first one comes back late
  writer.apply((s) => spendSlot(s, "1"));
  assert.deepEqual(written.map((w) => JSON.parse(w)["1"].used), [1, 2, 3]);

  // Somebody else's change replaces ours.
  writer.received(JSON.stringify({ 1: { max: 4, used: 0 } }));
  writer.apply((s) => spendSlot(s, "1"));
  assert.equal(JSON.parse(written[3])["1"].used, 1);
  writer.apply((s) => s);
  assert.equal(written.length, 4);
});
