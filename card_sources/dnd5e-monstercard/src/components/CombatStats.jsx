import React from "react";
import { useProperty } from "../../hooks/useProperty";
import { initiativeBonus, parseBonuses, savingThrows } from "../stats";

const StatBox = ({ label, propertyName, Api, initValue = 0, wide = false }) => {
  const [value, setValue] = useProperty([Api, propertyName, initValue]);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => { setDraft(value ?? ""); }, [value]);

  return (
    <div className={`dnd5e_attribute${wide ? " monster_stat_wide" : ""}`}>
      <div className="dnd5e_attribute_name">{label}</div>
      <input
        className="dnd5e_attribute_value"
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const n = parseInt(draft, 10);
          const v = isNaN(n) ? draft : n;
          setValue(v);
        }}
      />
    </div>
  );
};

const TextRow = ({ label, propertyName, Api, initValue = "", placeholder = "" }) => {
  const [value, setValue] = useProperty([Api, propertyName, initValue]);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => { setDraft(value ?? ""); }, [value]);

  return (
    <div className="monster_text_row">
      <span className="monster_text_label">{label}</span>
      <input
        className="monster_text_input dnd5e_text_value"
        type="text"
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => { if (draft !== (value ?? "")) setValue(draft); }}
      />
    </div>
  );
};

const RollChips = ({ Api, rolls }) =>
  rolls.length > 0 && (
    <div className="monster_roll_chips">
      {rolls.map((roll) => (
        <button
          key={roll.label}
          className={roll.strong ? "strong" : ""}
          title={`Roll ${roll.title}`}
          onClick={() => Api.FireAction("dnd5e/roll_check", { title: roll.title, bonus: roll.bonus })}
        >
          {roll.label} {roll.bonus}
        </button>
      ))}
    </div>
  );

// Initiative: the Dexterity modifier unless the card says otherwise. A GM's roll goes straight
// into the turn order, for every token of this card on the map.
const InitiativeBox = ({ Api }) => {
  const [stored, setStored] = useProperty([Api, "initiative", ""]);
  const [dexterity] = useProperty([Api, "dexterity_mod", 0]);
  const bonus = initiativeBonus(stored, dexterity);
  const [draft, setDraft] = React.useState("");
  React.useEffect(() => { setDraft(String(bonus)); }, [bonus]);
  // Also one just typed that isn't saved yet.
  const typedBonus = Number.isNaN(parseInt(draft, 10)) ? bonus : parseInt(draft, 10);

  return (
    <div className="dnd5e_attribute">
      <div className="dnd5e_attribute_name">Initiative</div>
      <input
        className="dnd5e_attribute_value"
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const n = parseInt(draft, 10);
          if (isNaN(n)) { setStored(""); setDraft(String(initiativeBonus("", dexterity))); }
          else if (n !== bonus) setStored(n);
          else setDraft(String(bonus));
        }}
      />
      <div
        className="dnd5e_listItem_name"
        style={{ textAlign: "center" }}
        title="Roll it and put this card's tokens in the turn order"
        onClick={() => Api.FireAction("dnd5e/roll_initiative", { bonus: typedBonus })}
      >
        Roll
      </div>
    </div>
  );
};

const SavesAndSkills = ({ Api }) => {
  const [saves] = useProperty([Api, "saving_throws", ""]);
  const [skills] = useProperty([Api, "skills_text", ""]);
  const [strength] = useProperty([Api, "strength_mod", 0]);
  const [dexterity] = useProperty([Api, "dexterity_mod", 0]);
  const [constitution] = useProperty([Api, "constitution_mod", 0]);
  const [intelligence] = useProperty([Api, "intelligence_mod", 0]);
  const [wisdom] = useProperty([Api, "wisdom_mod", 0]);
  const [charisma] = useProperty([Api, "charisma_mod", 0]);
  const mods = { strength, dexterity, constitution, intelligence, wisdom, charisma };

  return (
    <>
      <TextRow label="Saves" propertyName="saving_throws" Api={Api} placeholder="STR +4, CON +6" />
      <RollChips
        Api={Api}
        rolls={savingThrows(saves, mods).map((s) => ({ label: s.short, title: `${s.name} Saving Throw`, bonus: s.bonus, strong: s.proficient }))}
      />
      <TextRow label="Skills" propertyName="skills_text" Api={Api} placeholder="Perception +5, Stealth +3" />
      <RollChips Api={Api} rolls={parseBonuses(skills).map((s) => ({ label: s.name, title: `${s.name} Check`, bonus: s.bonus }))} />
    </>
  );
};

export const CombatStats = ({ Api }) => (
  <div className="dnd-panel monster_combat_panel">
    <div className="dnd-panel-title">Combat</div>
    <div className="monster_combat_stats_row">
      <StatBox label="AC"    propertyName="armor"  Api={Api} />
      <StatBox label="HP"    propertyName="hp"     Api={Api} />
      <StatBox label="Max HP"propertyName="maxhp"  Api={Api} />
      <InitiativeBox Api={Api} />
      <StatBox label="Speed" propertyName="speed"  Api={Api} wide />
    </div>
    <TextRow label="Senses"    propertyName="senses"            Api={Api} placeholder="darkvision 60 ft., passive Perception 12" />
    <TextRow label="Languages" propertyName="languages"         Api={Api} placeholder="Common, Draconic" />
    <SavesAndSkills Api={Api} />
  </div>
);
