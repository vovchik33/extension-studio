import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import {
  ROOT,
  slug,
  json,
  writeJson,
  write,
  projects,
  dictionary,
  transaction,
  syncRegistry,
  validate,
} from "./lib.mjs";
export function language(
  code,
  { root = ROOT, label, file, prepare = false } = {},
) {
  if (!code || Intl.getCanonicalLocales(code)[0] !== code)
    throw Error("Use a canonical BCP 47 language code, e.g. fr or pt-BR.");
  const path = join(root, "packages/core/src/catalog.json"),
    catalog = json(path);
  if (Object.hasOwn(catalog.languages, code))
    throw Error("Language already exists: " + code);
  const all = projects(root);
  if (prepare || !file) {
    const draft = Object.fromEntries(
      all.map((p) => [
        p.slug,
        Object.fromEntries(
          Object.keys(json(join(p.path, "src/data/system/en.json"))).map(
            (k) => [k, ""],
          ),
        ),
      ]),
    );
    const out = join(root, ".artifacts", `language-${code}.json`);
    writeJson(out, draft);
    console.log(
      `Fill each app dictionary separately in ${out}, then add:language -- ${code} --label "Native name" --file ${out}`,
    );
    return out;
  }
  if (!label?.trim()) throw Error("A native language label is required.");
  const data = json(file);
  if (
    JSON.stringify(Object.keys(data).sort()) !==
    JSON.stringify(all.map((p) => p.slug).sort())
  )
    throw Error(
      "Translation bundle must contain every app and template, separately.",
    );
  for (const p of all)
    dictionary(
      json(join(p.path, "src/data/system/en.json")),
      data[p.slug],
      p.slug + "/" + code,
    );
  const files = [
    path,
    join(root, "packages/core/src/registry.ts"),
    ...all.map((p) => join(p.path, "src/data/system", code + ".json")),
  ];
  transaction(files, () => {
    for (const p of all)
      writeJson(join(p.path, "src/data/system", code + ".json"), data[p.slug]);
    catalog.languages[code] = label;
    writeJson(path, catalog);
    syncRegistry(root);
    validate(root);
  });
}
const required = [
  "background",
  "surface",
  "text",
  "muted",
  "border",
  "accent",
  "accent-text",
  "soft",
  "error",
];
export function theme(id, { root = ROOT, file, prepare = false } = {}) {
  slug(id);
  const path = join(root, "packages/core/src/catalog.json"),
    catalog = json(path),
    all = projects(root);
  if (catalog.themes.includes(id)) throw Error("Theme already exists: " + id);
  if (prepare || !file) {
    const out = join(root, ".artifacts", `theme-${id}.json`);
    writeJson(out, {
      scheme: "light",
      tokens: Object.fromEntries(required.map((k) => [k, ""])),
      labels: Object.fromEntries(
        all.map((p) => [
          p.slug,
          Object.fromEntries(
            Object.keys(catalog.languages).map((l) => [l, ""]),
          ),
        ]),
      ),
    });
    console.log("Fill theme tokens and per-app translated labels in " + out);
    return out;
  }
  const data = json(file);
  if (!["light", "dark"].includes(data.scheme))
    throw Error("Theme scheme must be light or dark.");
  if (
    JSON.stringify(Object.keys(data.tokens ?? {}).sort()) !==
    JSON.stringify([...required].sort())
  )
    throw Error("Theme must define every semantic token.");
  for (const value of Object.values(data.tokens))
    if (
      typeof value !== "string" ||
      !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)
    )
      throw Error("Use hex colors in theme tokens.");
  const files = [
    path,
    join(root, "packages/core/src/registry.ts"),
    join(root, "packages/ui/src/_tokens.scss"),
  ];
  for (const p of all)
    for (const lang of Object.keys(catalog.languages)) {
      if (!data.labels?.[p.slug]?.[lang]?.trim())
        throw Error(`Missing label ${p.slug}/${lang}`);
      files.push(join(p.path, "src/data/system", lang + ".json"));
    }
  transaction(files, () => {
    const css = files[2],
      palette = `\n  &[data-theme="${id}"] {\n    color-scheme: ${data.scheme};\n${Object.entries(
        data.tokens,
      )
        .map(([k, v]) => `    --${k}: ${v};`)
        .join("\n")}\n  }\n`;
    const text = readFileSync(css, "utf8");
    write(css, text.replace(/\n}\s*$/, palette + "}\n"));
    for (const p of all)
      for (const lang of Object.keys(catalog.languages)) {
        const file = join(p.path, "src/data/system", lang + ".json"),
          messages = json(file);
        messages["theme." + id] = data.labels[p.slug][lang];
        writeJson(file, messages);
      }
    catalog.themes.push(id);
    writeJson(path, catalog);
    syncRegistry(root);
    validate(root);
  });
}
