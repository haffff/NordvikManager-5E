import React from "react";
import { useProperty } from "../../hooks/useProperty";

const COINS = [["pp", "Platinum"], ["gp", "Gold"], ["ep", "Electrum"], ["sp", "Silver"], ["cp", "Copper"]];

const Coin = ({ Api, coin, name }) => {
  const [value, setValue] = useProperty([Api, `coin_${coin}`, "0"]);
  const [draft, setDraft] = React.useState("0");
  React.useEffect(() => setDraft(String(value ?? "0")), [value]);

  return (
    <label className={`dnd5e_coin dnd5e_coin_${coin}`} title={name}>
      <input
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
        onBlur={() => {
          const next = String(parseInt(draft, 10) || 0);
          setDraft(next);
          if (next !== String(value ?? "0")) setValue(next);
        }}
      />
      <span>{coin.toUpperCase()}</span>
    </label>
  );
};

export const Coins5E = ({ Api }) => (
  <div className="dnd5e_coins">
    {COINS.map(([coin, name]) => <Coin key={coin} Api={Api} coin={coin} name={name} />)}
  </div>
);
