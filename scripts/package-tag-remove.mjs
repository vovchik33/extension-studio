import {
  getSortedTags,
  run,
  syncVersionFiles,
  tagVersion,
} from "./package-utils.mjs";

const tags = getSortedTags();

if (tags.length === 0) {
  console.error("No git tags found.");
  process.exit(1);
}

const lastTag = tags[tags.length - 1];
const removedVersion = tagVersion(lastTag);
const previousTag = tags.length > 1 ? tags[tags.length - 2] : null;
const previousVersion = previousTag ? tagVersion(previousTag) : "0.0.0";

console.log(`Removing tag: ${lastTag}`);
run(`git tag -d ${lastTag}`);

syncVersionFiles(previousVersion);

run("git add package.json package-lock.json manifest.json");
run(`git commit -m "Revert Release v${removedVersion}"`);

if (previousTag) {
  console.log(`Version reverted to ${previousVersion} (from ${previousTag})`);
} else {
  console.log(`Version reverted to ${previousVersion} (no previous tag)`);
}

console.log(`Committed: Revert Release v${removedVersion}`);
