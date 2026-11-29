import { dropVersion } from "./drop-version.mjs";
import { currentChangelog } from "./changelog.mjs";
import { storeConfig, publishDraft } from "./webstore-upload.mjs";
import { storeAsset } from "./webstore-assets.mjs";
import { captureWebstore } from "./capture-webstore.mjs";
import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import {
  ROOT,
  app,
  apps,
  json,
  run,
  check,
  validate,
  adapters,
  write,
  syncRegistry,
} from "./lib.mjs";
import { scaffold } from "./scaffold.mjs";
import { manageUi } from "./ui.mjs";
import { release } from "./release.mjs";
const [command, ...args] = process.argv.slice(2);
function option(name) {
  const i = args.indexOf("--" + name);
  if (i < 0) return undefined;
  if (!args[i + 1] || args[i + 1].startsWith("--"))
    throw Error("Missing --" + name + " value");
  return args[i + 1];
}
try {
  if (command === "create") scaffold(args[0], { title: option("name") });
  else if (command === "release")
    release(args[0], option("bump") ?? args[1] ?? "patch");
  else if (["check", "lint", "test", "build"].includes(command))
    check(ROOT, args[0], { mode: command });
  else if (command === "validate") validate();
  else if (command === "agents") adapters();
  else if (command === "registry") syncRegistry();
  else if (command === "dev") {
    if (!args[0]) throw Error("Specify one extension slug.");
    run("npm", ["run", "dev"], app(ROOT, args[0]).path);
  } else if (["theme", "lang"].includes(command))
    console.log(
      manageUi(command, args[0], args[1], args[2], {
        file: option("file"),
        label: option("label"),
        prepare: args.includes("--prepare"),
      }),
    );
  else if (command === "drop-version")
    console.log(dropVersion(args[0], { preview: args.includes("--preview") }));
  else if (command === "changelog")
    console.log(currentChangelog(args[0], { all: args.includes("--all") }));
  else if (command === "publish") {
    if (args.includes("--setup"))
      console.log(storeConfig(args[0], { setup: true }));
    else
      await publishDraft(args[0], {
        resume: args.includes("--resume"),
        preflightOnly: args.includes("--preflight"),
      });
  } else if (command === "webstore") {
    const [type, name] = args;
    if (args.includes("--capture")) {
      if (!["screenshots", "video"].includes(type))
        throw Error("--capture is available for screenshots and video.");
      await captureWebstore(name, { video: type === "video" });
      console.log(storeAsset(type, name, { check: true }));
    } else
      console.log(storeAsset(type, name, { check: args.includes("--check") }));
  } else
    throw Error(
      "Commands: create, dev, check, lint, test, build, release, publish, changelog, webstore, theme, language, validate, agents",
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
