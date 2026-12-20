import React from "react";
import { ROLL_MODES } from "../../../dnd5e-nordvikcard/src/rollMode";

// Normal, advantage or disadvantage for the next d20 roll; back to normal after it.
export const RollModeSwitch = ({ mode, setMode }) => (
  <div className="dnd5e_roll_mode" role="radiogroup" aria-label="Next d20 roll">
    {["advantage", "normal", "disadvantage"].map((key) => (
      <button
        key={key}
        role="radio"
        aria-checked={mode === key}
        className={mode === key ? `active dnd5e_roll_mode_${key}` : ""}
        title={key === "normal" ? "Roll one d20" : `Roll the next d20 with ${key}, then back to normal`}
        onClick={() => setMode(key)}
      >
        {ROLL_MODES[key]}
      </button>
    ))}
  </div>
);
