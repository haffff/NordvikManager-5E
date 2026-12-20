import { test } from "node:test";
import assert from "node:assert/strict";
import { rollsD20, withRollMode } from "./rollMode.js";

const setup = (mode, extra) => {
  const calls = [];
  let used = 0;
  const Api = { name: "card", FireAction: (...args) => { calls.push(args); return "sent"; } };
  return { calls, used: () => used, Api: withRollMode(Api, () => mode, () => { used += 1; }, extra) };
};

test("the mode goes with the next d20 roll and is then used up", () => {
  const { Api, calls, used } = setup("advantage");
  assert.equal(Api.FireAction("dnd5e/roll_skill", { skill: "Stealth" }), "sent");
  assert.deepEqual(calls, [["dnd5e/roll_skill", { skill: "Stealth", mode: "advantage" }]]);
  assert.equal(used(), 1);
  assert.equal(Api.name, "card"); // the rest of the Api is untouched
});

test("other actions neither get it nor use it up", () => {
  const { Api, calls, used } = setup("advantage");
  Api.FireAction("dnd5e/roll_hit_die");
  Api.FireAction("dnd5e/DisplaySpellDescription", { name: "Light" });
  assert.deepEqual(calls.map(([, args]) => args), [{}, { name: "Light" }]);
  assert.equal(used(), 0);
});

test("normal rolls say nothing, and the monster card marks everything as a monster's", () => {
  const { Api, calls } = setup("normal", { monster: "true" });
  Api.FireAction("dnd5e/roll_check", { bonus: "+2" });
  Api.FireAction("dnd5e/monster_action", { name: "Web" });
  assert.deepEqual(calls.map(([, args]) => args), [{ monster: "true", bonus: "+2" }, { monster: "true", name: "Web" }]);
});

test("weapons store their action without the addon's name", () => {
  assert.ok(rollsD20("dnd_attack") && rollsD20("dnd5e/dnd_attack") && rollsD20("dnd5e.dnd_attack"));
  assert.ok(!rollsD20("roll_damage") && !rollsD20("other/dnd_attack") && !rollsD20(undefined));
});
