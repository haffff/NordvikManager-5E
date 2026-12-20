// Shared by the roll actions' scripts (Run Script → Include: dnd5e_rolls.js). Runs on the
// server, not in a card.

/** The player to whisper to: the GM, for a monster's roll with "Hide monster rolls" on. "" is everyone. */
function whisperTo(vars) {
  var hidden = String(vars.monster) === "true" && String(vars.playerIsGm) === "true" && String(vars.hideMonsterRolls) === "true";
  return hidden ? String(vars.playerId) : "";
}

/** Who a roll is by: the Character Name on the sheet, or the card's name when that is empty. */
function nameOf(character, cardName) {
  return String(character || "").trim() || String(cardName || "");
}

/** Typed dice without spaces and with plain minus signs. "—" or "-" means there are none. */
function cleanFormula(text) {
  var formula = String(text == null ? "" : text).trim().replace(/[\u2212\u2013\u2014]/g, "-");
  if (/^-*$/.test(formula)) return "";
  // "1d8 3" isn't 1d83.
  return /[0-9a-z)]\s+[0-9a-z(]/i.test(formula) ? formula : formula.replace(/\s+/g, "");
}

var DICE = /(\d*)d(\d+|f)((?:!|[kd][hl]\d*|c[sf][<>=]\d+)*)/gi;

/** Whether the app's dice roller can read it (its grammar: DiceExpressionParser.cs). */
function canRoll(formula) {
  var rest = formula.replace(DICE, "1").replace(/\d+/g, "n");
  for (var before = null; before !== rest;) {
    before = rest;
    rest = rest.replace(/\([-+]*n(?:[-+*\/][-+]*n)*\)/g, "n");
  }
  return /^[-+]*n(?:[-+*\/][-+]*n)*$/.test(rest);
}

/** Twice the dice, for a critical hit; what's kept or dropped doubles with them. */
function doubleDice(formula) {
  return formula.replace(DICE, function (all, count, sides, modifiers) {
    return 2 * Number(count || 1) + "d" + sides + modifiers.replace(/([kd][hl])(\d*)/gi, function (m, kind, n) { return kind + 2 * Number(n || 1); });
  });
}

/** A d20 with its bonus and advantage: { dice, note }. The note says when the bonus couldn't be read. */
function d20(bonusText, modeText) {
  var mode = String(modeText || "").toLowerCase();
  var dice = mode === "advantage" ? "2d20kh1" : mode === "disadvantage" ? "2d20kl1" : "1d20";
  var notes = mode === "advantage" ? ["With advantage"] : mode === "disadvantage" ? ["With disadvantage"] : [];
  var bonus = cleanFormula(bonusText).replace(/^\++/, "");
  if (bonus && canRoll(bonus)) dice += /^\d+$/.test(bonus) ? "+" + bonus : /^-\d+$/.test(bonus) ? bonus : "+(" + bonus + ")";
  else if (bonus) notes.push("Rolled without the bonus \"" + String(bonusText).trim() + "\": it isn't a number or dice");
  return { dice: dice, note: notes.join(". ") };
}

/** Typed damage: { dice, rollable, note }. The note shows damage that can't be rolled. */
function damageOf(text) {
  var dice = cleanFormula(text);
  var rollable = canRoll(dice);
  return { dice: dice, rollable: rollable, note: dice && !rollable ? "Damage: " + String(text).trim() + " (can't be rolled)" : "" };
}
