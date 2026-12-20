// The roll actions (addon_files/Actions): who may run them, and their scripts, run here with
// Node the way the backend does (`vars` in, the returned object out).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const actionsDir = path.join(root, "addon_files/Actions");
const actions = Object.fromEntries(
  fs.readdirSync(actionsDir).map((f) => JSON.parse(fs.readFileSync(path.join(actionsDir, f), "utf8"))).map((a) => [a.name, a]),
);

const allSteps = (steps) => steps.flatMap((s) => [s, ...["Then", "Else", "Do"].flatMap((block) => allSteps(s.Data?.[block] ?? []))]);
const scripts = (name) => allSteps(actions[name].content).filter((s) => s.Type === "RunScript").map((s) => (s.Data.Include ? library(s.Data.Include) : "") + s.Data.Script);
// Run Script's Include: a file of the addon, by its key in the game.
const library = (key) => `${fs.readFileSync(path.join(root, "addon_files/Resources", key.replace(/^dnd5e_/, "")), "utf8")}\n`;
// Arrays and objects made in the script are this realm's, so deepEqual works on them.
const run = (name, vars, index = 0, game = undefined) =>
  new Function("vars", "game", scripts(name)[index])(Object.freeze({ playerIsGm: "false", playerId: "p1", ...vars }), game);

const EXECUTE = 2;
const baseName = (action) => action.replace(/^dnd5e[/.]/, "");

// ── Who may run them ──────────────────────────────────────────────────────────

// Cards a player uses: their own sheet, items, and a monster card the GM shared (a familiar).
const PLAYER_CARDS = ["dnd5e-nordvikcard", "dnd5e-monstercard", "dnd5e-itemcard", "dnd5e-itemcreator"];
// The turn order is the GM's: the button in chat works only for them.
const GM_ONLY = new Set(["apply_initiative"]);

const sources = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && /\.jsx?$/.test(e.name))
  .map((e) => fs.readFileSync(path.join(e.parentPath, e.name), "utf8"));

test("every action a player's card or a chat button runs exists and is allowed for players", () => {
  const used = new Set();
  for (const card of PLAYER_CARDS) {
    for (const source of sources(path.join(root, "card_sources", card, "src"))) {
      for (const [, name] of source.matchAll(/["'`](dnd5e\/\w+)["'`]/g)) used.add(name);
    }
  }
  for (const action of Object.values(actions)) {
    for (const step of allSteps(action.content)) {
      for (const text of [step.Data?.FollowUpActionName, ...(step.Data?.Script?.match(/dnd5e\/\w+/g) ?? [])]) {
        if (text?.startsWith("dnd5e/")) used.add(text);
      }
    }
  }
  assert.ok(used.has("dnd5e/roll_damage") && used.has("dnd5e/roll_skill") && used.has("dnd5e/apply_initiative"));

  for (const name of [...used].map(baseName)) {
    assert.ok(actions[name], `${name} doesn't exist`);
    const allowed = ((actions[name].genericPermission ?? 0) & EXECUTE) !== 0;
    assert.equal(allowed, !GM_ONLY.has(name), `${name}: genericPermission ${actions[name].genericPermission}`);
  }
});

test("only the GM changes the turn order", () => {
  for (const action of Object.values(actions)) {
    if (!allSteps(action.content).some((s) => s.Type === "TurnOrder")) continue;
    assert.equal(action.genericPermission ?? 0, 0, `${action.name} changes the turn order but players may run it`);
    const [first] = action.content;
    assert.deepEqual([first.Type, first.Data.EntityId, first.Data.Permission, first.Data.StopIfDenied], ["RequirePermission", "%gameId%", "Edit", true]);
  }
  // A player's initiative roll reaches it only through the GM branch.
  const gate = actions.roll_initiative.content.find((s) => s.Type === "If");
  assert.equal(gate.Data.Condition, "'%playerIsGm%' = 'true'");
  assert.ok(gate.Data.Then.some((s) => s.Data.Value === "dnd5e/apply_initiative"));
  assert.ok(!gate.Data.Else.some((s) => s.Type === "ExecuteAction"));
});

test("actions that run others run ones that exist", () => {
  for (const action of Object.values(actions)) {
    for (const step of allSteps(action.content).filter((s) => s.Type === "ExecuteAction")) {
      assert.ok(actions[baseName(step.Data.Value)], `${action.name} runs ${step.Data.Value}`);
    }
  }
});

// ── d20 rolls ─────────────────────────────────────────────────────────────────

test("a d20 roll: bonus, advantage and title", () => {
  const roll = (vars) => run("roll_d20", vars);
  assert.equal(roll({ d20_bonus: "5" }).d20_dice, "1d20+5");
  assert.equal(roll({ d20_bonus: "-1" }).d20_dice, "1d20-1");
  assert.equal(roll({ d20_bonus: "+7" }).d20_dice, "1d20+7");
  assert.equal(roll({ d20_bonus: 3 }).d20_dice, "1d20+3");
  assert.equal(roll({ d20_bonus: "2+1d4" }).d20_dice, "1d20+(2+1d4)");
  assert.equal(roll({ d20_bonus: "" }).d20_dice, "1d20");
  assert.equal(roll({}).d20_dice, "1d20");
  assert.equal(roll({ d20_bonus: "\u22121" }).d20_dice, "1d20-1"); // pasted from a stat block
  assert.equal(roll({ d20_bonus: "\u2014" }).d20_note, "");
  const unread = roll({ d20_bonus: "+5 (magic)", mode: "advantage" });
  assert.deepEqual([unread.d20_dice, unread.d20_note], ["2d20kh1", "With advantage. Rolled without the bonus \"+5 (magic)\": it isn't a number or dice"]);

  const advantage = roll({ d20_bonus: "2", mode: "advantage" });
  assert.deepEqual([advantage.d20_dice, advantage.d20_note], ["2d20kh1+2", "With advantage"]);
  assert.equal(roll({ mode: "disadvantage" }).d20_dice, "2d20kl1");

  assert.equal(roll({ d20_title: "sleight_of hand Check", d20_who: "Lia" }).d20_fullTitle, "Lia: Sleight of hand Check");
  assert.equal(roll({ d20_title: "Death Save" }).d20_fullTitle, "Death Save");
});

test("monster rolls are hidden only with the setting on, and only a GM's", () => {
  const hidden = { monster: "true", hideMonsterRolls: "true", playerIsGm: "true" };
  for (const [name, field, vars] of [["roll_d20", "d20_to", {}], ["dnd_attack", "atk_to", {}], ["roll_damage", "dmg_to", { damage: "1d6" }], ["monster_action", "act_to", {}], ["roll_initiative", "init_to", {}]]) {
    assert.equal(run(name, { ...vars, ...hidden })[field], "p1", name);
    assert.equal(run(name, { ...vars, ...hidden, monster: undefined })[field], "", `${name}: a character`);
    assert.equal(run(name, { ...vars, ...hidden, hideMonsterRolls: "false" })[field], "", `${name}: setting off`);
    assert.equal(run(name, { ...vars, ...hidden, playerIsGm: "false" })[field], "", `${name}: a player`);
  }
});

// ── Attacks and damage ────────────────────────────────────────────────────────

// Rolls and the turn order reach a script as the server's own objects: PascalCase, unlike in chat.
const d20 = (...results) => ({ Result: 0, Dices: results.map((Result, i) => ({ DiceValue: 20, Result, Kept: i === 0 })) });
const attack = (vars) => run("dnd_attack", { name: "Longsword", damageType: "Slashing", ...vars }, 1);

test("an attack offers its damage; a natural 20 doubles the dice, not the bonus", () => {
  const hit = attack({ atk_roll: d20(12), damage: "1d8+3" });
  assert.deepEqual([hit.atk_title, hit.atk_damage, hit.atk_button, hit.atk_label], ["Longsword — Attack", "1d8+3", "dnd5e/roll_damage", "Roll Damage"]);

  const crit = attack({ atk_roll: d20(20), damage: "2d6 + 1d8 + 3" });
  assert.deepEqual([crit.atk_title, crit.atk_damage, crit.atk_label], ["Longsword — Critical Hit!", "4d6+2d8+3", "Roll Critical Damage"]);
  assert.equal(attack({ atk_roll: d20(20), damage: "d8" }).atk_damage, "2d8");
  assert.equal(attack({ atk_roll: d20(20), damage: "4d6kh3+2" }).atk_damage, "8d6kh6+2");
  assert.equal(attack({ atk_roll: d20(20), damage: "(3d6dl+d4)*2" }).atk_damage, "(6d6dl2+2d4)*2");
});

test("with advantage the kept die decides", () => {
  assert.equal(attack({ atk_roll: d20(7, 20), damage: "1d6", atk_note: "With disadvantage" }).atk_title, "Longsword — Attack");
  const crit = attack({ atk_roll: d20(20, 4), damage: "1d6", atk_note: "With advantage" });
  assert.equal(crit.atk_message, "With advantage. Critical hit! Damage dice are doubled.");
  assert.match(attack({ atk_roll: d20(1), damage: "1d6" }).atk_message, /Natural 1/);
});

test("no damage button without damage", () => {
  for (const damage of [undefined, "", "—", "special"]) assert.equal(attack({ atk_roll: d20(20), damage }).atk_button, "", String(damage));
  for (const damage of ["1", "(1d8+3)*2", "3d6!", "1d8 + 3", "2d6/2", "-1+d4", "4d6kh3"]) assert.equal(attack({ atk_roll: d20(9), damage }).atk_button, "dnd5e/roll_damage", damage);
  for (const damage of ["1d8+", "1d8 3", "(1d8", "2(3)", "1d8+3 fire"]) {
    const refused = attack({ atk_roll: d20(9), damage });
    assert.deepEqual([refused.atk_button, refused.atk_message], ["", `Damage: ${damage} (can't be rolled)`]);
  }
});

test("damage: spaces are fine and the title says what it is", () => {
  assert.deepEqual(run("roll_damage", { name: "Bite", damage: "2d10 + 6", damageType: "Piercing" }), { dmg_dice: "2d10+6", dmg_title: "Bite — Damage (Piercing)", dmg_note: "", dmg_to: "" });
  assert.equal(run("roll_damage", { name: "Bite", damage: "1d4" }).dmg_title, "Bite — Damage");
});

test("a monster's save shows its DC and offers the damage", () => {
  const breath = run("monster_action", { name: "Fire Breath", saveDc: "17", saveAbility: "DEX", damage: "16d6", damageType: "Fire", description: "A cone." });
  assert.deepEqual([breath.act_title, breath.act_text, breath.act_button], ["Fire Breath — DC 17 DEX saving throw", "A cone.", "dnd5e/roll_damage"]);
  const multi = run("monster_action", { name: "Multiattack", description: "Three attacks." });
  assert.deepEqual([multi.act_title, multi.act_button], ["Multiattack", ""]);
});

// ── Hit Dice ──────────────────────────────────────────────────────────────────

test("a Hit Die heals at least 1 and never past the maximum", () => {
  const before = run("roll_hit_die", { hd_total: "5", hd_used: "2", hd_size: "10", hd_con: "-1", hd_card: "Lia" });
  assert.deepEqual(before, { hd_who: "Lia", hd_left: 3, hd_dice: "1d10-1" });
  assert.equal(run("roll_hit_die", { hd_total: "3", hd_used: "3" }).hd_left, 0);

  const heal = (card, result) => {
    const game = { getProperty: (id, name, fallback) => card[name] ?? fallback, setProperty: (id, name, value) => { card[name] = value; } };
    const { hd_message } = run("roll_hit_die", { cardId: "c", hd_roll: { Result: result } }, 1, game);
    return { ...card, hd_message };
  };
  const card = { hitdicemax: "5", hitdice: "2", hp: "10", maxhp: "30" };
  assert.deepEqual(heal({ ...card }, 7), { ...card, hp: 17, hitdice: 3, hd_message: "Hit points 10 → 17. Hit Dice left: 2" });
  assert.equal(heal({ ...card, hp: "28" }, 7).hp, 30);
  assert.equal(heal({ ...card }, -1).hp, 11);
  assert.equal(heal({ ...card, hp: "35" }, 4).hp, 35); // already above: not lowered
  assert.equal(heal({ ...card, hp: "3", maxhp: "0" }, 4).hp, 7); // no maximum on the sheet
  // The last die went to another roll in the meantime.
  assert.deepEqual(heal({ ...card, hitdice: "5" }, 7), { ...card, hitdice: "5", hd_message: "This roll doesn't count." });
});

test("checks, saves and Hit Dice go by the Character Name on the sheet, or the card's name", () => {
  const title = (vars) => run("roll_d20", { d20_title: "Arcana Check", d20_who: "Card", ...vars }).d20_fullTitle;
  assert.equal(title({ d20_character: " Lia " }), "Lia: Arcana Check");
  assert.equal(title({ d20_character: "" }), "Card: Arcana Check");
  assert.equal(run("roll_hit_die", { hd_card: "Card", hd_character: "Lia" }).hd_who, "Lia");
  assert.equal(run("roll_hit_die", { hd_card: "Card", hd_character: "" }).hd_who, "Card");
  for (const [name, output] of [["roll_d20", "d20_character"], ["roll_hit_die", "hd_character"]]) {
    const read = actions[name].content.find((s) => s.Data.Output === output);
    assert.deepEqual([read.Data.ParentId, read.Data.PropertyName], ["%cardId%", "character_name"]);
  }
});

// ── Initiative ────────────────────────────────────────────────────────────────

const initiative = (vars) => run("apply_initiative", { init_card: "CARD-1", init_name: "Goblin", init_tokens: [], init_stored: "", init_order: { Round: 1, Entries: [] }, ...vars });

test("initiative goes to every token of the card, updating the ones already in the order", () => {
  const result = initiative({
    init_tokens: [{ id: "t1", cardId: "card-1" }, { id: "t2", cardId: "card-1" }, { id: "t3", cardId: "card-2" }],
    init_order: { Round: 1, CurrentEntryId: "e1", Entries: [{ Id: "e1", ElementId: "T2" }] },
  });
  assert.deepEqual([result.init_add, result.init_change, result.init_remove], [[{ elementId: "t1", name: "" }], [{ entryId: "e1" }], []]);
});

test("without a token a card has its own entry, also next to one with the same name", () => {
  const order = { Round: 1, CurrentEntryId: "e1", Entries: [{ Id: "e1", Name: "Goblin", ElementId: null }] };
  assert.deepEqual(initiative({ init_order: order }).init_add, [{ elementId: "", name: "Goblin" }]);
  const again = initiative({ init_order: order, init_stored: "e1" });
  assert.deepEqual([again.init_add, again.init_change], [[], [{ entryId: "e1" }]]);
  // Its token replaces that entry.
  const placed = initiative({ init_order: order, init_stored: "e1", init_tokens: [{ id: "t1", cardId: "card-1" }] });
  assert.deepEqual([placed.init_add, placed.init_remove], [[{ elementId: "t1", name: "" }], [{ entryId: "e1" }]]);
});

test("a character goes by the Character Name on the sheet, in chat and in the turn order", () => {
  const title = (vars) => run("roll_initiative", { init_name: "Card", ...vars }).init_name;
  assert.equal(title({ init_character: " Lia " }), "Lia");
  assert.equal(title({ init_character: "" }), "Card");
  assert.equal(title({}), "Card");
  assert.equal(initiative({ init_character: "Lia" }).init_add[0].name, "Lia");
  assert.equal(initiative({ init_character: "Lia", init_tokens: [{ id: "t1", cardId: "card-1" }] }).init_add[0].name, "Lia");
  for (const [name, card] of [["roll_initiative", "%cardId%"], ["apply_initiative", "%init_card%"]]) {
    const read = actions[name].content.find((s) => s.Data.Output === "init_character");
    assert.deepEqual([read.Data.ParentId, read.Data.PropertyName], [card, "character_name"]);
  }
});

test("the highest starts, unless the fight has moved on", () => {
  const atStart = (order) => initiative({ init_order: order }).init_atStart;
  const Entries = [{ Id: "a" }, { Id: "b" }];
  assert.equal(atStart({ Round: 1, Entries: [] }), "true");
  assert.equal(atStart({ Round: 1, CurrentEntryId: "a", Entries }), "true");
  assert.equal(atStart({ Round: 1, CurrentEntryId: "b", Entries }), "false");
  assert.equal(atStart({ Round: 2, CurrentEntryId: "a", Entries }), "false");
});

test("a hidden roll's entry is hidden too", () => {
  assert.equal(initiative({ init_to: "gm" }).init_hidden, "true");
  assert.equal(initiative({ init_to: "" }).init_hidden, "false");
  assert.equal(initiative({}).init_hidden, "false");
});
