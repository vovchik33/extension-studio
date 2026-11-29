import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeUiPreferences,
  normalizeLanguage,
  createTranslator,
  themes,
  languageLabels,
} from "@extensions/core";
test("normalization handles invalid and prototype values without changing valid preferences", () => {
  for (const value of [
    null,
    undefined,
    [],
    7,
    { theme: "bad", language: "__proto__" },
  ])
    assert.deepEqual(normalizeUiPreferences(value), {
      theme: "system",
      language: "en",
    });
  for (const theme of themes)
    for (const language of Object.keys(languageLabels))
      assert.deepEqual(normalizeUiPreferences({ theme, language }), {
        theme,
        language,
      });
  assert.equal(normalizeLanguage("constructor"), "en");
});
test("translation preserves per-app wording, placeholders, fallback and optional legacy messages", () => {
  const data = {
    en: { greeting: "Hello {name}", legacy: "Could not save." },
    bg: { greeting: "Здравей, {name}" },
  };
  assert.equal(
    createTranslator("bg", data)("greeting", { name: "Mira" }),
    "Здравей, Mira",
  );
  assert.equal(createTranslator("bg", data)("greeting"), "Здравей, {name}");
  assert.equal(
    createTranslator("missing", data)("greeting", { name: "Mira" }),
    "Hello Mira",
  );
  assert.equal(
    createTranslator("__proto__", data)("legacy"),
    "Could not save.",
  );
  assert.equal(
    createTranslator("bg", data)("missing", {}, "Readable"),
    "Readable",
  );
  assert.equal(
    createTranslator("bg", data, true)("Could not save."),
    "Could not save.",
  );
  assert.equal(
    createTranslator(
      "bg",
      { en: { legacy: "Could not save." }, bg: { legacy: "Неуспешно." } },
      true,
    )("Could not save."),
    "Неуспешно.",
  );
});
