import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bumpType = process.argv[2];

if (bumpType !== "patch" && bumpType !== "minor" && bumpType !== "major") {
  console.error("Usage: node scripts/package-build.mjs <patch|minor|major>");
  process.exit(1);
}

function readJson(relativePath) {
  return JSON.parse(readFileSync(join(root, relativePath), "utf8"));
}

function writeJson(relativePath, data) {
  writeFileSync(join(root, relativePath), `${JSON.stringify(data, null, 2)}\n`);
}

function run(command, options = {}) {
  execSync(command, { cwd: root, stdio: "inherit", ...options });
}

function assertCleanWorkingTree() {
  try {
    run("git diff --quiet");
    run("git diff --cached --quiet");
  } catch {
    console.error("Working tree must be clean before packaging. Commit or stash changes first.");
    process.exit(1);
  }
}

function syncManifestVersion(version) {
  const manifest = readJson("manifest.json");
  manifest.version = version;
  writeJson("manifest.json", manifest);
}

function zipFileName(version, releaseMajor) {
  const baseName = "tabs-combiner-pro";
  if (releaseMajor) {
    const major = version.split(".")[0];
    return `${baseName}_v${major}.0.0.zip`;
  }
  return `${baseName}_v${version}.zip`;
}

assertCleanWorkingTree();

run(`npm version ${bumpType} --no-git-tag-version`);

const version = readJson("package.json").version;
syncManifestVersion(version);

run("git add package.json package-lock.json manifest.json");
run(`git commit -m "Release v${version}"`);
run(`git tag v${version}`);

console.log(`\nBuilding v${version}...`);
run("npm run build");

const releasesDir = join(root, "releases");
mkdirSync(releasesDir, { recursive: true });

const zipName = zipFileName(version, bumpType === "major");
const zipPath = join(releasesDir, zipName);

run(`rm -f "${zipPath}"`);
run(`zip -rq "${zipPath}" .`, { cwd: join(root, "dist") });

console.log(`\nRelease v${version} packaged: releases/${zipName}`);
