import { cpSync, existsSync, rmSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { ROOT, slug, write, writeJson, json, run, projects } from "./lib.mjs";
function crc32(data) {
  let c = 0xffffffff;
  for (const b of data) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const t = Buffer.from(type),
    length = Buffer.alloc(4),
    crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([length, t, data, crc]);
}
export function icon(name, size) {
  const color = createHash("sha256").update(name).digest();
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const offset = y * (size * 4 + 1) + 1 + x * 4;
      const tile =
        x > size * 0.23 &&
        x < size * 0.77 &&
        y > size * 0.23 &&
        y < size * 0.77;
      raw.set(
        tile
          ? [255, 255, 255, 255]
          : [
              45 + (color[0] % 110),
              45 + (color[1] % 110),
              45 + (color[2] % 110),
              255,
            ],
        offset,
      );
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function scaffold(name, { root = ROOT, title, install = true } = {}) {
  slug(name);
  const dest = join(root, "apps", name);
  if (existsSync(dest)) throw Error("Extension already exists: " + name);
  if (
    projects(root).some(
      (project) => json(join(project.path, "package.json")).name === name,
    )
  )
    throw Error("Workspace package name already exists: " + name);
  const lock = join(root, "package-lock.json"),
    oldLock = existsSync(lock) ? readFileSync(lock) : null;
  try {
    cpSync(join(root, "templates/extension"), dest, {
      recursive: true,
      filter: (path) => !/(?:^|\/)(?:node_modules|dist)(?:\/|$)/.test(path),
    });
    const display =
      title ??
      name
        .split("-")
        .map((s) => s[0].toUpperCase() + s.slice(1))
        .join(" ");
    const pkg = json(join(dest, "package.json"));
    pkg.name = name;
    writeJson(join(dest, "package.json"), pkg);
    const manifest = json(join(dest, "manifest.json"));
    manifest.name = display;
    manifest.action.default_title = display;
    writeJson(join(dest, "manifest.json"), manifest);
    const catalog = json(join(root, "packages/core/src/catalog.json"));
    for (const language of Object.keys(catalog.languages)) {
      const file = join(dest, "src/data/system", language + ".json");
      const dict = json(file);
      dict["app.name"] = display;
      writeJson(file, dict);
    }
    for (const size of [16, 32, 48, 128])
      write(join(dest, "public", `icon${size}.png`), icon(name, size));
    write(
      join(dest, "PRODUCT.md"),
      `# ${display}\n\nDescribe the user problem, features, UI surfaces, durable data, and required Chrome permissions here before feature implementation.\n`,
    );
    write(
      join(dest, "README.md"),
      `# ${display}\n\nDevelop from the monorepo root with npm run dev -- ${name}. Validate with npm run check -- ${name}. Load apps/${name}/dist in Chrome.\n`,
    );
    if (install)
      run(
        "npm",
        ["install", "--ignore-scripts", "--no-audit", "--no-fund"],
        root,
      );
    console.log(
      `Created ${name}. Implement the product brief, then npm run check -- ${name}.`,
    );
    return dest;
  } catch (error) {
    rmSync(dest, { recursive: true, force: true });
    if (oldLock !== null) write(lock, oldLock);
    throw error;
  }
}
