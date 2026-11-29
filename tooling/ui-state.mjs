import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join, dirname } from "node:path";
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
export const stateFiles = (project) => [
  join(project.path, "src/ui.config.json"),
  join(project.path, "src/ui-catalog.ts"),
];
export function uiState(project, catalog) {
  const file = stateFiles(project)[0];
  if (existsSync(file)) return read(file);
  const dir = join(project.path, "src/data/system"),
    english = read(join(dir, "en.json"));
  return {
    themes: catalog.themes.filter((id) =>
      Object.hasOwn(english, "theme." + id),
    ),
    languages: readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.slice(0, -5)),
    disabledThemes: [],
    disabledLanguages: [],
  };
}
export function checkUiState(state, catalog) {
  for (const [key, known] of [
    ["themes", catalog.themes],
    ["languages", Object.keys(catalog.languages)],
  ])
    if (
      !Array.isArray(state[key]) ||
      new Set(state[key]).size !== state[key].length ||
      state[key].some((id) => !known.includes(id))
    )
      throw Error("Invalid registered UI " + key);
  for (const [key, registered] of [
    ["disabledThemes", "themes"],
    ["disabledLanguages", "languages"],
  ])
    if (
      !Array.isArray(state[key]) ||
      new Set(state[key]).size !== state[key].length ||
      state[key].some((id) => !state[registered].includes(id))
    )
      throw Error("Invalid " + key);
  if (
    !state.themes.includes("system") ||
    state.disabledThemes.includes("system")
  )
    throw Error("System theme must remain registered and enabled.");
  if (!state.languages.includes("en") || state.disabledLanguages.includes("en"))
    throw Error("English must remain registered and enabled as the fallback.");
}
export function renderUiState(state) {
  return (
    '// Generated from ui.config.json by UI tooling; do not edit.\nimport { createUiCatalog } from "@extensions/core";\nexport const uiCatalog = createUiCatalog(' +
    JSON.stringify(state) +
    " as const);\n"
  );
}
export function saveUiState(project, state) {
  const [config, generated] = stateFiles(project);
  mkdirSync(dirname(config), { recursive: true });
  writeFileSync(config, JSON.stringify(state, null, 2) + "\n");
  writeFileSync(generated, renderUiState(state));
}
