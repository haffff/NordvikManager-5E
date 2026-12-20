import React from "react";
import { useProperty } from "../../../hooks/useProperty";
import { checkBonus, nextProficiency, proficiencyLevel } from "../../rules";

const PROFICIENCY_HINT = { none: "Not proficient", proficient: "Proficient", expertise: "Expertise: double proficiency bonus" };

// A saving throw / skill row: proficiency checkbox, computed bonus, clickable name.
// The bonus is `{modifier}` plus `proficiency_bonus` when proficient (twice with
// expertise, which the checkbox offers as a third state for skills), and is
// written back to the `{name}` property.
export const BonusListItem5E = ({ name, Api, modifier, onCalculation, onNameClick, expertise = false }) => {
  const [value, setValue] = useProperty([Api, name, 0]);
  const [proficiency, setProficiency] = useProperty([Api, name + "_proficiency", false]);
  const [modifierValue] = useProperty([Api, modifier, 0]);
  const [proficiencyBonus] = useProperty([Api, "proficiency_bonus", 0]);

  const proficient = proficiencyLevel(proficiency);

  React.useEffect(() => {
    if (modifierValue === undefined || proficiencyBonus === undefined) return;
    const calculated = checkBonus(modifierValue, proficiencyBonus, proficiency);
    if (onCalculation) onCalculation(name, calculated);
    if (Number(value) !== calculated) setValue(calculated);
  }, [proficiencyBonus, proficiency, modifierValue]);

  return (
    <div className="dnd5e_listItem">
      <div className="dnd5e_listItem_prof">
        <input
          type="checkbox"
          className={proficient === "expertise" ? "dnd5e_expertise" : undefined}
          title={PROFICIENCY_HINT[proficient]}
          checked={proficient !== "none"}
          onChange={() => setProficiency(nextProficiency(proficiency, expertise))}
        />
      </div>
      <div className="dnd5e_listItem_value">{value >= 0 ? `+${value}` : value}</div>
      <div
        className="dnd5e_listItem_name"
        onClick={() => {
          if (onNameClick) onNameClick(name);
        }}
      >
        {name.split("_").join(" ")}
      </div>
    </div>
  );
};
