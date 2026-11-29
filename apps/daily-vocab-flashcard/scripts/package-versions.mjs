if (process.env.EXTENSION_STUDIO_LEGACY_FIXTURE !== "1") throw new Error("Historical single-repository release command. Use the root release workflow.");
import { getSortedTags, tagVersion } from "./package-utils.mjs";

const tags = getSortedTags();

if (tags.length === 0) {
  console.log("No release tags found.");
  process.exit(0);
}

console.log("Release versions:");
for (const tag of tags) {
  console.log(`  ${tagVersion(tag)}  (${tag})`);
}

console.log(`\nTotal: ${tags.length}`);
