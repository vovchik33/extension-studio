import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createTranslator } from "../src/utils/i18n.ts";
import { validateSystem } from "../scripts/validate-data.mjs";
const dictionaries = Object.fromEntries(
  await Promise.all(
    ["en", "bg", "es", "uk"].map(async (lang) => [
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
    4,
  );
});
test("native language selects translated labels, errors and count interpolation", () => {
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
    createTranslator("fr", dictionaries)("toggle.translation"),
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
