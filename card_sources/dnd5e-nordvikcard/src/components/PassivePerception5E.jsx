import { useProperty } from "../../hooks/useProperty";
import { passiveScore } from "../rules";

// 10 + the Perception skill bonus (the skill list calculates that one).
export const PassivePerception5E = ({ Api }) => {
  const [perception] = useProperty([Api, "Perception", 0]);

  return (
    <div className="dnd5e_attribute" style={{ justifyContent: "center", alignItems: "center" }}>
      <div className="dnd5e_attribute_name">Passive Perc.</div>
      <div className="dnd5e_attribute_value" style={{ lineHeight: "1.1", padding: "4px 0" }}>
        {passiveScore(perception)}
      </div>
    </div>
  );
};
