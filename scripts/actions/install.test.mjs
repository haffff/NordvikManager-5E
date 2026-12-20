// The install action also runs at every update: it may only add settings the game doesn't have.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const action = JSON.parse(fs.readFileSync(new URL("../../addon_files/Actions/install.json", import.meta.url), "utf8"));
const script = action.content.find((s) => s.Type === "RunScript").Data.Script;

/** Runs it on a game with these properties; returns them afterwards and the names written. */
const install = (properties = {}) => {
  const after = { ...properties }, written = [];
  const game = {
    getProperty: (id, name, fallback) => after[name] ?? fallback,
    setProperty: (id, name, value) => { after[name] = String(value); written.push(name); },
  };
  new Function("vars", "game", script)(Object.freeze({ gameId: "g" }), game);
  return { after, written, config: JSON.parse(after.dnd5e_config) };
};

const repo = (name, file) => `https://github.com/haffff/${name}/blob/main/data/${file}`;

test("nothing else in the install action sets a property", () => {
  assert.deepEqual(action.content.filter((s) => s.Type === "SetProperty"), []);
});

test("a new game gets every setting, with sources that exist in this repository", () => {
  const { after, config } = install();
  assert.deepEqual(Object.keys(after).sort(), ["dnd5e_config", "dnd5e_image_content_provider", "dnd5e_language_source_url",
    "dnd5e_proficiency_source_url", "dnd5e_token_auto_death", "dnd5e_token_hp_visible"]);
  assert.deepEqual([config.attributes.length, config.skills.length], [6, 18]);
  const urls = [after.dnd5e_language_source_url, ...["spell", "item", "bestiary", "feat"].map((k) => config[k + "Sources"][0].url)];
  for (const url of urls) {
    assert.match(url, /haffff\/NordvikManager-5E\//);
    assert.ok(fs.existsSync(new URL("../../" + url.slice(url.indexOf("data/")), import.meta.url)), url);
  }
});

test("an update changes nothing the GM set", () => {
  const { after } = install();
  assert.deepEqual(install(after).written, []);

  const config = JSON.parse(after.dnd5e_config);
  config.skills = [{ name: "Sailing", modifier: "wisdom" }];
  config.spellSources.push({ name: "Mine", url: "https://example.com/my%20spells.json" }, { name: "New Source", url: "" }, { name: "New Source 2", url: "" });
  config.featSources = [];
  const own = { ...after, dnd5e_config: JSON.stringify(config), dnd5e_token_hp_visible: "false", dnd5e_language_source_url: "", dnd5e_automatic_numbers: "false" };
  const updated = install(own);
  assert.deepEqual([updated.written, updated.after], [[], own]);
});

test("an update repairs this addon's own old addresses and keeps the GM's sources", () => {
  const mine = { name: "Mine", url: "https://example.com/spells.json" };
  const from002 = install({
    dnd5e_language_source_url: "https://raw.githubusercontent.com/haffff/NordvikManager-DND/refs/heads/main/data/languages.json",
    dnd5e_config: JSON.stringify({ attributes: [], skills: [], itemSources: [], bestiarySources: [],
      spellSources: [{ name: "SRD", url: repo("NordvikManager-DND", "spells_srd.json") }, mine] }),
  });
  const fresh = install();
  assert.equal(from002.after.dnd5e_language_source_url, fresh.after.dnd5e_language_source_url);
  assert.deepEqual(from002.config.spellSources, [...fresh.config.spellSources, mine]);
  assert.deepEqual([from002.config.bestiarySources, from002.config.featSources], [fresh.config.bestiarySources, fresh.config.featSources]);
  assert.deepEqual(from002.config.itemSources, []);

  const renamed = install({ dnd5e_config: JSON.stringify({ ...fresh.config, spellSources: [{ name: "Old SRD", url: repo("NordvikManager-DND", "srd-5.1/spells.json") }] }) });
  assert.deepEqual(renamed.config.spellSources, [{ name: "Old SRD", url: repo("NordvikManager-5E", "srd-5.1/spells.json") }]);
});

test("a config that can't be read is replaced", () => {
  assert.deepEqual(install({ dnd5e_config: "oops" }).config, install().config);
});
