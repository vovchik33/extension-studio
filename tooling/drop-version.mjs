import { existsSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, app, json, git, write, writeJson } from "./lib.mjs";

function refs(root, lines) {
  const result = spawnSync(
    "git",
    ["update-ref", "-m", "Drop local generated release", "--stdin"],
    {
      cwd: root,
      encoding: "utf8",
      input: ["start", ...lines, "prepare", "commit", ""].join("\n"),
    },
  );
  if (result.error || result.status !== 0)
    throw Error(
      "Could not update release refs atomically: " +
        (result.stderr ?? result.error?.message),
    );
}
function withoutVersion(value) {
  const copy = structuredClone(value);
  delete copy.version;
  return copy;
}
export function dropVersion(name, { root = ROOT, preview = false } = {}) {
  const project = app(root, name),
    version = json(join(project.path, "package.json")).version,
    tag = `${name}/v${version}`;
  if (git(root, ["status", "--porcelain"]))
    throw Error("Working tree must be clean before dropping a local version.");
  const branch = git(root, ["symbolic-ref", "--quiet", "HEAD"]),
    head = git(root, ["rev-parse", "HEAD"]);
  if (!git(root, ["tag", "--list", tag]))
    throw Error(
      "No current monorepo release tag for " +
        tag +
        ". Imported legacy history is not modified.",
    );
  const tagObject = git(root, ["rev-parse", `refs/tags/${tag}`]),
    tagCommit = git(root, ["rev-parse", `${tag}^{commit}`]);
  if (head !== tagCommit)
    throw Error(
      "The latest generated release must be at HEAD. Later feature or other-app commits are kept; drop-version will not rewrite them.",
    );
  const subject = git(root, ["log", "-1", "--format=%s"]);
  if (
    ![
      `Release ${name} v${version}`,
      `Chore: Release ${name} v${version}`,
    ].includes(subject)
  )
    throw Error("HEAD is not a recognized generated release commit.");
  const parent = git(root, ["rev-parse", "HEAD^"]),
    prefix = `apps/${name}/`,
    zip = `${prefix}releases/${name}_v${version}.zip`;
  const allowed = [
    prefix + "package.json",
    prefix + "manifest.json",
    prefix + "CHANGELOG.md",
    "package-lock.json",
    zip,
  ];
  const changed = git(root, [
    "diff-tree",
    "--no-commit-id",
    "--name-only",
    "-r",
    head,
  ])
    .split("\n")
    .filter(Boolean);
  if (!changed.length || changed.some((file) => !allowed.includes(file)))
    throw Error(
      "The release commit also contains source changes; refusing to remove it.",
    );
  for (const file of [prefix + "package.json", prefix + "manifest.json"]) {
    const old = JSON.parse(git(root, ["show", `${parent}:${file}`])),
      current = json(join(root, file));
    if (
      JSON.stringify(withoutVersion(old)) !==
      JSON.stringify(withoutVersion(current))
    )
      throw Error(
        "Release metadata includes feature changes; refusing to discard them.",
      );
  }
  const oldLock = JSON.parse(
      git(root, ["show", `${parent}:package-lock.json`]),
    ),
    currentLock = json(join(root, "package-lock.json"));
  if (
    oldLock.packages?.[`apps/${name}`] &&
    currentLock.packages?.[`apps/${name}`]
  )
    (delete oldLock.packages[`apps/${name}`].version,
      delete currentLock.packages[`apps/${name}`].version);
  if (JSON.stringify(oldLock) !== JSON.stringify(currentLock))
    throw Error(
      "Release lockfile includes unrelated changes; refusing to discard them.",
    );
  const remoteRefs = git(root, [
    "for-each-ref",
    `--contains=${head}`,
    "--format=%(refname)",
    "refs/remotes",
  ]);
  if (remoteRefs)
    throw Error(
      "Cached remote refs contain this release; drop-version does not rewrite shared remote history.",
    );
  const previousVersion = JSON.parse(
    git(root, ["show", `${parent}:${prefix}package.json`]),
  ).version;
  const plan = {
    extension: name,
    droppedVersion: version,
    restoredVersion: previousVersion,
    removedTag: tag,
    removedCommit: head,
    keptHead: parent,
    webstoreChanged: false,
  };
  if (preview) return plan;
  const lock = resolve(
    root,
    git(root, ["rev-parse", "--git-path", "extension-studio-release.lock"]),
  );
  try {
    mkdirSync(lock);
  } catch (error) {
    if (error.code === "EEXIST")
      throw Error("Another release operation is running.");
    throw error;
  }
  const snapshots = changed.map((file) => [
    file,
    existsSync(join(root, file)) ? readFileSync(join(root, file)) : null,
  ]);
  let moved = false;
  const receiptFile = join(root, ".artifacts/webstore", name + ".json"),
    receiptBefore = existsSync(receiptFile) ? readFileSync(receiptFile) : null;
  try {
    if (
      git(root, ["rev-parse", "HEAD"]) !== head ||
      git(root, ["status", "--porcelain"])
    )
      throw Error("Workspace changed while preparing the version drop.");
    git(root, [
      "restore",
      "--source",
      parent,
      "--staged",
      "--worktree",
      "--",
      ...changed,
    ]);
    refs(root, [
      `update ${branch} ${parent} ${head}`,
      `delete refs/tags/${tag} ${tagObject}`,
    ]);
    moved = true;
    if (receiptBefore) {
      const receipt = JSON.parse(receiptBefore.toString());
      if (receipt.version === version) {
        receipt.priorUploadState = receipt.state;
        receipt.state = "DROPPED_LOCALLY";
        receipt.updatedAt = new Date().toISOString();
        writeJson(receiptFile, receipt);
      }
    }
    rmSync(join(project.path, "dist"), { recursive: true, force: true });
    console.log(
      `Dropped local ${tag}; kept source commit ${parent.slice(0, 8)}. Web Store state is unchanged.`,
    );
    return plan;
  } catch (error) {
    if (moved)
      refs(root, [
        `update ${branch} ${head} ${parent}`,
        `create refs/tags/${tag} ${tagObject}`,
      ]);
    for (const [file, data] of snapshots) {
      if (data === null) rmSync(join(root, file), { force: true });
      else write(join(root, file), data);
    }
    git(root, ["reset", "--", ...changed]);
    if (receiptBefore) write(receiptFile, receiptBefore);
    throw error;
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}
