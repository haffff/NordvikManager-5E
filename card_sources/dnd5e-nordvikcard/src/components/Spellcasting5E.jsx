import React from "react";
import { FaDice, FaMinus, FaPlus } from "react-icons/fa";
import { useProperty } from "../../hooks/useProperty";
import { spellNumbers } from "../rules";
import { SLOT_LEVELS, ownedSlots, regainSlot, setPactLevel, setSlotMax, slotDots, spendSlot } from "../spellSlots";

const ABILITIES = ["intelligence", "wisdom", "charisma", "strength", "dexterity", "constitution"];

/** The spellcasting ability and the numbers it gives; ability is "" until the player picks one. */
export const useSpellcasting = (Api) => {
  const [ability, setAbility] = useProperty([Api, "spell_ability", ""]);
  const [modifier] = useProperty([Api, `${ability || "intelligence"}_mod`, 0]);
  const [proficiency] = useProperty([Api, "proficiency_bonus", 0]);
  return { ability: ability || "", setAbility, ...spellNumbers(modifier, proficiency) };
};

const NumberInput = ({ value, label, onChange }) => {
  const [draft, setDraft] = React.useState(String(value ?? 0));
  React.useEffect(() => setDraft(String(value ?? 0)), [value]);
  return (
    <label className="dnd5e_slot_max">
      <span>{label}</span>
      <input inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))} onBlur={() => onChange(draft)} />
    </label>
  );
};

// One level's slots: a dot each (filled while it's left), or a count when there are many.
// Any filled dot spends one, any empty one gets one back.
const SlotCounter = ({ slot, onSpend, onRegain }) => {
  const pact = slot.key === "pact";
  const name = `${pact ? "Pact" : "Level"} ${slot.level}`;
  const dots = slotDots(slot);

  return (
    <div
      className={`dnd5e_slot${slot.left ? "" : " empty"}${pact ? " pact" : ""}`}
      title={`${slot.left} of ${slot.max} left. Back on a ${pact ? "short or long" : "long"} rest`}
    >
      <span>{name}</span>
      {dots ? (
        <div className="dnd5e_slot_dots">
          {dots.map((left, i) => (
            <button
              key={i}
              className={`dnd5e_slot_dot${left ? " left" : ""}`}
              aria-label={`${name}: ${left ? "spend a slot" : "get a slot back"}`}
              onClick={left ? onSpend : onRegain}
            />
          ))}
        </div>
      ) : (
        <>
          <button title="Spend a slot" disabled={!slot.left} onClick={onSpend}><FaMinus size={8} /></button>
          <strong>{slot.left}/{slot.max}</strong>
          <button title="Get a slot back" disabled={slot.left >= slot.max} onClick={onRegain}><FaPlus size={8} /></button>
        </>
      )}
    </div>
  );
};

// Above the spell list: spell save DC, spell attack, and the spell slots left.
export const Spellcasting5E = ({ Api, casting, slots, applySlots }) => {
  const [edit, setEdit] = React.useState(false);
  const owned = ownedSlots(slots);

  return (
    <div className="dnd5e_casting">
      <div className="dnd5e_casting_row">
        <label className="dnd5e_casting_ability">
          <span>Spellcasting ability</span>
          <select value={casting.ability} onChange={(e) => casting.setAbility(e.target.value)}>
            <option value="">Choose…</option>
            {ABILITIES.map((a) => <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>)}
          </select>
        </label>
        {casting.ability && (
          <>
            <div className="dnd5e_casting_value"><span>Save DC</span><strong>{casting.saveDc}</strong></div>
            <div className="dnd5e_casting_value"><span>Spell attack</span><strong>{casting.attackBonus}</strong></div>
            <button
              className="dnd5e_use_btn"
              title="Roll a spell attack"
              onClick={() => Api.FireAction("dnd5e/dnd_attack", { name: "Spell", attackBonus: casting.attackBonus })}
            >
              <FaDice size={10} /> Attack
            </button>
          </>
        )}
        <button className="dnd5e_inventory_edit_btn dnd5e_casting_edit" onClick={() => setEdit((v) => !v)}>
          {edit ? "✓ Done" : owned.length ? "Edit slots" : "Set spell slots"}
        </button>
      </div>
      {edit ? (
        <div className="dnd5e_slots">
          {SLOT_LEVELS.map((level) => (
            <NumberInput key={level} label={`Level ${level}`} value={slots[level]?.max} onChange={(max) => applySlots((s) => setSlotMax(s, String(level), max))} />
          ))}
          <NumberInput label="Pact slots" value={slots.pact?.max} onChange={(max) => applySlots((s) => setSlotMax(s, "pact", max))} />
          <NumberInput label="Pact level" value={slots.pact?.level ?? 1} onChange={(level) => applySlots((s) => setPactLevel(s, level))} />
        </div>
      ) : owned.length > 0 && (
        <div className="dnd5e_slots">
          {owned.map((slot) => (
            <SlotCounter
              key={slot.key}
              slot={slot}
              onSpend={() => applySlots((s) => spendSlot(s, slot.key))}
              onRegain={() => applySlots((s) => regainSlot(s, slot.key))}
            />
          ))}
        </div>
      )}
    </div>
  );
};
