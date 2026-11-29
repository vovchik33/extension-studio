import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeJson, write } from "../lib.mjs";
import { storeAsset, imageInfo } from "../webstore-assets.mjs";
import { icon } from "../scaffold.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-assets-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeJson(join(root, "apps/one/package.json"), {
    name: "one",
    version: "0.1.0",
  });
  writeJson(join(root, "apps/one/manifest.json"), {
    name: "One <Extension>",
    description: "A real product description.",
    version: "0.1.0",
  });
  return root;
}
test("asset preparation is a brief and final image dimensions are verified", (t) => {
  const root = fixture(t),
    result = storeAsset("icon", "one", { root });
  assert.equal(result.prepared, true);
  assert.ok(
    !existsSync(join(root, "apps/one/assets/chrome-web-store/store-icon.png")),
  );
  const file = join(root, "apps/one/assets/chrome-web-store/store-icon.png");
  write(file, icon("one", 48));
  assert.throws(
    () => storeAsset("icon", "one", { root, check: true }),
    /dimensions/,
  );
  write(file, icon("one", 128));
  assert.equal(imageInfo(file).width, 128);
  storeAsset("icon", "one", { root, check: true });
});
test("promotional artwork with an alpha channel is refused", (t) => {
  const root = fixture(t),
    file = join(root, "apps/one/assets/chrome-web-store/small-promo-tile.png"),
    bytes = icon("one", 440);
  bytes.writeUInt32BE(280, 20);
  write(file, bytes);
  assert.throws(
    () => storeAsset("small-promo-tile", "one", { root, check: true }),
    /alpha/,
  );
});
test("product, publisher, and support pages use distinct destinations and escape metadata", (t) => {
  const root = fixture(t),
    home = storeAsset("homepage", "one", { root }),
    official = storeAsset("official-page", "one", { root }),
    support = storeAsset("support-page", "one", { root });
  assert.notEqual(home.file, support.file);
  assert.equal(official.file, join(root, "publisher/site/index.html"));
  assert.match(readFileSync(home.file, "utf8"), /One &lt;Extension&gt;/);
  for (const type of ["homepage", "official-page", "support-page"])
    storeAsset(type, "one", { root, check: true });
  assert.throws(() => storeAsset("homepage", "one", { root }), /exists/);
});
