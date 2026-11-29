import uiConfig from "../src/ui.config.json" with {type:"json"};
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { source } from "./helpers.mjs";
const { dictionaries, translate } = await source("data/system/index.ts");
test("every language has matching keys and interpolation parameters", () => {
  for (const [language, messages] of Object.entries(dictionaries)) {
    assert.deepEqual(
      Object.keys(messages).sort(),
      Object.keys(dictionaries.en).sort(),
      language,
    );
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(value.length, key);
      assert.deepEqual(
        [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort(),
        [...dictionaries.en[key].matchAll(/\{(\w+)\}/g)]
          .map((m) => m[1])
          .sort(),
        language + ": " + key,
      );
    }
  }
  if(dictionaries.ro) assert.equal(translate("ro")("layout.apply", { id: "custom-1" }), "Aplică custom-1");
  if(dictionaries.de) assert.equal(translate("de")("layout.apply", { id: "custom-1" }), "custom-1 anwenden");
  if(dictionaries.pl) assert.equal(translate("pl")("layout.apply", { id: "custom-1" }), "Zastosuj custom-1");
  assert.equal(translate("unknown")("options.heading"), "Settings");
  if(dictionaries.uk) assert.match(translate("uk")("layout.apply", { id: "custom-1" }), /custom-1/);
});
test("all static UI phrases, theme labels and known errors are translated", async () => {
  for (const path of [
    "popup/Popup.tsx",
    "options/Options.tsx",
    "hooks/useUi.ts",
  ]) {
    const text = await readFile(
      new URL("../src/" + path, import.meta.url),
      "utf8",
    );
    for (const [, key] of text.matchAll(/\b(?:t|setStatus)\("([^"]+)"/g))
      assert.ok(key in dictionaries.en, path + ": " + key);
  }
  const { themes, languageLabels, normalizeUiPreferences } = await source("config.ts");
  assert.deepEqual([...uiConfig.languages].sort(), Object.keys(dictionaries).sort());
  assert.equal(normalizeUiPreferences({ language: "ro" }).language, Object.hasOwn(languageLabels,"ro")?"ro":"en");
  assert.equal(normalizeUiPreferences({ language: "de" }).language, Object.hasOwn(languageLabels,"de")?"de":"en");
  assert.equal(normalizeUiPreferences({ language: "pl" }).language, Object.hasOwn(languageLabels,"pl")?"pl":"en");
  for (const theme of themes) assert.ok("theme." + theme in dictionaries.en);
  assert.deepEqual(normalizeUiPreferences({ theme: "bad", language: "bad" }), {
    theme: "system",
    language: "en",
  });
  const errors = await readFile(
    new URL("../src/utils/errors.ts", import.meta.url),
    "utf8",
  );
  for (const [, code] of errors
    .split("export interface")[0]
    .matchAll(/"([^"]+)"/g))
    assert.ok("error." + code in dictionaries.en, code);
});
