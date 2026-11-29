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
import { theme, language } from "./catalog.mjs";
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
  else if (command === "release") release(args[1], args[0]);
  else if (["check", "lint", "test", "build"].includes(command))
    check(ROOT, args[0], { mode: command });
  else if (command === "validate") validate();
  else if (command === "agents") adapters();
  else if (command === "registry") syncRegistry();
  else if (command === "dev") {
    if (!args[0]) throw Error("Specify one extension slug.");
    run("npm", ["run", "dev"], app(ROOT, args[0]).path);
  } else if (command === "theme")
    theme(args[0], {
      file: option("file"),
      prepare: args.includes("--prepare"),
    });
  else if (command === "language")
    language(args[0], {
      file: option("file"),
      label: option("label"),
      prepare: args.includes("--prepare"),
    });
  else if (command === "description") {
    const p = app(ROOT, args[0]),
      manifest = json(join(p.path, "manifest.json")),
      file = join(p.path, "assets/chrome-web-store/description.en.md");
    if (existsSync(file) && !args.includes("--check"))
      throw Error(
        "Description exists; edit it using the create-description skill.",
      );
    if (args.includes("--check")) {
      const text = readFileSync(file, "utf8"),
        short = text.split("## Short description\n\n")[1]?.split("\n")[0];
      if (
        !short ||
        short.length > 132 ||
        !text.includes("## Detailed description") ||
        /TODO|TRANSLATE_ME/.test(text)
      )
        throw Error("Invalid store description.");
      console.log("Store text validated.");
    } else {
      write(
        file,
        `# ${manifest.name}\n\n## Short description\n\n${manifest.description}\n\n## Detailed description\n\n${manifest.description}\n`,
      );
      console.log(
        "Prepared " +
          file +
          ". The AI workflow expands this from implemented features.",
      );
    }
  } else
    throw Error(
      "Commands: create, dev, check, lint, test, build, release, theme, language, description, validate, agents",
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
