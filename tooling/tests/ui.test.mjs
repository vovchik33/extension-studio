import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, rmSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createUiCatalog, normalizeUiPreferences } from "@extensions/core";
import {
  ROOT,
  json,
  writeJson,
  write,
  adapters,
  syncRegistry,
  projects,
  validate,
} from "../lib.mjs";
import { saveUiState, uiState } from "../ui-state.mjs";
import { manageUi } from "../ui.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-ui-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const name of ["core", "ui"])
    cpSync(join(ROOT, "packages", name), join(root, "packages", name), {
      recursive: true,
    });
  const catalog = {
    themes: [
      "system",
      "light",
      "dark",
      "dark-grass",
      "sage",
      "ocean",
      "lavender",
    ],
    languages: {
      en: "English",
      bg: "Български",
      de: "Deutsch",
      es: "Español",
      uk: "Українська",
      ro: "Română",
      pl: "Polski",
    },
  };
  writeJson(join(root, "packages/core/src/catalog.json"), catalog);
  syncRegistry(root);
  for (const [name, path] of [
    ["one", "apps/one"],
    ["two", "apps/two"],
    ["template", "templates/extension"],
  ]) {
    const project = { slug: name, path: join(root, path) };
    writeJson(join(project.path, "package.json"), { name, version: "0.1.0" });
    writeJson(join(project.path, "manifest.json"), {
      name,
      version: "0.1.0",
      icons: {},
    });
    const english = {
      ...Object.fromEntries(catalog.themes.map((id) => ["theme." + id, id])),
      ["feature." + name]: "Hello {name}",
    };
    for (const language of Object.keys(catalog.languages))
      writeJson(
        join(project.path, "src/data/system", language + ".json"),
        english,
      );
    saveUiState(project, {
      themes: catalog.themes,
      languages: Object.keys(catalog.languages),
      disabledThemes: [],
      disabledLanguages: [],
    });
  }
  adapters(root);
  return {
    root,
    catalog,
    one: { slug: "one", path: join(root, "apps/one") },
    two: { slug: "two", path: join(root, "apps/two") },
  };
}
test("theme lifecycle changes only the selected app and keeps shared palettes", (t) => {
  const { root, catalog, one, two } = fixture(t),
    palette = readFileSync(join(root, "packages/ui/src/_tokens.scss"), "utf8");
  manageUi("theme", "disable", "one", "ocean", { root });
  assert.ok(!createUiCatalog(uiState(one, catalog)).themes.includes("ocean"));
  assert.ok(createUiCatalog(uiState(two, catalog)).themes.includes("ocean"));
  assert.equal(
    normalizeUiPreferences(
      { theme: "ocean", language: "bg" },
      createUiCatalog(uiState(one, catalog)),
    ).theme,
    "system",
  );
  manageUi("theme", "enable", "one", "ocean", { root });
  assert.ok(createUiCatalog(uiState(one, catalog)).themes.includes("ocean"));
  manageUi("theme", "remove", "one", "lavender", { root });
  assert.ok(!json(join(one.path, "src/data/system/en.json"))["theme.lavender"]);
  assert.ok(json(join(two.path, "src/data/system/en.json"))["theme.lavender"]);
  assert.equal(
    readFileSync(join(root, "packages/ui/src/_tokens.scss"), "utf8"),
    palette,
  );
  const draft = manageUi("theme", "add", "one", "lavender", {
      root,
      prepare: true,
    }),
    data = json(draft);
  assert.ok(!data.tokens);
  for (const language of Object.keys(data.labels.one))
    data.labels.one[language] = "Lavender";
  writeJson(draft, data);
  manageUi("theme", "add", "one", "lavender", { root, file: draft });
  assert.ok(uiState(one, catalog).themes.includes("lavender"));
});
test("language disable preserves files while removal and re-add are scoped", (t) => {
  const { root, catalog, one, two } = fixture(t),
    file = join(one.path, "src/data/system/bg.json"),
    before = readFileSync(file, "utf8");
  manageUi("lang", "disable", "one", "bg", { root });
  assert.equal(readFileSync(file, "utf8"), before);
  assert.ok(
    !Object.hasOwn(createUiCatalog(uiState(one, catalog)).languageLabels, "bg"),
  );
  assert.ok(
    Object.hasOwn(createUiCatalog(uiState(two, catalog)).languageLabels, "bg"),
  );
  manageUi("lang", "enable", "one", "bg", { root });
  assert.ok(
    Object.hasOwn(createUiCatalog(uiState(one, catalog)).languageLabels, "bg"),
  );
  manageUi("lang", "remove", "one", "bg", { root });
  assert.ok(!existsSync(file));
  assert.ok(existsSync(join(two.path, "src/data/system/bg.json")));
  const draft = manageUi("lang", "add", "one", "bg", { root, prepare: true });
  assert.deepEqual(Object.keys(json(draft)), ["one"]);
  writeJson(draft, { one: json(join(one.path, "src/data/system/en.json")) });
  manageUi("lang", "add", "one", "bg", { root, file: draft });
  assert.ok(existsSync(file));
  validate(root);
});
test("adding a new language registers and translates only the requested extension", (t) => {
  const { root, one, two } = fixture(t),
    draft = manageUi("lang", "add", "one", "fr", { root, prepare: true });
  writeJson(draft, { one: json(join(one.path, "src/data/system/en.json")) });
  manageUi("lang", "add", "one", "fr", {
    root,
    file: draft,
    label: "Français",
  });
  const catalog = json(join(root, "packages/core/src/catalog.json"));
  assert.equal(catalog.languages.fr, "Français");
  assert.ok(uiState(one, catalog).languages.includes("fr"));
  assert.ok(!uiState(two, catalog).languages.includes("fr"));
  assert.ok(!existsSync(join(two.path, "src/data/system/fr.json")));
});
test("review is read-only, detects dictionary issues, and shows disabled entries", (t) => {
  const { root, one } = fixture(t);
  manageUi("lang", "disable", "one", "de", { root });
  const file = join(one.path, "src/data/system/de.json"),
    dictionary = json(file);
  dictionary["feature.one"] = "Wrong {person}";
  writeJson(file, dictionary);
  const before = readFileSync(file, "utf8"),
    report = manageUi("lang", "review", "one", undefined, { root });
  assert.equal(report[0].items.find((item) => item.id === "de").enabled, false);
  assert.match(
    report[0].items.find((item) => item.id === "de").issues.join(" "),
    /placeholders/,
  );
  assert.equal(readFileSync(file, "utf8"), before);
});
test("fallbacks are protected and bulk actions require an explicit all target", (t) => {
  const { root, catalog } = fixture(t);
  for (const action of ["remove", "disable"]) {
    assert.throws(
      () => manageUi("theme", action, "one", "system", { root }),
      /fallback/,
    );
    assert.throws(
      () => manageUi("lang", action, "one", "en", { root }),
      /fallback/,
    );
  }
  assert.throws(
    () => manageUi("theme", "disable", undefined, "ocean", { root }),
    /extension first/,
  );
  manageUi("theme", "disable", "all", "ocean", { root });
  for (const project of projects(root))
    assert.ok(uiState(project, catalog).disabledThemes.includes("ocean"));
});
