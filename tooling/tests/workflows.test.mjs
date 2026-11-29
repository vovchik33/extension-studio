import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  cpSync,
  rmSync,
  readFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ROOT,
  json,
  write,
  writeJson,
  projects,
  adapters,
  syncRegistry,
  validate,
  git,
} from "../lib.mjs";
import { language, theme } from "../catalog.mjs";
import { scaffold } from "../scaffold.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-catalog-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(ROOT, "packages/core"), join(root, "packages/core"), {
    recursive: true,
  });
  cpSync(join(ROOT, "packages/ui"), join(root, "packages/ui"), {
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
      de: "Deutsch",
      en: "English",
      uk: "Українська",
      bg: "Български",
      es: "Español",
      pl: "Polski",
      ro: "Română",
    },
  };
  writeJson(join(root, "packages/core/src/catalog.json"), catalog);
  for (const [slug, path] of [
    ["one", "apps/one"],
    ["two", "apps/two"],
    ["template", "templates/extension"],
  ]) {
    writeJson(join(root, path, "package.json"), {
      name: slug,
      version: "0.1.0",
    });
    writeJson(join(root, path, "manifest.json"), {
      name: slug,
      version: "0.1.0",
      icons: {},
    });
    const english = {
      ...Object.fromEntries(catalog.themes.map((id) => ["theme." + id, id])),
      ["message." + slug]: "Hello {name}",
    };
    for (const lang of Object.keys(catalog.languages))
      writeJson(join(root, path, "src/data/system", lang + ".json"), english);
  }
  adapters(root);
  syncRegistry(root);
  return root;
}
test("adding a language keeps dictionaries separate and rejects partial or malformed bundles", (t) => {
  const root = fixture(t),
    all = projects(root),
    catalogFile = join(root, "packages/core/src/catalog.json"),
    before = readFileSync(catalogFile, "utf8");
  const draft = language("fr", { root, prepare: true });
  const data = json(draft);
  delete data.two;
  writeJson(draft, data);
  assert.throws(
    () => language("fr", { root, label: "Français", file: draft }),
    /every app/,
  );
  assert.equal(readFileSync(catalogFile, "utf8"), before);
  for (const p of all)
    data[p.slug] = Object.fromEntries(
      Object.entries(json(join(p.path, "src/data/system/en.json"))).map(
        ([k, v]) => [k, "FR " + v],
      ),
    );
  data.one["message.one"] = "Wrong {person}";
  writeJson(draft, data);
  assert.throws(
    () => language("fr", { root, label: "Français", file: draft }),
    /placeholders/,
  );
  assert.ok(!existsSync(join(root, "apps/one/src/data/system/fr.json")));
  data.one["message.one"] = "Bonjour {name}";
  writeJson(draft, data);
  language("fr", { root, label: "Français", file: draft });
  assert.equal(
    json(join(root, "apps/one/src/data/system/fr.json"))["message.one"],
    "Bonjour {name}",
  );
  assert.ok(
    !("message.one" in json(join(root, "apps/two/src/data/system/fr.json"))),
  );
  validate(root);
  assert.throws(
    () => language("../escape", { root }),
    /canonical|locale|language/i,
  );
});
test("a theme reaches every app and template; incomplete labels cause no mutation", (t) => {
  const root = fixture(t),
    draft = theme("sepia", { root, prepare: true }),
    data = json(draft);
  data.tokens = Object.fromEntries(
    Object.keys(data.tokens).map((k) => [k, "#123456"]),
  );
  for (const labels of Object.values(data.labels))
    for (const lang of Object.keys(labels)) labels[lang] = "Sepia";
  delete data.labels.two.bg;
  writeJson(draft, data);
  const tokens = join(root, "packages/ui/src/_tokens.scss"),
    before = readFileSync(tokens, "utf8");
  assert.throws(() => theme("sepia", { root, file: draft }), /Missing label/);
  assert.equal(readFileSync(tokens, "utf8"), before);
  data.labels.two.bg = "Сепия";
  writeJson(draft, data);
  theme("sepia", { root, file: draft });
  for (const p of projects(root))
    assert.ok(json(join(p.path, "src/data/system/bg.json"))["theme.sepia"]);
  assert.match(readFileSync(tokens, "utf8"), /data-theme="sepia"/);
  validate(root);
});
test("catalog registration restores all files if another project fails validation", (t) => {
  const root = fixture(t),
    draft = language("fr", { root, prepare: true }),
    data = json(draft);
  for (const p of projects(root))
    data[p.slug] = json(join(p.path, "src/data/system/en.json"));
  writeJson(draft, data);
  const catalog = join(root, "packages/core/src/catalog.json"),
    before = readFileSync(catalog, "utf8");
  write(join(root, ".claude/commands/add-theme.md"), "drift");
  assert.throws(
    () => language("fr", { root, file: draft, label: "Français" }),
    /drift/,
  );
  assert.equal(readFileSync(catalog, "utf8"), before);
  for (const p of projects(root))
    assert.ok(!existsSync(join(p.path, "src/data/system/fr.json")));
});
test("scaffolding creates unique identity/icons and refuses unsafe or existing destinations", (t) => {
  const root = mkdtempSync(join(tmpdir(), "studio-scaffold-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "apps"));
  cpSync(join(ROOT, "templates/extension"), join(root, "templates/extension"), {
    recursive: true,
    filter: (p) => !p.includes("/dist") && !p.includes("/node_modules"),
  });
  cpSync(join(ROOT, "packages/core"), join(root, "packages/core"), {
    recursive: true,
  });
  const path = scaffold("reading-helper", {
    root,
    title: "Reading Helper",
    install: false,
  });
  assert.equal(json(join(path, "manifest.json")).name, "Reading Helper");
  assert.equal(json(join(path, "package.json")).version, "0.1.0");
  assert.equal(
    json(join(path, "src/data/system/bg.json"))["app.name"],
    "Reading Helper",
  );
  assert.equal(
    readFileSync(join(path, "public/icon128.png")).readUInt32BE(16),
    128,
  );
  const first = readFileSync(join(path, "public/icon16.png"));
  const other = scaffold("different-helper", { root, install: false });
  assert.notDeepEqual(first, readFileSync(join(other, "public/icon16.png")));
  assert.throws(
    () => scaffold("reading-helper", { root, install: false }),
    /already exists/,
  );
  assert.throws(() => scaffold("../escape", { root, install: false }), /slug/);
  assert.throws(
    () => scaffold("extension-starter", { root, install: false }),
    /already exists/,
  );
});
test("Claude adapters detect drift and can be regenerated", (t) => {
  const root = fixture(t);
  write(join(root, ".claude/commands/create-extension.md"), "drift");
  assert.throws(() => adapters(root, { check: true }), /drift/);
  adapters(root);
  adapters(root, { check: true });
});
