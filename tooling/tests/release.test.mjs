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
import { write, writeJson, json, git, run } from "../lib.mjs";
import { release, nextVersion } from "../release.mjs";
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-release-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeJson(join(root, "package.json"), {
    name: "fixture",
    private: true,
    type: "module",
    workspaces: ["apps/*"],
  });
  write(join(root, ".gitignore"), "node_modules/\n**/dist/\n");
  write(
    join(root, ".gitattributes"),
    "apps/*/releases/*.zip filter=lfs diff=lfs merge=lfs -text\n",
  );
  for (const name of ["one", "two"]) {
    const path = join(root, "apps", name);
    writeJson(join(path, "package.json"), {
      name,
      version: "0.1.0",
      type: "module",
      scripts: { build: "node build.mjs" },
    });
    writeJson(join(path, "manifest.json"), {
      name,
      version: "0.1.0",
      manifest_version: 3,
      permissions: ["storage"],
    });
    write(
      join(path, "build.mjs"),
      'import fs from "node:fs";fs.mkdirSync("dist",{recursive:true});fs.copyFileSync("manifest.json","dist/manifest.json");fs.writeFileSync("dist/worker.js","self.ready=true");',
    );
  }
  writeJson(join(root, "package-lock.json"), {
    name: "fixture",
    version: "0.0.0",
    lockfileVersion: 3,
    packages: {
      "": { name: "fixture" },
      "apps/one": { version: "0.1.0" },
      "apps/two": { version: "0.1.0" },
    },
  });
  git(root, ["init", "-b", "main"]);
  git(root, ["config", "user.name", "Studio Test"]);
  git(root, ["config", "user.email", "test@example.invalid"]);
  git(root, ["lfs", "install", "--local"]);
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Chore: Initialize fixture"]);
  git(root, ["tag", "migration/one"]);
  return root;
}
test("version increments reset lower components", () => {
  assert.equal(nextVersion("1.2.3", "patch"), "1.2.4");
  assert.equal(nextVersion("1.2.3", "minor"), "1.3.0");
  assert.equal(nextVersion("1.2.3", "major"), "2.0.0");
  assert.throws(() => nextVersion("bad", "patch"));
});
test("release isolates app versions, includes shared notes, and commits an LFS archive with its tag", (t) => {
  const root = fixture(t);
  write(join(root, "packages/shared.txt"), "shared change");
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Improvement: Add shared design"]);
  write(join(root, "apps/two/other.txt"), "other");
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Fix: Change only the other app"]);
  const other = readFileSync(join(root, "apps/two/package.json"), "utf8");
  let checks = 0;
  const result = release("one", "patch", { root, validate: () => checks++ });
  assert.equal(checks, 1);
  assert.equal(result.version, "0.1.1");
  assert.equal(
    readFileSync(join(root, "apps/two/package.json"), "utf8"),
    other,
  );
  assert.equal(
    json(join(root, "package-lock.json")).packages["apps/two"].version,
    "0.1.0",
  );
  assert.equal(json(join(root, "apps/one/manifest.json")).version, "0.1.1");
  assert.equal(
    git(root, ["rev-parse", "one/v0.1.1"]),
    git(root, ["rev-parse", "HEAD"]),
  );
  assert.equal(git(root, ["status", "--porcelain"]), "");
  const notes = readFileSync(join(root, "apps/one/CHANGELOG.md"), "utf8");
  assert.match(notes, /shared design/);
  assert.doesNotMatch(notes, /only the other app/);
  assert.match(
    git(root, ["show", "one/v0.1.1:apps/one/releases/one_v0.1.1.zip"]),
    /^version https:\/\/git-lfs/,
  );
  assert.match(
    run("unzip", ["-Z1", result.zip], root, { capture: true }),
    /^manifest.json$/m,
  );
  git(root, ["tag", "one/v0.1.2"]);
  assert.throws(
    () => release("one", "patch", { root, validate: () => {} }),
    /already exists/,
  );
});
test("failed candidate build restores metadata, index, history, archive and release lock", (t) => {
  const root = fixture(t),
    head = git(root, ["rev-parse", "HEAD"]),
    files = [
      "apps/one/package.json",
      "apps/one/manifest.json",
      "package-lock.json",
    ],
    before = files.map((p) => readFileSync(join(root, p), "utf8"));
  assert.throws(
    () =>
      release("one", "minor", {
        root,
        validate: () => {},
        build: () => {
          throw Error("candidate failed");
        },
      }),
    /candidate failed/,
  );
  files.forEach((p, i) =>
    assert.equal(readFileSync(join(root, p), "utf8"), before[i]),
  );
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.equal(git(root, ["status", "--porcelain"]), "");
  assert.ok(!existsSync(join(root, "apps/one/CHANGELOG.md")));
  assert.ok(!existsSync(join(root, ".git/extension-studio-release.lock")));
  assert.ok(!existsSync(join(root, "apps/one/releases/one_v0.2.0.zip")));
  const result = release("one", "patch", { root, validate: () => {} });
  assert.equal(result.version, "0.1.1");
});
test("dirty workspace and missing LFS coverage refuse releases without history changes", (t) => {
  const root = fixture(t),
    head = git(root, ["rev-parse", "HEAD"]);
  write(join(root, "unfinished.txt"), "work");
  assert.throws(
    () => release("one", "patch", { root, validate: () => {} }),
    /clean/,
  );
  rmSync(join(root, "unfinished.txt"));
  write(join(root, ".gitattributes"), "");
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Chore: Fixture without LFS"]);
  const cleanHead = git(root, ["rev-parse", "HEAD"]);
  assert.throws(
    () => release("one", "patch", { root, validate: () => {} }),
    /LFS/,
  );
  assert.equal(git(root, ["rev-parse", "HEAD"]), cleanHead);
  assert.equal(git(root, ["status", "--porcelain"]), "");
});
test("a rejected release commit restores staged files and creates no tag", (t) => {
  const root = fixture(t),
    head = git(root, ["rev-parse", "HEAD"]),
    hook = join(root, ".git/hooks/pre-commit");
  write(hook, "#!/bin/sh\nexit 1\n");
  chmodSync(hook, 0o755);
  assert.throws(
    () => release("one", "patch", { root, validate: () => {} }),
    /failed/,
  );
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.equal(git(root, ["status", "--porcelain"]), "");
  assert.equal(git(root, ["tag", "--list", "one/v*"]), "");
});

test("validation-time edits are preserved when the release refuses to proceed", (t) => {
  const root = fixture(t),
    file = join(root, "apps/one/package.json");
  assert.throws(
    () =>
      release("one", "patch", {
        root,
        validate: () => {
          const pkg = json(file);
          pkg.description = "User work during validation";
          writeJson(file, pkg);
        },
      }),
    /changed during validation/,
  );
  assert.equal(json(file).description, "User work during validation");
  assert.equal(git(root, ["tag", "--list", "one/v*"]), "");
});

test("a rejected release tag rolls back its commit and transaction", (t) => {
  const root = fixture(t),
    head = git(root, ["rev-parse", "HEAD"]),
    hook = join(root, ".git/hooks/reference-transaction");
  write(
    hook,
    '#!/bin/sh\nif [ "$1" = "prepared" ]; then\n while read old new ref; do\n case "$ref" in refs/tags/one/*) exit 1;; esac\n done\nfi\nexit 0\n',
  );
  chmodSync(hook, 0o755);
  assert.throws(
    () => release("one", "patch", { root, validate: () => {} }),
    /failed/,
  );
  assert.equal(git(root, ["rev-parse", "HEAD"]), head);
  assert.equal(git(root, ["status", "--porcelain"]), "");
  assert.equal(git(root, ["tag", "--list", "one/v*"]), "");
});
