import { join } from "node:path";
import { readFileSync, rmSync } from "node:fs";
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
import { uiState, checkUiState, stateFiles, saveUiState } from "./ui-state.mjs";
const tokens = [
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
function selected(root, target) {
  if (!target)
    throw Error("Specify an extension first (or all for a bulk operation).");
  const all = projects(root);
  if (target === "all") return all;
  const found = all.find((p) => p.slug === target);
  if (!found) throw Error("Unknown ext: " + target);
  return [found];
}
function languageCode(code) {
  if (!code || Intl.getCanonicalLocales(code)[0] !== code)
    throw Error("Use a canonical BCP 47 language code, e.g. fr or pt-BR.");
}
const unique = (values) => [...new Set(values)];
export function reviewUi(kind, target, id, { root = ROOT } = {}) {
  const catalog = json(join(root, "packages/core/src/catalog.json"));
  return selected(root, target).map((project) => {
    const state = uiState(project, catalog),
      key = kind === "theme" ? "themes" : "languages",
      disabled =
        kind === "theme" ? state.disabledThemes : state.disabledLanguages;
    const ids = id ? [id] : state[key],
      issues = [];
    try {
      checkUiState(state, catalog);
    } catch (error) {
      issues.push(error.message);
    }
    const english = json(join(project.path, "src/data/system/en.json"));
    const palette = readFileSync(
      join(root, "packages/ui/src/_tokens.scss"),
      "utf8",
    );
    const items = ids.map((value) => {
      const item = {
        id: value,
        registered: state[key].includes(value),
        enabled: state[key].includes(value) && !disabled.includes(value),
        issues: [],
      };
      if (
        kind === "theme" &&
        item.registered &&
        value !== "system" &&
        !palette.includes(`[data-theme="${value}"]`)
      )
        item.issues.push("Shared palette definition is missing.");
      if (!item.registered)
        item.issues.push("Not registered for this extension.");
      if (kind === "lang" && item.registered)
        try {
          dictionary(
            english,
            json(join(project.path, "src/data/system", value + ".json")),
            project.slug + "/" + value,
          );
        } catch (error) {
          item.issues.push(error.message);
        }
      if (kind === "theme" && item.registered)
        for (const language of state.languages) {
          const messages = json(
            join(project.path, "src/data/system", language + ".json"),
          );
          if (!messages["theme." + value]?.trim())
            item.issues.push("Missing theme label in " + language);
        }
      return item;
    });
    return { extension: project.slug, kind, items, issues };
  });
}
export function manageUi(
  kind,
  action,
  target,
  id,
  { root = ROOT, file, label, prepare = false } = {},
) {
  if (
    !["theme", "lang"].includes(kind) ||
    !["add", "remove", "enable", "disable", "review"].includes(action)
  )
    throw Error(
      "UI commands require theme/lang and add/remove/enable/disable/review.",
    );
  if (action === "review") return reviewUi(kind, target, id, { root });
  if (kind === "theme") slug(id);
  else languageCode(id);
  const catalogFile = join(root, "packages/core/src/catalog.json"),
    catalog = json(catalogFile),
    all = selected(root, target),
    key = kind === "theme" ? "themes" : "languages",
    disabledKey = kind === "theme" ? "disabledThemes" : "disabledLanguages";
  const states = new Map(all.map((p) => [p.slug, uiState(p, catalog)]));
  for (const state of states.values()) checkUiState(state, catalog);
  if (
    ["remove", "disable"].includes(action) &&
    ((kind === "theme" && id === "system") || (kind === "lang" && id === "en"))
  )
    throw Error(
      "System theme and English are required fallbacks and cannot be removed or disabled.",
    );
  for (const project of all) {
    const registered = states.get(project.slug)[key].includes(id);
    if (action === "add" && registered)
      throw Error(
        `${project.slug}: ${kind} already exists; use enable if disabled.`,
      );
    if (action !== "add" && !registered)
      throw Error(`${project.slug}: ${kind} is not registered.`);
  }
  const globalExists =
    kind === "theme"
      ? catalog.themes.includes(id)
      : Object.hasOwn(catalog.languages, id);
  if (action === "add" && (prepare || !file)) {
    const draft =
      kind === "lang"
        ? Object.fromEntries(
            all.map((p) => [
              p.slug,
              Object.fromEntries(
                Object.keys(json(join(p.path, "src/data/system/en.json"))).map(
                  (k) => [k, ""],
                ),
              ),
            ]),
          )
        : {
            ...(globalExists
              ? {}
              : {
                  scheme: "light",
                  tokens: Object.fromEntries(tokens.map((k) => [k, ""])),
                }),
            labels: Object.fromEntries(
              all.map((p) => [
                p.slug,
                Object.fromEntries(
                  states
                    .get(p.slug)
                    .languages.map((language) => [language, ""]),
                ),
              ]),
            ),
          };
    const out = join(root, ".artifacts", `${kind}-${target}-${id}.json`);
    writeJson(out, draft);
    console.log(
      `Fill the ${kind} draft in ${out}, then npm run ui:${kind}:add -- ${target} ${id}${kind === "lang" ? ' --label "Native name"' : ""} --file ${out}`,
    );
    return out;
  }
  let data;
  if (action === "add") {
    data = json(file);
    if (kind === "lang") {
      if (!globalExists && !label?.trim())
        throw Error("A native language label is required.");
      if (
        JSON.stringify(Object.keys(data).sort()) !==
        JSON.stringify(all.map((p) => p.slug).sort())
      )
        throw Error(
          "Translation bundle must contain every selected app and template, separately.",
        );
      for (const project of all)
        dictionary(
          json(join(project.path, "src/data/system/en.json")),
          data[project.slug],
          project.slug + "/" + id,
        );
    } else {
      if (!globalExists) {
        if (!["light", "dark"].includes(data.scheme))
          throw Error("Theme scheme must be light or dark.");
        if (
          JSON.stringify(Object.keys(data.tokens ?? {}).sort()) !==
          JSON.stringify([...tokens].sort())
        )
          throw Error("Theme must define every semantic token.");
        for (const value of Object.values(data.tokens))
          if (
            typeof value !== "string" ||
            !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)
          )
            throw Error("Use hex colors in theme tokens.");
      }
      for (const project of all)
        for (const language of states.get(project.slug).languages)
          if (!data.labels?.[project.slug]?.[language]?.trim())
            throw Error(`Missing label ${project.slug}/${language}`);
    }
  }
  const paletteFile = join(root, "packages/ui/src/_tokens.scss"),
    files = [
      catalogFile,
      join(root, "packages/core/src/registry.ts"),
      ...(kind === "theme" ? [paletteFile] : []),
    ];
  for (const project of all) {
    files.push(...stateFiles(project));
    if (kind === "lang" && ["add", "remove"].includes(action))
      files.push(join(project.path, "src/data/system", id + ".json"));
    if (kind === "theme" && ["add", "remove"].includes(action))
      for (const language of states.get(project.slug).languages)
        files.push(join(project.path, "src/data/system", language + ".json"));
  }
  transaction(unique(files), () => {
    if (action === "add" && !globalExists) {
      if (kind === "lang") catalog.languages[id] = label;
      else {
        catalog.themes.push(id);
        const text = readFileSync(paletteFile, "utf8"),
          palette = `\n  &[data-theme="${id}"] {\n    color-scheme: ${data.scheme};\n${Object.entries(
            data.tokens,
          )
            .map(([k, v]) => `    --${k}: ${v};`)
            .join("\n")}\n  }\n`;
        write(paletteFile, text.replace(/\n}\s*$/, palette + "}\n"));
      }
      writeJson(catalogFile, catalog);
      syncRegistry(root);
    }
    for (const project of all) {
      const state = states.get(project.slug);
      if (action === "add") state[key].push(id);
      if (action === "remove") {
        state[key] = state[key].filter((value) => value !== id);
        state[disabledKey] = state[disabledKey].filter((value) => value !== id);
      }
      if (action === "disable")
        state[disabledKey] = unique([...state[disabledKey], id]);
      if (action === "enable")
        state[disabledKey] = state[disabledKey].filter((value) => value !== id);
      if (kind === "lang" && action === "add")
        writeJson(
          join(project.path, "src/data/system", id + ".json"),
          data[project.slug],
        );
      if (kind === "lang" && action === "remove")
        rmSync(join(project.path, "src/data/system", id + ".json"));
      if (kind === "theme" && ["add", "remove"].includes(action))
        for (const language of state.languages) {
          const file = join(
              project.path,
              "src/data/system",
              language + ".json",
            ),
            messages = json(file);
          if (action === "add")
            messages["theme." + id] = data.labels[project.slug][language];
          else delete messages["theme." + id];
          writeJson(file, messages);
        }
      saveUiState(project, state);
    }
    validate(root);
  });
  return reviewUi(kind, target, id, { root });
}
