// Advantage / disadvantage for the next d20 roll: a wrapped Api whose FireAction adds the
// chosen mode to the actions that roll a d20, then resets it. Used by the character sheet
// and the monster card (which also marks its rolls as a monster's, so 5E Settings can hide them).

export const ROLL_MODES = { normal: "Normal", advantage: "Advantage", disadvantage: "Disadvantage" };

const D20_ACTIONS = new Set([
  "roll_attribute", "roll_saving_throw", "roll_skill", "roll_check", "roll_initiative", "roll_death_save", "dnd_attack",
]);

/** Whether an action ("dnd5e/roll_skill", or "dnd_attack" as weapons store it) rolls a d20. */
export const rollsD20 = (action) => D20_ACTIONS.has(String(action ?? "").replace(/^dnd5e[/.]/, ""));

/**
 * `Api` with FireAction adding { mode } (when it isn't normal) to d20 rolls and calling
 * `onUsed` after them, plus `extra` on every action. `getMode` is read at the click.
 */
export const withRollMode = (Api, getMode, onUsed, extra = {}) =>
  Object.create(Api, {
    FireAction: {
      enumerable: true,
      value: (action, args = {}) => {
        if (!rollsD20(action)) return Api.FireAction(action, { ...extra, ...args });
        const mode = getMode();
        const result = Api.FireAction(action, { ...extra, ...args, ...(mode && mode !== "normal" ? { mode } : {}) });
        onUsed();
        return result;
      },
    },
  });
