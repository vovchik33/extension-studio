import { existsSync, readFileSync, rmSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  ROOT,
  app,
  json,
  writeJson,
  write,
  run,
  git,
  check,
  verifyDist,
} from "./lib.mjs";
export function nextVersion(version, bump) {
  if (
    !/^\d+\.\d+\.\d+$/.test(version) ||
    !["patch", "minor", "major"].includes(bump)
  )
    throw Error("Expected a stable version and patch, minor, or major.");
  const v = version.split(".").map(Number),
    i = { major: 0, minor: 1, patch: 2 }[bump];
  v[i]++;
  for (let n = i + 1; n < 3; n++) v[n] = 0;
  return v.join(".");
}
function hasTag(root, tag) {
  return git(root, ["tag", "--list", tag]) === tag;
}
export function release(
  name,
  bump,
  {
    root = ROOT,
    validate = () => check(root),
    build = (path) => run("npm", ["run", "build"], path),
  } = {},
) {
  const selected = app(root, name),
    pkgFile = join(selected.path, "package.json"),
    manifestFile = join(selected.path, "manifest.json"),
    lockFile = join(root, "package-lock.json"),
    changelog = join(selected.path, "CHANGELOG.md");
  const pkg = json(pkgFile),
    previous = pkg.version,
    version = nextVersion(previous, bump),
    tag = `${name}/v${version}`,
    zip = join(selected.path, "releases", `${name}_v${version}.zip`);
  if (git(root, ["status", "--porcelain"]))
    throw Error("Working tree must be clean before releasing.");
  if (hasTag(root, tag) || existsSync(zip))
    throw Error("Release already exists: " + tag);
  const lockPath = git(root, [
    "rev-parse",
    "--git-path",
    "extension-studio-release.lock",
  ]);
  const lockDir = resolve(root, lockPath);
  try {
    mkdirSync(lockDir);
  } catch (error) {
    if (error.code === "EEXIST")
      throw Error("Another release holds the workspace release lock.");
    throw error;
  }
  const files = [pkgFile, manifestFile, lockFile, changelog, zip],
    before = files.map((p) => [p, existsSync(p) ? readFileSync(p) : null]);
  let prepared = false,
    committed = false,
    newHead;
  const oldHead = git(root, ["rev-parse", "HEAD"]);
  try {
    validate();
    if (
      git(root, ["status", "--porcelain"]) ||
      git(root, ["rev-parse", "HEAD"]) !== oldHead
    )
      throw Error(
        "Workspace changed during validation; commit or resolve those changes before releasing.",
      );
    const baseline = hasTag(root, `${name}/v${previous}`)
      ? `${name}/v${previous}`
      : hasTag(root, `migration/${name}`)
        ? `migration/${name}`
        : null;
    const subjects = git(root, [
      "log",
      "--format=%s",
      ...(baseline ? [`${baseline}..HEAD`] : ["HEAD"]),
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
    const manifest = json(manifestFile),
      lock = json(lockFile);
    pkg.version = version;
    manifest.version = version;
    const workspaceKey = `apps/${name}`;
    if (!lock.packages?.[workspaceKey])
      throw Error("App missing from root lockfile.");
    lock.packages[workspaceKey].version = version;
    prepared = true;
    writeJson(pkgFile, pkg);
    writeJson(manifestFile, manifest);
    writeJson(lockFile, lock);
    const notes = [...new Set(subjects)].length
      ? [...new Set(subjects)]
      : ["Packaging update."];
    const entry = `## [${version}] - ${new Date().toISOString().slice(0, 10)}\n\n${notes.map((n) => "- " + n).join("\n")}\n\n`;
    const existing = existsSync(changelog)
      ? readFileSync(changelog, "utf8")
      : "# Changelog\n\n";
    if (existing.includes(`## [${version}]`))
      throw Error("Changelog already contains this version.");
    const index = existing.search(/^## /m);
    write(
      changelog,
      index < 0
        ? existing.trimEnd() + "\n\n" + entry
        : existing.slice(0, index) + entry + existing.slice(index),
    );
    build(selected.path);
    verifyDist(selected.path);
    mkdirSync(join(selected.path, "releases"), { recursive: true });
    run("zip", ["-qr", zip, "."], join(selected.path, "dist"));
    const listing = run("unzip", ["-Z1", zip], root, { capture: true }).split(
      "\n",
    );
    if (
      !listing.includes("manifest.json") ||
      listing.some(
        (p) =>
          p.startsWith("dist/") ||
          p.startsWith("/") ||
          p.split("/").includes(".."),
      )
    )
      throw Error("Invalid release ZIP layout.");
    const archiveManifest = JSON.parse(
      run("unzip", ["-p", zip, "manifest.json"], root, { capture: true }),
    );
    if (archiveManifest.version !== version)
      throw Error("ZIP version mismatch.");
    // Git LFS must actually cover the archive, rather than silently committing a binary.
    if (!git(root, ["check-attr", "filter", "--", zip]).endsWith(": lfs"))
      throw Error("Release ZIP is not configured for Git LFS.");
    const relativeFiles = files.map((p) => p.slice(root.length + 1));
    git(root, ["add", "--", ...relativeFiles]);
    git(root, ["commit", "-m", `Chore: Release ${name} v${version}`]);
    committed = true;
    newHead = git(root, ["rev-parse", "HEAD"]);
    git(root, ["tag", tag]);
    console.log(`Released ${tag}: ${zip}`);
    return { version, tag, zip };
  } catch (error) {
    if (committed) {
      git(root, ["update-ref", "HEAD", oldHead, newHead]);
    }
    if (prepared) {
      for (const [p, data] of before) {
        if (data === null) rmSync(p, { force: true });
        else write(p, data);
      }
      git(root, ["reset", "--", ...files.map((p) => p.slice(root.length + 1))]);
      // Generated output can contain the failed candidate version; never leave it looking current.
      rmSync(join(selected.path, "dist"), { recursive: true, force: true });
    }
    throw error;
  } finally {
    rmSync(lockDir, { recursive: true, force: true });
  }
}
