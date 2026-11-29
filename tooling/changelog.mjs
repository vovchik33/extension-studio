import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, app, json, git } from "./lib.mjs";

export function currentChangelog(name, { root = ROOT, all = false } = {}) {
  const project = app(root, name),
    version = json(join(project.path, "package.json")).version;
  const file = join(project.path, "CHANGELOG.md");
  const history = existsSync(file) ? readFileSync(file, "utf8") : "";
  const headings = [...history.matchAll(/^##\s+.*$/gm)];
  const heading = headings.findIndex((match) =>
    match[0].startsWith(`## [${version}]`),
  );
  const entry =
    heading < 0
      ? `No recorded changelog entry for v${version}.`
      : history
          .slice(
            headings[heading].index,
            headings[heading + 1]?.index ?? history.length,
          )
          .trim();
  let pending = [];
  try {
    const tag = `${name}/v${version}`,
      migration = `migration/${name}`;
    const baseline = git(root, ["tag", "--list", tag])
      ? tag
      : git(root, ["tag", "--list", migration])
        ? migration
        : null;
    if (baseline)
      pending = git(root, [
        "log",
        "--format=%s",
        `${baseline}..HEAD`,
        "--",
        `apps/${name}`,
        "packages",
        "tooling",
        "templates",
        "package.json",
        "package-lock.json",
      ])
        .split("\n")
        .filter(
          (s) =>
            s && !/^(?:Chore: )?(Release |Add release|Rebuild release)/.test(s),
        );
  } catch {
    /* Source archives can still show their recorded changelog without Git. */
  }
  return `# ${json(join(project.path, "manifest.json")).name} — v${version}\n\n${all && history ? history.trim() : entry}${pending.length ? `\n\n## Unreleased commits\n\n${[...new Set(pending)].map((s) => `- ${s}`).join("\n")}` : ""}\n`;
}
