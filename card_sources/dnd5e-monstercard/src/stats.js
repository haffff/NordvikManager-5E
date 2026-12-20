// The monster card's saving throws, skills and initiative, read from its text fields.

const ABILITIES = [
  ["STR", "strength", "Strength"], ["DEX", "dexterity", "Dexterity"], ["CON", "constitution", "Constitution"],
  ["INT", "intelligence", "Intelligence"], ["WIS", "wisdom", "Wisdom"], ["CHA", "charisma", "Charisma"],
];

/** "Perception +9, Sleight of Hand −1" → [{ name, bonus }]; parts without a bonus are left out. */
export const parseBonuses = (text) =>
  String(text ?? "").split(/[,;]/).flatMap((part) => {
    const match = part.trim().match(/^(.+?)\s*([+\-−–]\s*\d+)\b/);
    return match ? [{ name: match[1].trim(), bonus: match[2].replace(/\s+/g, "").replace(/[−–]/, "-") }] : [];
  });

/** All six saving throws: the listed bonus, else the ability's modifier. mods: { strength: "3", ... }. */
export const savingThrows = (text, mods) => {
  const listed = parseBonuses(text);
  return ABILITIES.map(([short, key, name]) => {
    const found = listed.find((s) => s.name.slice(0, 3).toUpperCase() === short);
    const modifier = Number.parseInt(mods[key], 10) || 0;
    return { short, name, proficient: !!found, bonus: found?.bonus ?? (modifier >= 0 ? `+${modifier}` : String(modifier)) };
  });
};

/** The initiative bonus to roll: what the card says, else the Dexterity modifier. */
export const initiativeBonus = (stored, dexterityMod) =>
  stored === undefined || stored === null || String(stored).trim() === "" ? (Number.parseInt(dexterityMod, 10) || 0) : (Number.parseInt(stored, 10) || 0);

/** The action a monster's action button runs, and its arguments: an attack roll, or its text in chat. */
export const actionCall = (action) => {
  const { name, damage, damageType, attackBonus, saveDc, saveAbility, description } = action;
  if (action.type === "attack" && /\d/.test(attackBonus ?? "")) {
    return ["dnd5e/dnd_attack", { name, attackBonus, damage, damageType }];
  }
  const save = action.type === "save" ? { saveDc, saveAbility } : {};
  return ["dnd5e/monster_action", { name, damage: action.type === "other" ? "" : damage, damageType, description, ...save }];
};
