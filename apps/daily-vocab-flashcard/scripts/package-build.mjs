import { existsSync } from "node:fs";
if (existsSync(new URL("../../../package.json",import.meta.url))) { throw new Error("Use the root npm run extension:ext:release -- <extension> [patch|minor|major] -- daily-vocab-flashcard command."); }
import {
  assertCleanWorkingTree,
  commitReleaseZip,
  packageDist,
  readJson,
  run,
  syncVersionFiles,
  updateChangelog,
} from "./package-utils.mjs";

const bumpType = process.argv[2];

if (bumpType !== "patch" && bumpType !== "minor" && bumpType !== "major") {
  console.error("Usage: node scripts/package-build.mjs <patch|minor|major>");
  process.exit(1);
}

assertCleanWorkingTree();
const previousVersion = readJson("package.json").version;

run(`npm version ${bumpType} --no-git-tag-version`);

const version = readJson("package.json").version;
syncVersionFiles(version);
updateChangelog(version, previousVersion);

run("git add package.json package-lock.json manifest.json CHANGELOG.md");
run(`git commit -m "Release v${version}"`);
run(`git tag v${version}`);

const zipName = packageDist(version, bumpType === "major");
commitReleaseZip(zipName, version);
