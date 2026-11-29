import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT, app, json, write, writeJson } from "./lib.mjs";

export const assetTypes = [
  "description",
  "icon",
  "screenshots",
  "video",
  "small-promo-tile",
  "marquee-promo-tile",
  "homepage",
  "official-page",
  "support-page",
];
const specs = {
  icon: {
    dimensions: [[128, 128]],
    format: "PNG",
    output: "store-icon.png",
    notes:
      "Provide a front-facing store icon with transparent padding where appropriate; export extension icon sizes separately and align the manifest when replacement is requested.",
  },
  screenshots: {
    dimensions: [
      [1280, 800],
      [640, 400],
    ],
    format: "PNG or JPEG",
    output: "screenshots/",
    notes:
      "Capture one to five screenshots from the built extension in an isolated browser profile. Use real UI, safe fixtures, and opaque images; never synthesize product screenshots.",
  },
  video: {
    dimensions: [[1280, 800]],
    format: "WebM recording and a YouTube URL for the listing",
    output: "video/demo.webm",
    notes:
      "Record the actual built extension. Keep an accompanying storyboard and transcript. Uploading to YouTube is a separate action requiring a supported connection and user instruction.",
  },
  "small-promo-tile": {
    dimensions: [[440, 280]],
    format: "Opaque PNG or JPEG",
    output: "small-promo-tile.png",
    notes:
      "Use the current product identity. Avoid untranslated promotional text in this global asset.",
  },
  "marquee-promo-tile": {
    dimensions: [[1400, 560]],
    format: "Opaque PNG or JPEG",
    output: "marquee-promo-tile.png",
    notes:
      "Create a composition for this aspect ratio using the current product identity; do not stretch a small tile.",
  },
  homepage: {
    output: "pages/homepage/index.html",
    notes:
      "Product landing page: implemented features, actual visuals, install link if known, and links to support and the publisher.",
  },
  "official-page": {
    output: "publisher/site/index.html",
    notes:
      "Shared publisher/brand page. Use verified user-provided brand/contact details and links to the extensions. Creating HTML does not verify domain ownership.",
  },
  "support-page": {
    output: "pages/support/index.html",
    notes:
      "Help, setup, troubleshooting, documented permissions, and real support contacts when supplied. Do not invent contact addresses or response promises.",
  },
};
export function imageInfo(path) {
  const data = readFileSync(path);
  if (
    data.length >= 33 &&
    data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    let offset = 8,
      alpha = [4, 6].includes(data[25]);
    while (offset + 12 <= data.length) {
      const size = data.readUInt32BE(offset),
        type = data.toString("ascii", offset + 4, offset + 8);
      if (type === "tRNS") alpha = true;
      offset += 12 + size;
    }
    return {
      width: data.readUInt32BE(16),
      height: data.readUInt32BE(20),
      format: "PNG",
      alpha,
    };
  }
  if (data[0] === 255 && data[1] === 216) {
    let offset = 2;
    while (offset + 4 < data.length) {
      if (data[offset] !== 255) {
        offset++;
        continue;
      }
      const marker = data[offset + 1];
      if (marker === 217 || marker === 218) break;
      if (marker === 216 || marker === 1 || (marker >= 208 && marker <= 215)) {
        offset += 2;
        continue;
      }
      const size = data.readUInt16BE(offset + 2);
      if (size < 2 || offset + size + 2 > data.length) break;
      if (
        [
          192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207,
        ].includes(marker)
      )
        return {
          height: data.readUInt16BE(offset + 5),
          width: data.readUInt16BE(offset + 7),
          format: "JPEG",
          alpha: false,
        };
      offset += size + 2;
    }
  }
  throw Error("Expected a valid PNG or JPEG: " + path);
}
function html(value) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
}
function location(root, project, type) {
  return type === "official-page"
    ? join(root, "publisher/site/index.html")
    : join(project.path, "assets/chrome-web-store", specs[type].output);
}
export function storeAsset(type, name, { root = ROOT, check = false } = {}) {
  if (!assetTypes.includes(type))
    throw Error("Unknown Web Store asset: " + type);
  const project = app(root, name),
    manifest = json(join(project.path, "manifest.json")),
    base = join(project.path, "assets/chrome-web-store");
  if (type === "description") {
    const file = join(base, "description.en.md");
    if (check) {
      const text = readFileSync(file, "utf8"),
        short = text.match(/## Short description\s*\n\s*\n([^\n]+)/)?.[1],
        detail = text.split(/## Detailed description\s*\n/)[1];
      if (
        !short ||
        short.length > 132 ||
        !detail?.trim() ||
        /TODO|TRANSLATE_ME/.test(text)
      )
        throw Error("Invalid store description.");
      return { file };
    }
    if (existsSync(file))
      throw Error(
        "Description exists; edit it using ext-webstore-description.",
      );
    write(
      file,
      `# ${manifest.name}\n\n## Short description\n\n${manifest.description}\n\n## Detailed description\n\n${manifest.description}\n`,
    );
    return { file, prepared: true };
  }
  if (type.endsWith("page")) {
    const file = location(root, project, type);
    if (check) {
      const text = readFileSync(file, "utf8");
      if (
        !/<html\b/i.test(text) ||
        !/<title>.+<\/title>/is.test(text) ||
        !/lang=["']en["']/i.test(text) ||
        /TODO|TRANSLATE_ME/.test(text)
      )
        throw Error("Invalid standalone page: " + file);
      return { file };
    }
    if (existsSync(file))
      throw Error(
        "Page exists; edit it with the corresponding Web Store skill: " + file,
      );
    const title =
      type === "official-page"
        ? "Publisher"
        : type === "support-page"
          ? manifest.name + " Support"
          : manifest.name;
    write(
      file,
      `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(title)}</title><style>body{max-width:800px;margin:48px auto;padding:24px;font:18px/1.6 system-ui;color:#263b33;background:#f5f4ef}a{color:#315d47}</style></head><body><main><h1>${html(title)}</h1><p>${html(type === "official-page" ? "Browser extensions and product information." : manifest.description)}</p></main></body></html>\n`,
    );
    return { file, prepared: true };
  }
  const spec = specs[type];
  if (check) {
    let files;
    if (type === "screenshots") {
      const dir = join(base, "screenshots");
      files = existsSync(dir)
        ? readdirSync(dir)
            .filter((file) => /\.(png|jpe?g)$/i.test(file))
            .map((file) => join(dir, file))
        : [];
      if (files.length < 1 || files.length > 5)
        throw Error("Provide one to five screenshots.");
    } else if (type === "video") {
      const file = join(base, spec.output);
      if (
        !existsSync(file) ||
        readFileSync(file).subarray(0, 4).toString("hex") !== "1a45dfa3"
      )
        throw Error("A recorded WebM is required: " + file);
      const urlFile = join(base, "video/youtube-url.txt");
      if (existsSync(urlFile)) {
        const url = new URL(readFileSync(urlFile, "utf8").trim());
        if (
          url.protocol !== "https:" ||
          !["youtube.com", "www.youtube.com", "youtu.be"].includes(url.hostname)
        )
          throw Error("Use a valid HTTPS YouTube URL.");
      }
      return { file, listingVideoReady: existsSync(urlFile) };
    } else files = [join(base, spec.output)];
    for (const file of files) {
      const info = imageInfo(file);
      if (
        !spec.dimensions.some(
          ([w, h]) => info.width === w && info.height === h,
        ) ||
        (type === "icon" && info.format !== "PNG")
      )
        throw Error("Incorrect format or dimensions for " + file);
      if (type !== "icon" && info.alpha)
        throw Error(
          "Export screenshots and promotional tiles without an alpha channel: " +
            file,
        );
    }
    return { files };
  }
  const file = join(base, `${type}.brief.json`);
  if (existsSync(file))
    throw Error(
      "Asset brief exists; use the corresponding skill to update it: " + file,
    );
  writeJson(file, {
    app: name,
    product: manifest.name,
    description: manifest.description,
    asset: type,
    ...spec,
    sourceOfTruth:
      "Implemented UI, README, and PRODUCT.md; do not invent capabilities.",
  });
  return { file, prepared: true };
}
