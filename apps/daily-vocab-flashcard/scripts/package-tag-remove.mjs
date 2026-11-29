if (process.env.EXTENSION_STUDIO_LEGACY_FIXTURE !== "1") throw new Error("Historical single-repository release command. Use the root release workflow.");
import {
  getSortedTags,
  run,
  runCapture,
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
const taggedCommit = runCapture(`git rev-parse ${lastTag}^{commit}`);

function getReleaseCommitCount(version) {
  const releaseMessages = new Set([
    `Release v${version}`,
    `Add release v${version}`,
    `Rebuild release v${version}`,
  ]);

  let count = 0;
  const subjects = runCapture("git log --format=%s").split("\n").filter(Boolean);

  for (const subject of subjects) {
    if (releaseMessages.has(subject)) {
      count++;
    } else {
      break;
    }
  }

  return count;
}

console.log(`Removing tag: ${lastTag}`);
run(`git tag -d ${lastTag}`);

const commitsToDrop = getReleaseCommitCount(removedVersion);

if (commitsToDrop > 0) {
  console.log(`Dropping ${commitsToDrop} release commit(s) for v${removedVersion}...`);
  run(`git reset --hard HEAD~${commitsToDrop}`);
} else {
  const resetTarget = runCapture(`git rev-parse ${taggedCommit}^`);
  console.log(`Resetting to pre-release commit ${resetTarget.slice(0, 7)}...`);
  run(`git reset --hard ${resetTarget}`);
}

if (previousTag) {
  console.log(`Version is now ${previousVersion} (from ${previousTag})`);
} else {
  console.log(`Version is now ${previousVersion} (no previous tag)`);
}

console.log(`Removed release v${removedVersion} (tag, zip commit, and release commit).`);
