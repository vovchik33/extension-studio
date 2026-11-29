import {
  uiState,
  checkUiState,
  stateFiles,
  renderUiState,
} from "./ui-state.mjs";
import { commands } from "./commands.mjs";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
  rmSync,
} from "node:fs";
import { resolve, join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const json = (p) => JSON.parse(readFileSync(p, "utf8"));
export function write(p, text) {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
}
export const writeJson = (p, data) =>
  write(p, JSON.stringify(data, null, 2) + "\n");
export function run(
  command,
  args = [],
  cwd = ROOT,
  { capture = false, env = {} } = {},
) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: capture ? "pipe" : "inherit",
    env: { ...process.env, ...env },
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error(
      `${command} ${args.join(" ")} failed (${result.status})${capture ? ": " + result.stderr : ""}`,
    );
  return (result.stdout ?? "").trim();
}
export const git = (root, args) => run("git", args, root, { capture: true });
export function slug(value) {
  if (
    typeof value !== "string" ||
    value.length > 60 ||
    !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value)
  )
    throw Error("Use a lowercase hyphenated slug (maximum 60 characters).");
  return value;
}
export function apps(root = ROOT) {
  return readdirSync(join(root, "apps"), { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        existsSync(join(root, "apps", d.name, "package.json")),
    )
    .map((d) => ({ slug: d.name, path: join(root, "apps", d.name) }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
export function app(root, name) {
  slug(name);
  const result = apps(root).find((a) => a.slug === name);
  if (!result) throw Error(`Unknown ext: ${name}`);
  return result;
}
export function projects(root = ROOT) {
  const result = apps(root);
  const template = join(root, "templates/extension");
  if (existsSync(template)) result.push({ slug: "template", path: template });
  return result;
}
export function registry(catalog) {
  return (
    "// Generated from catalog.json by npm run validate; edit the catalog through tooling.\nexport const themes = " +
    JSON.stringify(catalog.themes) +
    " as const;\nexport const languageLabels = " +
    JSON.stringify(catalog.languages) +
    " as const;\n"
  );
}
export function syncRegistry(root = ROOT) {
  write(
    join(root, "packages/core/src/registry.ts"),
    registry(json(join(root, "packages/core/src/catalog.json"))),
  );
}
export function transaction(files, operation) {
  const snapshot = files.map((p) => [
    p,
    existsSync(p) ? readFileSync(p) : null,
  ]);
  try {
    return operation();
  } catch (error) {
    for (const [p, data] of snapshot) {
      if (data === null) rmSync(p, { force: true });
      else write(p, data);
    }
    throw error;
  }
}
export function parameters(value) {
  return [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}
export function dictionary(english, messages, label) {
  if (!messages || typeof messages !== "object" || Array.isArray(messages))
    throw Error(`${label}: dictionary required`);
  if (
    JSON.stringify(Object.keys(english).sort()) !==
    JSON.stringify(Object.keys(messages).sort())
  )
    throw Error(`${label}: translation keys differ`);
  for (const [key, value] of Object.entries(messages)) {
    if (
      typeof value !== "string" ||
      !value.trim() ||
      /\b(?:TODO|TRANSLATE_ME)\b/.test(value)
    )
      throw Error(`${label}: untranslated ${key}`);
    if (
      JSON.stringify(parameters(value)) !==
      JSON.stringify(parameters(english[key]))
    )
      throw Error(`${label}: placeholders differ for ${key}`);
  }
}
export function adapters(root = ROOT, { check = false } = {}) {
  for (const { skill, command, instruction } of commands) {
    const content = `Follow the canonical workflow in .agents/skills/${skill}/SKILL.md from the repository root. Read that file before acting.${instruction ? " " + instruction : ""} Arguments: $ARGUMENTS\n`;
    const directories = [".claude/commands", ".cursor/commands"];
    for (const directory of directories) {
      const path = join(root, directory, command + ".md");
      if (check) {
        if (!existsSync(path) || readFileSync(path, "utf8") !== content)
          throw Error("Agent adapter drift: " + command);
      } else write(path, content);
    }
  }
}
export function validate(root = ROOT) {
  if (
    existsSync(join(root, ".agents/skills")) &&
    existsSync(join(root, "package.json"))
  ) {
    const scripts = json(join(root, "package.json")).scripts ?? {};
    for (const item of commands) {
      const expected = `node${item.loadEnv ? " --env-file-if-exists=.env" : ""} tooling/cli.mjs ${item.cli}`;
      if (scripts[item.command] !== expected)
        throw Error("Command script drift: " + item.command);
      if (!existsSync(join(root, ".agents/skills", item.skill, "SKILL.md")))
        throw Error("Missing canonical skill: " + item.skill);
    }
  }

  const catalog = json(join(root, "packages/core/src/catalog.json"));
  if (
    readFileSync(join(root, "packages/core/src/registry.ts"), "utf8") !==
    registry(catalog)
  )
    throw Error(
      "Generated registry is stale; run node tooling/cli.mjs registry.",
    );
  if (new Set(catalog.themes).size !== catalog.themes.length)
    throw Error("Duplicate theme");
  const tokens = readFileSync(
    join(root, "packages/ui/src/_tokens.scss"),
    "utf8",
  );
  for (const theme of catalog.themes) {
    slug(theme);
    if (theme !== "system" && !tokens.includes(`[data-theme="${theme}"]`))
      throw Error("Missing theme palette: " + theme);
  }
  for (const p of projects(root)) {
    const pkg = json(join(p.path, "package.json")),
      manifest = json(join(p.path, "manifest.json"));
    if (pkg.version !== manifest.version)
      throw Error(p.slug + ": package/manifest versions differ");
    const path = join(p.path, "src/data/system"),
      english = json(join(path, "en.json"));
    const state = uiState(p, catalog);
    checkUiState(state, catalog);
    const [stateFile, generated] = stateFiles(p);
    if (
      existsSync(stateFile) &&
      (!existsSync(generated) ||
        readFileSync(generated, "utf8") !== renderUiState(state))
    )
      throw Error(p.slug + ": generated UI catalog is stale");
    for (const lang of state.languages)
      dictionary(
        english,
        json(join(path, lang + ".json")),
        p.slug + "/" + lang,
      );
    const localeFiles = readdirSync(path)
      .filter((n) => n.endsWith(".json"))
      .map((n) => n.slice(0, -5));
    if (
      JSON.stringify(localeFiles.sort()) !==
      JSON.stringify([...state.languages].sort())
    )
      throw Error(p.slug + ": locale catalog mismatch");
    for (const theme of state.themes)
      if (!english["theme." + theme])
        throw Error(p.slug + ": missing theme label " + theme);
    for (const icon of Object.values(manifest.icons ?? {}))
      if (!existsSync(join(p.path, "public", icon)))
        throw Error(p.slug + ": missing icon " + icon);
  }
  adapters(root, { check: true });
  console.log(
    `Validated ${projects(root).length} projects, ${catalog.themes.length} themes, ${Object.keys(catalog.languages).length} UI languages.`,
  );
}
export function verifyDist(path) {
  const dir = join(path, "dist"),
    manifest = json(join(dir, "manifest.json"));
  const expected = json(join(path, "manifest.json"));
  if (
    manifest.version !== expected.version ||
    manifest.name !== expected.name ||
    JSON.stringify(manifest.permissions) !==
      JSON.stringify(expected.permissions)
  )
    throw Error("Built identity/permissions differ");
  const paths = [
    ...Object.values(manifest.icons ?? {}),
    ...Object.values(manifest.action?.default_icon ?? {}),
    manifest.action?.default_popup,
    manifest.options_page,
    manifest.background?.service_worker,
    manifest.side_panel?.default_path,
    ...(manifest.content_scripts ?? []).flatMap((s) => [
      ...(s.js ?? []),
      ...(s.css ?? []),
    ]),
  ].filter(Boolean);
  for (const file of paths) {
    if (
      resolve(dir, file).startsWith(resolve(dir) + "/") &&
      existsSync(join(dir, file))
    )
      continue;
    throw Error("Missing/unsafe manifest asset: " + file);
  }
  return manifest;
}
export function check(root = ROOT, target, { mode = "check" } = {}) {
  if (mode === "check") validate(root);
  const selected = target ? [app(root, target)] : projects(root);
  if (mode === "test" || mode === "check") {
    const tests = join(root, "tooling/tests");
    if (existsSync(tests)) {
      const files = readdirSync(tests)
        .filter((f) => f.endsWith(".test.mjs"))
        .map((f) => join(tests, f));
      if (files.length) run(process.execPath, ["--test", ...files], root);
    }
  }
  for (const p of selected) {
    const scripts = json(join(p.path, "package.json")).scripts;
    for (const script of mode === "check"
      ? ["lint", "test", "build"]
      : [mode]) {
      if (!scripts[script])
        throw Error(p.slug + ": missing " + script + " command");
      run("npm", ["run", script], p.path);
      if (script === "build") verifyDist(p.path);
    }
  }
}
