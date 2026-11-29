import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function readJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), "utf8"));
}

export function writeJson(relativePath, data) {
  writeFileSync(join(root, relativePath), `${JSON.stringify(data, null, 2)}\n`);
}

export function run(command, options = {}) {
  execSync(command, { cwd: root, stdio: "inherit", ...options });
}

export function runCapture(command) {
  return execSync(command, { cwd: root, encoding: "utf8" }).trim();
}

export function assertCleanWorkingTree() {
  try {
    run("git diff --quiet");
    run("git diff --cached --quiet");
  } catch {
    console.error("Working tree must be clean before packaging. Commit or stash changes first.");
    process.exit(1);
  }
}

export function updateChangelog(version, previousVersion) {
  const path = join(root, "CHANGELOG.md");
  const current = existsSync(path) ? readFileSync(path, "utf8") : "# Changelog\n";
  const release = `## [${version}]`;
  if (current.split(/\r?\n/).some((line) => line.startsWith(`${release} - `) || line === release)) {
    throw new Error(`CHANGELOG.md already contains v${version}.`);
  }

  // Find the original release commit even if its tag was removed or moved during a rebuild.
  const previousRelease = runCapture("git log --first-parent --format=%H%x09%s")
    .split("\n")
    .find((line) => line.slice(line.indexOf("\t") + 1) === `Release v${previousVersion}`);
  const range = previousRelease ? `${previousRelease.split("\t")[0]}..HEAD` : "HEAD";
  const subjects = runCapture(`git log --no-merges --format=%s ${range}`)
    .split("\n")
    .filter((subject) => subject && !/^(?:(?:Add|Rebuild) release|Release) v\d+\.\d+\.\d+$/.test(subject));
  const notes = subjects.length ? subjects : ["Packaging update."];
  const date = new Date().toISOString().slice(0, 10);
  const entry = `${release} - ${date}\n\n${notes.map((note) => `- ${note}`).join("\n")}`;
  const firstRelease = current.search(/^## \[/m);
  const intro = firstRelease < 0 ? current : current.slice(0, firstRelease);
  const releases = firstRelease < 0 ? "" : `\n\n${current.slice(firstRelease).trimEnd()}`;
  writeFileSync(path, `${intro.trimEnd()}\n\n${entry}${releases}\n`);
}

export function syncVersionFiles(version) {
  const pkg = readJson("package.json");
  pkg.version = version;
  writeJson("package.json", pkg);

  const lock = readJson("package-lock.json");
  lock.version = version;
  if (lock.packages?.[""]) {
    lock.packages[""].version = version;
  }
  writeJson("package-lock.json", lock);

  const manifest = readJson("manifest.json");
  manifest.version = version;
  writeJson("manifest.json", manifest);
}

export function zipFileName(version, releaseMajor = false) {
  const baseName = "daily-vocab-flashcard";
  if (releaseMajor) {
    const major = version.split(".")[0];
    return `${baseName}_v${major}.0.0.zip`;
  }
  return `${baseName}_v${version}.zip`;
}

export function packageDist(version, releaseMajor = false) {
  console.log(`\nBuilding v${version}...`);
  run("npm run build");

  const releasesDir = join(root, "releases");
  mkdirSync(releasesDir, { recursive: true });

  const zipName = zipFileName(version, releaseMajor);
  const zipPath = join(releasesDir, zipName);

  run(`rm -f "${zipPath}"`);
  run(`zip -rq "${zipPath}" .`, { cwd: join(root, "dist") });

  console.log(`\nRelease v${version} packaged: releases/${zipName}`);
  return zipName;
}

export function releaseZipRelativePath(zipName) {
  return `releases/${zipName}`;
}

export function commitReleaseZip(zipName, version, { rebuild = false } = {}) {
  const zipPath = releaseZipRelativePath(zipName);
  run(`git add "${zipPath}"`);
  const message = rebuild ? `Rebuild release v${version}` : `Add release v${version}`;
  run(`git commit -m "${message}"`);
  console.log(`Committed: ${message}`);
}

export function removeReleaseZip(version) {
  const candidates = [
    zipFileName(version, false),
    zipFileName(version, true),
  ];
  const uniqueNames = [...new Set(candidates)];

  for (const zipName of uniqueNames) {
    const zipPath = join(root, "releases", zipName);
    if (!existsSync(zipPath)) continue;

    try {
      run(`git rm -f "${releaseZipRelativePath(zipName)}"`);
    } catch {
      unlinkSync(zipPath);
    }
    console.log(`Removed release zip: releases/${zipName}`);
    return zipName;
  }

  return null;
}

export function getSortedTags() {
  const output = runCapture("git tag --sort=version:refname");
  return output ? output.split("\n").filter(Boolean) : [];
}

export function tagVersion(tag) {
  return tag.startsWith("v") ? tag.slice(1) : tag;
}
