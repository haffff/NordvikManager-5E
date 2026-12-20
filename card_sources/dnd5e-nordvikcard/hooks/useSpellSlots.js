import React from "react";
import { useProperty } from "./useProperty";
import { SPELL_SLOTS_PROPERTY, parseSlots, slotWriter } from "../src/spellSlots.js";

/** The character's spell slots, and `apply(fn)` to change them: fn gets the slots and returns the new ones (src/spellSlots.js). */
export const useSpellSlots = (Api) => {
  const [stored, setStored] = useProperty([Api, SPELL_SLOTS_PROPERTY, "{}"]);
  const slots = React.useMemo(() => parseSlots(stored), [stored]);

  const write = React.useRef(setStored);
  write.current = setStored;
  const [writer] = React.useState(() => slotWriter((value) => write.current(value)));
  React.useEffect(() => writer.received(stored), [stored]);

  return [slots, writer.apply];
};
