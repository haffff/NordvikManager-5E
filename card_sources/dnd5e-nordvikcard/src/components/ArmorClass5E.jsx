import React from "react";
import { useProperty } from "../../hooks/useProperty";
import { usePropertyList } from "../../hooks/usePropertyList";
import { armorClass } from "../rules";

// Armor Class ("armor"): worked out from the equipped inventory items, or typed by hand.
// Typing a number turns the calculation off. A sheet that already had a number keeps it.
// automations: false when the GM switched automatic numbers off; the number then stays as it is.
export const ArmorClass5E = ({ Api, automations = true }) => {
  const [armor, setArmor] = useProperty([Api, "armor", 0]);
  const [dexterity] = useProperty([Api, "dexterity_mod", 0]);
  const [items, count] = usePropertyList([Api, "inventory", true]);
  const [auto, setAuto] = React.useState(null);
  const [inputValue, setInputValue] = React.useState("");

  React.useEffect(() => {
    const onChange = (property) => setAuto(String(property?.value) === "true");
    (async () => {
      const stored = await Api.Properties.Get("armor");
      await Api.Properties.Init("armor_auto", Number(stored?.value) > 0 ? "false" : "true");
      onChange(await Api.Properties.Get("armor_auto"));
      Api.Properties.Subscribe("armor_auto", onChange);
    })();
    return () => Api.Properties.Unsubscribe("armor_auto", onChange);
  }, [Api]);

  // The list loads in steps (count, then items): calculate only from a whole one.
  const loaded = dexterity !== undefined && count && typeof count === "object" && items.length === (parseInt(count.value) || 0);
  const calculated = loaded ? armorClass(items, dexterity) : null;

  React.useEffect(() => {
    if (automations && auto && calculated !== null && armor !== undefined && Number(armor) !== calculated) setArmor(calculated);
  }, [automations, auto, calculated, armor]);

  React.useEffect(() => {
    setInputValue(armor ?? "");
  }, [armor]);

  const toggle = (value) => {
    setAuto(value);
    Api.Properties.Set("armor_auto", String(value));
  };

  return (
    <div className="dnd5e_attribute" style={{ justifyContent: "center", alignItems: "center" }}>
      <div className="dnd5e_attribute_name">Armor Class</div>
      <input
        className="dnd5e_attribute_value"
        type="text"
        value={inputValue}
        onChange={(e) => {
          if (!isNaN(e.target.value)) setInputValue(e.target.value);
        }}
        onBlur={() => {
          if (isNaN(inputValue) || inputValue === "" || Number(inputValue) === Number(armor)) {
            setInputValue(armor ?? "");
            return;
          }
          if (auto) toggle(false);
          setArmor(parseInt(inputValue));
        }}
      />
      {automations && (
        <label className="dnd5e_auto_toggle" title="Work it out from Dexterity and the worn armor in the inventory">
          <input type="checkbox" checked={!!auto} onChange={(e) => toggle(e.target.checked)} /> Auto
        </label>
      )}
    </div>
  );
};
