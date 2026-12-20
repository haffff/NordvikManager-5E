import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  armorClass, armorFromSrd, castNote, checkBonus, nextProficiency, passiveScore, pauseWeapon, resumeWeapon, setWeaponAuto, spellNumbers, weaponNumbers, weaponRules,
} from "./rules.js";

const mods = { strength: "3", dexterity: "1", spell: "4", proficiency: "2" }; // stored values are text

test("a skill tick goes none, proficient, expertise and back; a save has no expertise", () => {
  assert.deepEqual(["false", "true", "expertise"].map((s) => nextProficiency(s, true)), ["true", "expertise", "false"]);
  assert.equal(nextProficiency("true", false), "false");
  assert.equal(nextProficiency(undefined, false), "true");
  assert.deepEqual([false, true, "True", "expertise"].map((s) => checkBonus("1", "3", s)), [1, 4, 4, 7]);
});

test("a weapon with typed numbers keeps them", () => {
  assert.deepEqual(weaponNumbers({ attackBonus: "+9", damage: "1d8+7" }, mods), { attackBonus: "+9", damage: "1d8+7" });
});

test("an automatic weapon follows the character", () => {
  const sword = { auto: true, ability: "strength", damageDice: "1d8", magicBonus: 1 };
  assert.deepEqual(weaponNumbers(sword, mods), { attackBonus: "+6", damage: "1d8+4" });
  assert.deepEqual(weaponNumbers({ ...sword, proficient: false, magicBonus: 0 }, mods), { attackBonus: "+3", damage: "1d8+3" });
  assert.equal(weaponNumbers({ ...sword, ability: "finesse" }, { ...mods, dexterity: "5" }).attackBonus, "+8");
  assert.equal(weaponNumbers({ ...sword, ability: "spell" }, mods).attackBonus, "+7");
  assert.deepEqual(weaponNumbers({ auto: true, ability: "strength", damageDice: "1d6" }, { strength: "-1", proficiency: "2" }), { attackBonus: "+1", damage: "1d6-1" });
  assert.equal(weaponNumbers({ auto: true, ability: "dexterity", damageDice: "" }, mods).damage, ""); // a net
});

test("automatic numbers switched off: a weapon keeps its numbers, and goes back to automatic", () => {
  const sword = { name: "Longsword", attackBonus: "+0", damage: "1d8", auto: true, ability: "strength", damageDice: "1d8", magicBonus: 1 };
  const numbers = weaponNumbers(sword, mods);
  const paused = pauseWeapon(sword, numbers);
  assert.deepEqual(weaponNumbers(paused, { strength: "9", proficiency: "9" }), numbers); // no longer follows the character
  assert.deepEqual(resumeWeapon(paused), sword);
  // Typed meanwhile, or never automatic: left alone.
  const typed = { ...paused, attackBonus: "+9", autoPaused: undefined };
  assert.deepEqual([resumeWeapon(typed).auto, resumeWeapon(typed).attackBonus], [false, "+9"]);
  const manual = { name: "Club", attackBonus: "+2", damage: "1d4" };
  assert.deepEqual([pauseWeapon(manual, numbers), resumeWeapon(manual)], [manual, manual]);
});

test("SRD weapons: finesse, ranged, magic (5.1 and 5.2 spellings)", () => {
  assert.deepEqual(weaponRules({ type: "M|XPHB", property: ["F|XPHB", "L|XPHB"], dmg1: "1d4", bonusWeapon: "+1" }),
    { auto: true, ability: "finesse", damageDice: "1d4", magicBonus: 1, proficient: true });
  assert.equal(weaponRules({ type: "M", property: ["F"], dmg1: "1d8" }).ability, "finesse");
  assert.equal(weaponRules({ type: "R", property: ["A"], dmg1: "1d8" }).ability, "dexterity");
  assert.equal(weaponRules({ type: "M", dmg1: "1d8" }).ability, "strength");
});

test("turning Auto on takes the dice from the typed damage, and off brings the typed numbers back", () => {
  const typed = { attackBonus: "+5", damage: "1d8 + 3", itemType: "Ranged Weapon" };
  const auto = setWeaponAuto(typed, true);
  assert.deepEqual([auto.damageDice, auto.ability], ["1d8", "dexterity"]);
  assert.deepEqual(weaponNumbers(setWeaponAuto(auto, false), mods), { attackBonus: "+5", damage: "1d8 + 3" });
});

test("spell save DC and attack", () => {
  assert.deepEqual(spellNumbers("3", "2"), { saveDc: 13, attackBonus: "+5" });
  assert.equal(castNote({ slot: "Level 3 slot", savingThrow: ["dexterity"], saveDc: 15 }), "Level 3 slot. DC 15 Dexterity saving throw.\n");
  assert.equal(castNote({ slot: null, savingThrow: ["dexterity"], saveDc: null }), "");
  assert.equal(castNote({ slot: undefined, savingThrow: undefined, saveDc: 15 }), "");
});

const item = (armor, extra = {}) => ({ quantity: "1", equipped: true, armor, ...extra });

test("Armor Class from worn items", () => {
  assert.equal(armorClass([], "3"), 13);
  assert.equal(armorClass([item({ kind: "light", ac: 12 })], "3"), 15);
  assert.equal(armorClass([item({ kind: "medium", ac: 14 })], "3"), 16);
  assert.equal(armorClass([item({ kind: "medium", ac: 14 })], "-1"), 13);
  assert.equal(armorClass([item({ kind: "heavy", ac: 18 }), item({ kind: "shield", ac: 2 }), item({ kind: "bonus", ac: 1 })], "3"), 21);
  // In the bag, or none left: doesn't count. Two armors: the better one.
  assert.equal(armorClass([item({ kind: "heavy", ac: 18 }, { equipped: false }), item({ kind: "shield", ac: 2 }, { quantity: "0" })], "0"), 10);
  assert.equal(armorClass([item({ kind: "light", ac: 11 }), item({ kind: "medium", ac: 15 })], "2"), 17);
  assert.equal(armorClass([{ name: "Rope", quantity: "1" }], "1"), 11);
});

test("SRD armor, shields and other Armor Class items", () => {
  assert.deepEqual(armorFromSrd({ type: "HA|XPHB", ac: 18, bonusAc: "+2" }), { kind: "heavy", ac: 20 });
  assert.deepEqual(armorFromSrd({ type: "S", ac: 2 }), { kind: "shield", ac: 2 });
  assert.deepEqual(armorFromSrd({ bonusAc: "+1" }), { kind: "bonus", ac: 1 }); // Cloak of Protection
  assert.equal(armorFromSrd({ type: "M|XPHB", weaponCategory: "simple", bonusAc: "+5" }), null); // only while using it
  assert.equal(armorFromSrd({ type: "G" }), null);
});

test("bonuses that only apply sometimes", () => {
  const items = (edition) => Object.values(JSON.parse(fs.readFileSync(new URL(`../../../data/srd-${edition}/items.json`, import.meta.url), "utf8"))).find(Array.isArray);
  for (const edition of ["5.1", "5.2"]) {
    const armor = (name) => armorFromSrd(items(edition).find((i) => i.name === name));
    assert.deepEqual(armor("Bracers of Defense"), { kind: "unarmored", ac: 2 });
    assert.deepEqual(armor("Arrow-Catching Shield"), { kind: "shield", ac: 2 });
    assert.equal(armor("Rod of Alertness"), null);
    assert.deepEqual(armor("Ring of Protection"), { kind: "bonus", ac: 1 });
  }
  const bracers = item({ kind: "unarmored", ac: 2 });
  assert.equal(armorClass([bracers], "3"), 15);
  assert.equal(armorClass([bracers, item({ kind: "heavy", ac: 18 })], "3"), 18);
  assert.equal(armorClass([bracers, item({ kind: "shield", ac: 2 })], "3"), 15);
});

test("passive score", () => assert.equal(passiveScore("-1"), 9));
