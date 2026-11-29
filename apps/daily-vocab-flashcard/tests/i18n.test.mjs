import { languageLabels } from "@extensions/core";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { defaultPreferences, normalizeUiLanguage } from "../src/config.ts";
import { createTranslator } from "../src/utils/i18n.ts";
import { validateSystem } from "../scripts/validate-data.mjs";
const dictionaries = Object.fromEntries(
  await Promise.all(
    Object.keys(languageLabels).map(async (lang) => [
      lang,
      JSON.parse(
        await readFile(
          new URL(`../src/data/system/${lang}.json`, import.meta.url),
          "utf8",
        ),
      ),
    ]),
  ),
);
test("all bundled UI dictionaries have matching nonempty keys and placeholders", async () => {
  assert.equal(
    await validateSystem(new URL("../src/data/system", import.meta.url)),
    Object.keys(languageLabels).length,
  );
});
test("UI language selects translated labels, errors and count interpolation", () => {
  assert.equal(createTranslator("ro", dictionaries)("popup.practiced", { count: 5 }), "5 exersate");
  assert.equal(createTranslator("de", dictionaries)("popup.practiced", { count: 5 }), "5 geübt");
  assert.equal(createTranslator("pl", dictionaries)("popup.practiced", { count: 5 }), "Przećwiczone: 5");
  const t = createTranslator("bg", dictionaries);
  assert.equal(t("options.native"), "Моят роден език");
  assert.equal(t("toggle.translation"), "Превод");
  assert.equal(t("popup.practiced", { count: 5 }), "5 упражнени");
  assert.equal(
    t("Could not load progress."),
    dictionaries.bg["error.loadProgress"],
  );
  assert.equal(
    createTranslator("uk", dictionaries)("action.save"),
    "Зберегти налаштування",
  );
});
test("missing language and key fallback remains readable", () => {
  assert.equal(
    createTranslator("~invalid", dictionaries)("toggle.translation"),
    "Translation",
  );
  assert.equal(
    createTranslator("bg", { en: dictionaries.en, bg: {} })(
      "toggle.translation",
    ),
    "Translation",
  );
  assert.equal(
    createTranslator("bg", dictionaries)("topics.new", {}, "New topic"),
    "New topic",
  );
});

test("missing or invalid UI language defaults to English independently of learning languages", () => {
  for (const value of [undefined, null, "~invalid", "__proto__", 7]) assert.equal(normalizeUiLanguage(value), "en");
  for (const value of Object.keys(languageLabels)) assert.equal(normalizeUiLanguage(value), value);
  assert.equal(defaultPreferences.uiLanguage, "en");
  assert.equal(defaultPreferences.nativeLanguage, "bg");
  assert.equal(defaultPreferences.targetLanguage, "en");
});
