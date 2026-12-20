// Spell slots on the character sheet, stored as one JSON object in the card's
// "dnd5e_spell_slots" property: { "1": { max, used }, ..., "9": ..., pact: { level, max, used } }.
// The player sets the maximums; casting spends one, a rest gives them back.

export const SPELL_SLOTS_PROPERTY = "dnd5e_spell_slots";
export const SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const MAX_SLOTS = 20;
const MAX_DOTS = 5;

const whole = (value, max) => Math.max(0, Math.min(max, Number.parseInt(value, 10) || 0));

/** The stored slots; anything unreadable reads as none. */
export const parseSlots = (value) => {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};

export const slotLeft = (slots, key) => Math.max(0, (slots[key]?.max ?? 0) - (slots[key]?.used ?? 0));

/** The kinds of slot the character has, lowest first: [{ key, level, max, left }], Pact Magic last. */
export const ownedSlots = (slots) =>
  [...SLOT_LEVELS.map((level) => ({ key: String(level), level })), { key: "pact", level: whole(slots.pact?.level, 9) || 1 }]
    .map((slot) => ({ ...slot, max: slots[slot.key]?.max ?? 0, left: slotLeft(slots, slot.key) }))
    .filter((slot) => slot.max > 0);

/** One entry per slot, true while it's left, to show as dots; null when there are too many for that. */
export const slotDots = (slot) => (slot.max <= MAX_DOTS ? Array.from({ length: slot.max }, (_, i) => i < slot.left) : null);

/** The slots a spell of `level` can be cast with (some may have none left). A cantrip needs none. */
export const castOptions = (slots, level) => (level > 0 ? ownedSlots(slots).filter((slot) => slot.level >= level) : []);

const change = (slots, key, fields) => ({ ...slots, [key]: { max: 0, used: 0, ...slots[key], ...fields } });

export const setSlotMax = (slots, key, value) => {
  const max = whole(value, MAX_SLOTS);
  if (max === (slots[key]?.max ?? 0)) return slots;
  return change(slots, key, { max, used: Math.min(slots[key]?.used ?? 0, max) });
};
export const setPactLevel = (slots, value) => {
  const level = whole(value, 9) || 1;
  return level === (slots.pact?.level ?? 1) ? slots : change(slots, "pact", { level });
};

export const spendSlot = (slots, key) => (slotLeft(slots, key) > 0 ? change(slots, key, { used: (slots[key].used ?? 0) + 1 }) : slots);
export const regainSlot = (slots, key) => ((slots[key]?.used ?? 0) > 0 ? change(slots, key, { used: slots[key].used - 1 }) : slots);

/** A long rest gives every slot back; a short rest only Pact Magic. Nothing to give back: the same object. */
export const restSlots = (slots, kind) =>
  Object.keys(slots)
    .filter((key) => (kind === "long" || key === "pact") && (slots[key]?.used ?? 0) > 0)
    .reduce((next, key) => change(next, key, { used: 0 }), slots);

/**
 * Changes made faster than the server sends them back: each starts from the one before it.
 * `received(stored)` takes the property's value as it comes in, `apply(fn)` writes fn(slots).
 */
export const slotWriter = (write) => {
  let latest = {};
  let sent = []; // written, not back yet
  return {
    received: (stored) => {
      const i = sent.indexOf(stored);
      sent = i < 0 ? [] : sent.slice(i + 1);
      if (!sent.length) latest = parseSlots(stored);
    },
    apply: (fn) => {
      const next = fn(latest);
      if (next === latest) return;
      latest = next;
      const stored = JSON.stringify(next);
      sent.push(stored);
      write(stored);
    },
  };
};

export const slotName = (slot) => (slot.key === "pact" ? `Pact Magic (level ${slot.level})` : `Level ${slot.level}`);
