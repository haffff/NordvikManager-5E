import React from "react";
import { useProperty } from "./useProperty";
import { SPELL_SLOTS_PROPERTY, parseSlots } from "../src/spellSlots.js";

/** The character's spell slots, and `apply(fn)` to change them: fn gets the slots and returns the new ones (src/spellSlots.js). */
export const useSpellSlots = (Api) => {
  const [stored, setStored] = useProperty([Api, SPELL_SLOTS_PROPERTY, "{}"]);
  const slots = React.useMemo(() => parseSlots(stored), [stored]);

  const apply = (fn) => {
    const next = fn(slots);
    if (next !== slots) setStored(JSON.stringify(next));
  };

  return [slots, apply];
};
