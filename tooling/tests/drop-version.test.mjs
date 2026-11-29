import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  existsSync,
  chmodSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { write, writeJson, json, git } from "../lib.mjs";
import { release } from "../release.mjs";
import { dropVersion } from "../drop-version.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-drop-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeJson(join(root, "package.json"), {
    name: "fixture",
    private: true,
    type: "module",
    workspaces: ["apps/*"],
  });
  write(join(root, ".gitignore"), "**/dist/\n.artifacts/\n");
  write(
    join(root, ".gitattributes"),
    "apps/*/releases/*.zip filter=lfs diff=lfs merge=lfs -text\n",
  );
  writeJson(join(root, "apps/one/package.json"), {
    name: "one",
    version: "0.1.0",
    type: "module",
    scripts: { build: "node build.mjs" },
  });
  writeJson(join(root, "apps/one/manifest.json"), {
    name: "One",
    version: "0.1.0",
    manifest_version: 3,
    permissions: ["storage"],
  });
  write(
    join(root, "apps/one/build.mjs"),
    'import fs from "node:fs";fs.mkdirSync("dist",{recursive:true});fs.copyFileSync("manifest.json","dist/manifest.json");',
  );
  writeJson(join(root, "package-lock.json"), {
    lockfileVersion: 3,
    packages: { "": { name: "fixture" }, "apps/one": { version: "0.1.0" } },
  });
  git(root, ["init", "-b", "main"]);
  git(root, ["config", "user.name", "Studio Test"]);
  git(root, ["config", "user.email", "test@example.invalid"]);
  git(root, ["lfs", "install", "--local"]);
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Chore: Initialize fixture"]);
  write(
    join(root, "apps/one/src/feature.ts"),
    'export const feature="keep this source";',
  );
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Chore: Refactor the actual feature"]);
  return root;
}
test("drop-version removes only the local release commit/tag and preserves the source commit", (t) => {
  const root = fixture(t),
    featureHead = git(root, ["rev-parse", "HEAD"]),
    source = readFileSync(join(root, "apps/one/src/feature.ts"), "utf8");
  release("one", "patch", { root, validate: () => {} });
  const releasedHead = git(root, ["rev-parse", "HEAD"]);
  const plan = dropVersion("one", { root, preview: true });
  assert.equal(plan.keptHead, featureHead);
  assert.equal(git(root, ["rev-parse", "HEAD"]), releasedHead);
  dropVersion("one", { root });
  assert.equal(git(root, ["rev-parse", "HEAD"]), featureHead);
  assert.equal(git(root, ["tag", "--list", "one/v0.1.1"]), "");
  assert.equal(
    readFileSync(join(root, "apps/one/src/feature.ts"), "utf8"),
    source,
  );
  assert.equal(json(join(root, "apps/one/package.json")).version, "0.1.0");
  assert.equal(
    json(join(root, "package-lock.json")).packages["apps/one"].version,
    "0.1.0",
  );
  assert.ok(!existsSync(join(root, "apps/one/releases/one_v0.1.1.zip")));
  assert.equal(git(root, ["status", "--porcelain"]), "");
});
test("later feature commits and a dirty tree prevent history changes", (t) => {
  const root = fixture(t);
  release("one", "patch", { root, validate: () => {} });
  write(join(root, "apps/one/src/later.ts"), "export const later=true;");
  assert.throws(() => dropVersion("one", { root }), /clean/);
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Fix: Preserve later work"]);
  const head = git(root, ["rev-parse", "HEAD"]);
  assert.throws(() => dropVersion("one", { root }), /at HEAD/);
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.equal(git(root, ["tag", "--list", "one/v0.1.1"]), "one/v0.1.1");
});
test("a release commit containing permission changes is not treated as disposable metadata", (t) => {
  const root = fixture(t);
  release("one", "patch", { root, validate: () => {} });
  const file = join(root, "apps/one/manifest.json"),
    manifest = json(file);
  manifest.permissions.push("tabs");
  writeJson(file, manifest);
  git(root, ["add", "."]);
  git(root, ["commit", "--amend", "--no-edit"]);
  git(root, ["tag", "-f", "one/v0.1.1"]);
  const head = git(root, ["rev-parse", "HEAD"]);
  assert.throws(() => dropVersion("one", { root }), /feature changes/);
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.ok(json(file).permissions.includes("tabs"));
});
test("a rejected ref transaction restores release files and leaves the tag and commit intact", (t) => {
  const root = fixture(t);
  release("one", "patch", { root, validate: () => {} });
  const head = git(root, ["rev-parse", "HEAD"]),
    hook = join(root, ".git/hooks/reference-transaction");
  write(
    hook,
    '#!/bin/sh\nif [ "$1" = "prepared" ]; then\n while read old new ref; do\n case "$ref" in refs/tags/one/*) exit 1;; esac\n done\nfi\nexit 0\n',
  );
  chmodSync(hook, 0o755);
  assert.throws(() => dropVersion("one", { root }), /atomically/);
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.equal(git(root, ["tag", "--list", "one/v0.1.1"]), "one/v0.1.1");
  assert.equal(json(join(root, "apps/one/package.json")).version, "0.1.1");
  assert.equal(git(root, ["status", "--porcelain"]), "");
});
