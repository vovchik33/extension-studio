if (process.env.EXTENSION_STUDIO_LEGACY_FIXTURE !== "1") throw new Error("Historical single-repository release command. Use the root release workflow.");
import {
  commitReleaseZip,
  getSortedTags,
  packageDist,
  run,
  syncVersionFiles,
  tagVersion,
} from "./package-utils.mjs";

const tags = getSortedTags();

if (tags.length === 0) {
  console.error("No git tags found. Create a release first with package:build:patch|minor|major.");
  process.exit(1);
}

const lastTag = tags[tags.length - 1];
const version = tagVersion(lastTag);

console.log(`Removing tag: ${lastTag}`);
run(`git tag -d ${lastTag}`);

console.log(`Rebuilding package for v${version}...`);
syncVersionFiles(version);
const zipName = packageDist(version);
commitReleaseZip(zipName, version, { rebuild: true });

console.log(`Recreating tag: ${lastTag}`);
run(`git tag ${lastTag}`);
