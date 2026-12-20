// The sheet's calculated numbers: weapon attack and damage, spell save DC and attack,
// Armor Class, and the proficiency steps of a skill.

const int = (value, fallback = 0) => {
  const n = Number.parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};
export const signed = (n) => (n >= 0 ? `+${n}` : String(n));

// ── Proficiency ───────────────────────────────────────────────────────────────

/** "none", "proficient" or "expertise", from the stored `<skill>_proficiency` value. */
export const proficiencyLevel = (stored) => {
  const value = String(stored ?? "").toLowerCase();
  return value === "expertise" ? "expertise" : value === "true" ? "proficient" : "none";
};

/** The value to store after a click: not proficient, proficient and, for skills, expertise. */
export const nextProficiency = (stored, withExpertise) => {
  const level = proficiencyLevel(stored);
  if (level === "none") return "true";
  return level === "proficient" && withExpertise ? "expertise" : "false";
};

export const checkBonus = (modifier, proficiencyBonus, stored) =>
  int(modifier) + int(proficiencyBonus) * { none: 0, proficient: 1, expertise: 2 }[proficiencyLevel(stored)];

// ── Weapons ───────────────────────────────────────────────────────────────────

/** What a weapon attacks with: "finesse" is the better of Strength and Dexterity. */
export const WEAPON_ABILITIES = { strength: "Strength", dexterity: "Dexterity", finesse: "Finesse (best)", spell: "Spellcasting" };

const abilityModifier = (ability, mods) =>
  ability === "finesse" ? Math.max(int(mods.strength), int(mods.dexterity)) : int(mods[ability]);

const addFlat = (dice, flat) => (!dice ? "" : flat ? `${dice}${signed(flat)}` : dice);

/**
 * The attack bonus and damage to use. A weapon with `auto` works them out from the
 * character; any other keeps what was typed. mods: { strength, dexterity, spell, proficiency }.
 */
export const weaponNumbers = (weapon, mods) => {
  if (!weapon.auto) return { attackBonus: weapon.attackBonus ?? "", damage: weapon.damage ?? "" };
  const modifier = abilityModifier(weapon.ability ?? "strength", mods);
  const magic = int(weapon.magicBonus);
  return {
    attackBonus: signed(modifier + magic + (weapon.proficient === false ? 0 : int(mods.proficiency))),
    damage: addFlat(weapon.damageDice ?? "", modifier + magic),
  };
};

const defaultAbility = (weapon) => weapon.ability ?? (/ranged/i.test(weapon.itemType ?? "") ? "dexterity" : "strength");

/** Turns the calculation on (the dice are taken from the typed damage) or off (the typed numbers are back). */
export const setWeaponAuto = (weapon, auto) =>
  auto
    ? {
        ...weapon,
        auto: true,
        ability: defaultAbility(weapon),
        damageDice: weapon.damageDice ?? String(weapon.damage ?? "").replace(/\s+/g, "").replace(/([+-]\d+)+$/, ""),
      }
    : { ...weapon, auto: false };

/**
 * Automatic numbers switched off for the game: an automatic weapon keeps its numbers as typed
 * ones. `autoPaused` holds what was typed before, for when they are switched on again.
 */
export const pauseWeapon = (weapon, numbers) =>
  weapon.auto ? { ...weapon, ...numbers, auto: false, autoPaused: { attackBonus: weapon.attackBonus, damage: weapon.damage } } : weapon;

/** Switched on again: automatic as before. A weapon whose numbers were typed meanwhile keeps them. */
export const resumeWeapon = ({ autoPaused, ...weapon }) => (autoPaused ? { ...weapon, ...autoPaused, auto: true } : weapon);

/** The calculation's fields for a weapon from the SRD data. */
export const weaponRules = (item) => {
  const properties = (item.property ?? []).map((p) => String(p?.uid ?? p).split("|")[0]);
  return {
    auto: true,
    ability: properties.includes("F") ? "finesse" : item.type?.split("|")[0] === "R" ? "dexterity" : "strength",
    damageDice: item.dmg1 ?? "",
    magicBonus: int(item.bonusWeapon),
    proficient: true,
  };
};

// ── Spellcasting ──────────────────────────────────────────────────────────────

export const spellNumbers = (modifier, proficiencyBonus) => ({
  saveDc: 8 + int(modifier) + int(proficiencyBonus),
  attackBonus: signed(int(modifier) + int(proficiencyBonus)),
});

/** The first line of a cast spell's chat card: the slot used and the saving throw to make. */
export const castNote = ({ slot, savingThrow, saveDc }) => {
  const saves = (Array.isArray(savingThrow) ? savingThrow : []).map((a) => a.charAt(0).toUpperCase() + a.slice(1));
  const parts = [slot, saves.length && saveDc != null ? `DC ${saveDc} ${saves.join(" or ")} saving throw` : ""].filter(Boolean);
  return parts.length ? `${parts.join(". ")}.\n` : "";
};

// ── Armor Class ───────────────────────────────────────────────────────────────

export const ARMOR_KINDS = { light: "Light armor", medium: "Medium armor", heavy: "Heavy armor", shield: "Shield", bonus: "AC bonus", unarmored: "AC bonus without armor" };
const ARMOR_BY_TYPE = { LA: "light", MA: "medium", HA: "heavy", S: "shield" };

export const armorHint = ({ kind, ac }) =>
  `${ARMOR_KINDS[kind] ?? "Armor"}, AC ${["shield", "bonus", "unarmored"].includes(kind) ? signed(int(ac)) : int(ac)}. Counts while Armor Class is on Auto.`;

/**
 * { kind, ac } of an SRD item that changes Armor Class when worn (its magic bonus included), or null.
 * A bonus that depends on the attack (Arrow-Catching Shield) or has to be switched on (rods) is left out.
 */
export const armorFromSrd = (item) => {
  const text = JSON.stringify(item.entries ?? "");
  const type = String(item.type ?? "").split("|")[0];
  const bonus = type === "RD" || /against ranged attack/i.test(text.slice(0, 120)) ? 0 : int(item.bonusAc);
  const kind = ARMOR_BY_TYPE[type];
  if (kind && item.ac != null) return { kind, ac: int(item.ac) + bonus };
  if (!bonus || item.weapon || item.weaponCategory) return null;
  return { kind: /wearing no armor/i.test(text) ? "unarmored" : "bonus", ac: bonus };
};

/** Armor Class from the equipped items: the best armor (else 10 + Dexterity), the best shield and every other bonus. */
export const armorClass = (items, dexterity) => {
  const dex = int(dexterity);
  const worn = (items ?? []).filter((i) => i?.equipped && i.armor && int(i.quantity, 1) > 0).map((i) => ({ kind: i.armor.kind, ac: int(i.armor.ac) }));
  const value = { light: (ac) => ac + dex, medium: (ac) => ac + Math.min(dex, 2), heavy: (ac) => ac };
  const bodies = worn.filter((a) => value[a.kind]).map((a) => value[a.kind](a.ac));
  const shields = worn.filter((a) => a.kind === "shield").map((a) => a.ac);
  const unarmored = !bodies.length && !shields.length;
  const bonuses = worn.filter((a) => a.kind === "bonus" || (a.kind === "unarmored" && unarmored)).reduce((sum, a) => sum + a.ac, 0);
  return (bodies.length ? Math.max(...bodies) : 10 + dex) + Math.max(0, ...shields) + bonuses;
};

export const passiveScore = (bonus) => 10 + int(bonus);
