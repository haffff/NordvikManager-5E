import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { actionCall, initiativeBonus, parseBonuses, savingThrows } from "./stats.js";
import { monsterToProps } from "./monsterData.js";

test("bonuses are read from the card's text", () => {
  assert.deepEqual(parseBonuses("Perception +9, Sleight of Hand −1; Stealth + 4"),
    [{ name: "Perception", bonus: "+9" }, { name: "Sleight of Hand", bonus: "-1" }, { name: "Stealth", bonus: "+4" }]);
  assert.deepEqual(parseBonuses("—"), []);
  assert.deepEqual(parseBonuses(undefined), []);
});

test("all six saves can be rolled: the listed bonus, else the ability's modifier", () => {
  const saves = savingThrows("DEX +4, Con +9", { strength: "6", dexterity: "0", constitution: "5", intelligence: "-2" });
  assert.deepEqual(saves.map((s) => `${s.short} ${s.bonus}${s.proficient ? "*" : ""}`), ["STR +6", "DEX +4*", "CON +9*", "INT -2", "WIS +0", "CHA +0"]);
});

test("initiative is the Dexterity modifier unless the card says otherwise", () => {
  assert.equal(initiativeBonus("", "2"), 2);
  assert.equal(initiativeBonus(undefined, undefined), 0);
  assert.equal(initiativeBonus("0", "2"), 0);
  assert.equal(initiativeBonus(7, "-1"), 7);
});

test("an action button rolls an attack, or shows the text with its saving throw", () => {
  assert.equal(actionCall({ type: "attack", name: "Bite", attackBonus: "+10", damage: "2d10+6" })[0], "dnd5e/dnd_attack");
  assert.equal(actionCall({ type: "attack", name: "Odd", attackBonus: "" })[0], "dnd5e/monster_action");
  const [name, args] = actionCall({ type: "save", name: "Fire Breath", saveDc: "17", saveAbility: "DEX", damage: "16d6", description: "Cone" });
  assert.deepEqual([name, args.saveDc, args.saveAbility, args.damage], ["dnd5e/monster_action", "17", "DEX", "16d6"]);
  assert.equal("saveDc" in actionCall({ type: "other", name: "Multiattack", saveDc: "9" })[1], false);
});

const bestiary = (edition) => JSON.parse(fs.readFileSync(new URL(`../../../data/srd-${edition}/monsters.json`, import.meta.url), "utf8")).monster;
const props = (monster) => Object.fromEntries(monsterToProps(monster).map((p) => [p.name, p.value]));

test("every action of every SRD monster has something to do", () => {
  for (const edition of ["5.1", "5.2"]) {
    for (const monster of bestiary(edition)) {
      const card = props(monster);
      for (let i = 0; i < Number(card.actions_count); i++) {
        const action = JSON.parse(card[`actions_${i}`]);
        const [name, args] = actionCall(action);
        if (name.endsWith("dnd_attack")) assert.match(args.attackBonus, /^[+-]\d+$/, `${monster.name}: ${action.name}`);
        else assert.ok(args.name && (args.description || args.saveDc), `${edition} ${monster.name}: ${action.name}`);
      }
    }
  }
});

test("2024 monsters proficient in initiative get their printed bonus", () => {
  const initiative = (name) => props(bestiary("5.2").find((m) => m.name === name)).initiative;
  assert.equal(initiative("Aboleth"), "7"); // SRD 5.2: Initiative +7 (17)
  assert.equal(initiative("Adult Black Dragon"), "12"); // SRD 5.2: Initiative +12 (22)
  assert.equal(props(bestiary("5.1")[0]).initiative, undefined);
});
