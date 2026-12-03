import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";
import { ROOT, app } from "./lib.mjs";
import { storeAsset } from "./webstore-assets.mjs";

// The public V2 API cannot edit listing text. Prepare an explicit dashboard handoff.
export function draftListing(name, { root = ROOT } = {}) {
  const project = app(root, name);
  const file = join(project.path, "assets/chrome-web-store/description.en.md");
  try {
    storeAsset("description", name, { root, check: true });
  } catch (error) {
    throw Error(
      `Prepare a complete English store description with ext-webstore-description before publishing ${name}: ${error.message}`,
    );
  }
  const text = readFileSync(file, "utf8");
  return {
    state: "PENDING_DASHBOARD_UPDATE",
    language: "en",
    sourceFile: relative(root, file),
    sourceSha256: createHash("sha256").update(text).digest("hex"),
    shortDescription: text
      .match(/## Short description\s*\n\s*\n([^\n]+)/)[1]
      .trim(),
    detailedDescription: text.split(/## Detailed description\s*\n/)[1].trim(),
    dashboardUrl: "https://chrome.google.com/webstore/devconsole/",
  };
}
