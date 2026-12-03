import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { write, writeJson, json, git } from "../lib.mjs";
import { release } from "../release.mjs";
import { publishDraft, storeConfig } from "../webstore-upload.mjs";
import { currentChangelog } from "../changelog.mjs";

const itemId = "a".repeat(32),
  resource = `publishers/publisher-1/items/${itemId}`;
const env = { CWS_ACCESS_TOKEN: "test-access-token" };
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "studio-webstore-"));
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
    manifest_version: 3,
    name: "One",
    version: "0.1.0",
    permissions: ["storage"],
  });
  writeJson(join(root, "apps/one/webstore.json"), {
    publisherId: "publisher-1",
    itemId,
  });
  write(
    join(root, "apps/one/assets/chrome-web-store/description.en.md"),
    "# One\n\n## Short description\n\nOrganize your work.\n\n## Detailed description\n\nArrange your existing browser windows.\n",
  );
  write(
    join(root, "apps/one/build.mjs"),
    'import fs from "node:fs";fs.mkdirSync("dist",{recursive:true});fs.copyFileSync("manifest.json","dist/manifest.json");',
  );
  writeJson(join(root, "package-lock.json"), {
    lockfileVersion: 3,
    packages: {
      "": { name: "fixture" },
      "apps/one": { name: "one", version: "0.1.0" },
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
function releasing(root) {
  let count = 0;
  return {
    get count() {
      return count;
    },
    run: (name, bump) => {
      count++;
      return release(name, bump, { root, validate: () => {} });
    },
  };
}
async function consume(options) {
  const chunks = [];
  for await (const chunk of options.body) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  assert.equal(bytes.subarray(0, 2).toString(), "PK");
  assert.equal(Number(options.headers["Content-Length"]), bytes.length);
}

test("missing configuration or credentials cannot create a release or upload", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  let requests = 0;
  const fetchImpl = async () => {
    requests++;
    throw Error("unexpected");
  };
  await assert.rejects(
    publishDraft("one", {
      root,
      env: {},
      fetchImpl,
      releaseImpl: releases.run,
    }),
    /credentials|CWS_ACCESS_TOKEN/,
  );
  rmSync(join(root, "apps/one/webstore.json"));
  await assert.rejects(
    publishDraft("one", { root, env, fetchImpl, releaseImpl: releases.run }),
    /--setup/,
  );
  assert.equal(requests, 0);
  assert.equal(releases.count, 0);
});
test("preflight refreshes OAuth credentials and validates access without releasing", async (t) => {
  const root = fixture(t),
    releases = releasing(root),
    urls = [];
  const result = await publishDraft("one", {
    root,
    env: {
      CWS_CLIENT_ID: "client",
      CWS_CLIENT_SECRET: "local-secret",
      CWS_REFRESH_TOKEN: "refresh-secret",
    },
    releaseImpl: releases.run,
    preflightOnly: true,
    fetchImpl: async (url, options) => {
      urls.push(url);
      if (url.includes("oauth2")) {
        assert.equal(options.body.get("grant_type"), "refresh_token");
        return reply({ access_token: "refreshed-token" });
      }
      assert.equal(options.headers.Authorization, "Bearer refreshed-token");
      return reply({ name: resource, itemId });
    },
  });
  assert.equal(result.state, "PREFLIGHT");
  assert.equal(releases.count, 0);
  assert.equal(urls.length, 2);
  assert.ok(!existsSync(join(root, ".artifacts/webstore/one.json")));
});
test("authentication failure happens before a local version bump", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  await assert.rejects(
    publishDraft("one", {
      root,
      env,
      releaseImpl: releases.run,
      fetchImpl: async () =>
        reply({ error: { message: "Unauthenticated" } }, 401),
    }),
    /HTTP 401/,
  );
  assert.equal(releases.count, 0);
  assert.equal(json(join(root, "apps/one/package.json")).version, "0.1.0");
});
test("publish makes one patch release and only uploads a draft package", async (t) => {
  const root = fixture(t),
    releases = releasing(root),
    requests = [];
  const result = await publishDraft("one", {
    root,
    env,
    releaseImpl: releases.run,
    fetchImpl: async (url, options) => {
      requests.push([url, options.method]);
      if (url.endsWith(":fetchStatus"))
        return reply({ name: resource, itemId });
      assert.equal(
        url,
        `https://chromewebstore.googleapis.com/upload/v2/${resource}:upload`,
      );
      assert.equal(options.method, "POST");
      await consume(options);
      return reply({
        name: resource,
        itemId,
        crxVersion: "0.1.1",
        uploadState: "SUCCEEDED",
      });
    },
  });
  assert.equal(result.version, "0.1.1");
  assert.equal(result.state, "SUCCEEDED");
  assert.equal(releases.count, 1);
  assert.equal(result.listing.state, "PENDING_DASHBOARD_UPDATE");
  const handoff = json(join(root, ".artifacts/webstore/one-listing.json"));
  assert.equal(handoff.itemId, itemId);
  assert.equal(handoff.version, "0.1.1");
  assert.equal(handoff.shortDescription, "Organize your work.");
  assert.equal(
    handoff.detailedDescription,
    "Arrange your existing browser windows.",
  );
  assert.equal(handoff.state, "PENDING_DASHBOARD_UPDATE");
  assert.equal(result.listing.sourceSha256, handoff.sourceSha256);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(([url]) => !url.endsWith(":publish")));
  assert.equal(git(root, ["status", "--porcelain"]), "");
  assert.ok(
    !readFileSync(join(root, ".artifacts/webstore/one.json"), "utf8").includes(
      env.CWS_ACCESS_TOKEN,
    ),
  );
});
test("upload failure keeps its release, redacts secrets, and retries the same ZIP", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  let fail = true,
    uploads = 0;
  const fetchImpl = async (url, options) => {
    if (url.endsWith(":fetchStatus")) return reply({ name: resource });
    uploads++;
    await consume(options);
    return fail
      ? reply({ error: { message: `Rejected ${env.CWS_ACCESS_TOKEN}` } }, 400)
      : reply({
          name: resource,
          itemId,
          crxVersion: "0.1.1",
          uploadState: "SUCCEEDED",
        });
  };
  await assert.rejects(
    publishDraft("one", { root, env, releaseImpl: releases.run, fetchImpl }),
    (error) =>
      error.message.includes("[redacted]") &&
      !error.message.includes(env.CWS_ACCESS_TOKEN),
  );
  assert.equal(json(join(root, "apps/one/package.json")).version, "0.1.1");
  assert.equal(git(root, ["tag", "--list", "one/v0.1.1"]), "one/v0.1.1");
  assert.ok(
    !readFileSync(join(root, ".artifacts/webstore/one.json"), "utf8").includes(
      env.CWS_ACCESS_TOKEN,
    ),
  );
  fail = false;
  const result = await publishDraft("one", {
    root,
    env,
    releaseImpl: releases.run,
    fetchImpl,
    resume: true,
  });
  assert.equal(result.version, "0.1.1");
  assert.equal(releases.count, 1);
  assert.equal(uploads, 2);
});
test("asynchronous upload success is polled without a review submission", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  let gets = 0,
    waits = 0;
  const result = await publishDraft("one", {
    root,
    env,
    releaseImpl: releases.run,
    wait: async () => waits++,
    fetchImpl: async (url, options) => {
      if (url.endsWith(":fetchStatus"))
        return reply({
          name: resource,
          ...(++gets === 1
            ? {}
            : { lastAsyncUploadState: gets < 3 ? "IN_PROGRESS" : "SUCCEEDED" }),
        });
      await consume(options);
      return reply({ name: resource, uploadState: "IN_PROGRESS" });
    },
  }).catch((error) => {
    throw error;
  });
  assert.equal(result.state, "SUCCEEDED");
  assert.equal(waits, 2);
});
test("processing timeout can resume status polling without uploading or bumping again", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  let preflight = true,
    completed = false,
    uploads = 0;
  const fetchImpl = async (url, options) => {
    if (url.endsWith(":fetchStatus")) {
      if (preflight) {
        preflight = false;
        return reply({ name: resource });
      }
      return reply({
        name: resource,
        lastAsyncUploadState: completed ? "SUCCEEDED" : "IN_PROGRESS",
      });
    }
    uploads++;
    await consume(options);
    return reply({ name: resource, uploadState: "IN_PROGRESS" });
  };
  await assert.rejects(
    publishDraft("one", {
      root,
      env,
      releaseImpl: releases.run,
      fetchImpl,
      pollLimit: 1,
      wait: async () => {},
    }),
    /still processing/,
  );
  assert.equal(
    json(join(root, ".artifacts/webstore/one.json")).state,
    "PROCESSING",
  );
  completed = true;
  const result = await publishDraft("one", {
    root,
    env,
    releaseImpl: releases.run,
    fetchImpl,
    resume: true,
    wait: async () => {},
  });
  assert.equal(result.state, "SUCCEEDED");
  assert.equal(releases.count, 1);
  assert.equal(uploads, 1);
});
test("an unrelated pending upload prevents a release", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  await assert.rejects(
    publishDraft("one", {
      root,
      env,
      releaseImpl: releases.run,
      fetchImpl: async () =>
        reply({ name: resource, lastAsyncUploadState: "IN_PROGRESS" }),
    }),
    /still processing/,
  );
  assert.equal(releases.count, 0);
});
test("changelog shows the current entry and relevant pending changes without writes", (t) => {
  const root = fixture(t);
  write(
    join(root, "apps/one/CHANGELOG.md"),
    "# Changelog\n\n## [0.1.0] - 2026-11-29\n\n- Current feature.\n\n## [0.0.9]\n\n- Older feature.\n",
  );
  git(root, ["add", "."]);
  git(root, ["commit", "-m", "Improvement: Update the selected app"]);
  const before = git(root, ["status", "--porcelain"]),
    text = currentChangelog("one", { root });
  assert.match(text, /Current feature/);
  assert.doesNotMatch(text, /Older feature/);
  assert.match(text, /Unreleased commits/);
  assert.match(currentChangelog("one", { root, all: true }), /Older feature/);
  assert.equal(git(root, ["status", "--porcelain"]), before);
});

test("missing or invalid descriptions prevent release and upload", async (t) => {
  const root = fixture(t),
    releases = releasing(root);
  const file = join(root, "apps/one/assets/chrome-web-store/description.en.md");
  let uploads = 0;
  const fetchImpl = async (url) => {
    if (!url.endsWith(":fetchStatus")) uploads++;
    return reply({ name: resource });
  };
  for (const content of [
    null,
    "# One\n\n## Short description\n\n" +
      "x".repeat(133) +
      "\n\n## Detailed description\n\nDetails.",
    "# One\n\n## Short description\n\nShort.\n\n## Detailed description\n\nTODO",
  ]) {
    if (content === null) rmSync(file);
    else write(file, content);
    await assert.rejects(
      publishDraft("one", { root, env, fetchImpl, releaseImpl: releases.run }),
      /Prepare a complete English store description/,
    );
  }
  assert.equal(releases.count, 0);
  assert.equal(uploads, 0);
  assert.ok(!existsSync(join(root, ".artifacts/webstore/one.json")));
});
