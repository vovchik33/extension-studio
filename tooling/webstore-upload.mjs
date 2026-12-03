import {
  createReadStream,
  existsSync,
  readFileSync,
  statSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { ROOT, app, json, writeJson, git, run } from "./lib.mjs";
import { release } from "./release.mjs";
import { draftListing } from "./webstore-listing.mjs";

const API = "https://chromewebstore.googleapis.com";
const OAUTH = "https://oauth2.googleapis.com/token";
const pendingStates = ["READY", "UPLOADING", "PROCESSING", "FAILED"];
async function hash(path) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(path)) digest.update(chunk);
  return digest.digest("hex");
}
function redact(message, secrets) {
  for (const secret of secrets.filter(Boolean))
    message = message.split(secret).join("[redacted]");
  return message;
}
function secrets(env) {
  return [env.CWS_ACCESS_TOKEN, env.CWS_CLIENT_SECRET, env.CWS_REFRESH_TOKEN];
}
async function responseJson(response, label, secretValues) {
  let body;
  try {
    body = await response.json();
  } catch {
    throw Error(`${label}: invalid JSON response (HTTP ${response.status}).`);
  }
  if (!response.ok)
    throw Error(
      redact(
        `${label}: HTTP ${response.status}${body.error?.message ? ": " + body.error.message : ""}`,
        secretValues,
      ),
    );
  return body;
}
export function storeConfig(name, { root = ROOT, setup = false } = {}) {
  const project = app(root, name),
    file = join(project.path, "webstore.json");
  if (setup) {
    if (existsSync(file))
      throw Error("Web Store configuration already exists: " + file);
    writeJson(file, {
      publisherId: "",
      itemId: "",
      homepage: "",
      officialPage: "",
      supportPage: "",
      videoUrl: "",
    });
    return { file };
  }
  if (!existsSync(file))
    throw Error(
      `Configure ${file} first: npm run ext:publish -- ${name} --setup`,
    );
  const config = json(file);
  if (
    typeof config.publisherId !== "string" ||
    !/^\w[\w-]{0,199}$/.test(config.publisherId) ||
    typeof config.itemId !== "string" ||
    !/^\w{32}$/.test(config.itemId) ||
    !/^[a-p]{32}$/.test(config.itemId)
  )
    throw Error(
      "Set a publisherId and a real 32-character Web Store itemId in " +
        file +
        ". Create the first store item in the Developer Dashboard.",
    );
  return {
    ...config,
    resource: `publishers/${config.publisherId}/items/${config.itemId}`,
    file,
  };
}
export async function accessToken(env = process.env, fetchImpl = fetch) {
  if (env.CWS_ACCESS_TOKEN) return env.CWS_ACCESS_TOKEN;
  if (!env.CWS_CLIENT_ID || !env.CWS_CLIENT_SECRET || !env.CWS_REFRESH_TOKEN)
    throw Error(
      "Set CWS_ACCESS_TOKEN, or CWS_CLIENT_ID + CWS_CLIENT_SECRET + CWS_REFRESH_TOKEN in the local root .env. Never use VITE_ for these credentials.",
    );
  let response;
  try {
    response = await fetchImpl(OAUTH, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: env.CWS_CLIENT_ID,
        client_secret: env.CWS_CLIENT_SECRET,
        refresh_token: env.CWS_REFRESH_TOKEN,
      }),
    });
  } catch {
    throw Error(
      "OAuth token request failed. Check network access and local credentials.",
    );
  }
  const body = await responseJson(
    response,
    "OAuth token request",
    secrets(env),
  );
  if (typeof body.access_token !== "string" || !body.access_token)
    throw Error("OAuth response did not contain an access token.");
  return body.access_token;
}
function resourceMatches(data, config) {
  if (
    (data.name && data.name !== config.resource) ||
    (data.itemId && data.itemId !== config.itemId)
  )
    throw Error(
      "Web Store response refers to a different item; inspect the Developer Dashboard.",
    );
}
async function status(config, token, fetchImpl, secretValues) {
  const response = await fetchImpl(`${API}/v2/${config.resource}:fetchStatus`, {
    method: "GET",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await responseJson(response, "Web Store status", secretValues);
  resourceMatches(data, config);
  return data;
}
async function verifyArchive(name, version, zip, root) {
  const relative = `apps/${name}/releases/${name}_v${version}.zip`,
    tag = `${name}/v${version}`;
  if (!existsSync(zip)) throw Error("The local release ZIP is missing: " + zip);
  const digest = await hash(zip),
    pointer = git(root, ["show", `${tag}:${relative}`]);
  if (!pointer.includes(`oid sha256:${digest}\n`))
    throw Error(
      "ZIP does not match the tagged Git LFS release. Restore the release archive before uploading.",
    );
  const manifest = JSON.parse(
    run("unzip", ["-p", zip, "manifest.json"], root, { capture: true }),
  );
  if (manifest.version !== version)
    throw Error("ZIP manifest version differs from the local release.");
  return digest;
}
export async function publishDraft(
  name,
  {
    root = ROOT,
    env = process.env,
    fetchImpl = fetch,
    releaseImpl = release,
    resume = false,
    preflightOnly = false,
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    pollLimit = 30,
  } = {},
) {
  const project = app(root, name),
    config = storeConfig(name, { root });
  const token = await accessToken(env, fetchImpl),
    secretValues = [...secrets(env), token];
  // Authenticate and resolve the item before creating a local version commit.
  const initial = await status(config, token, fetchImpl, secretValues);
  if (preflightOnly) {
    console.log(
      `Web Store access verified for ${name}; no release or upload performed.`,
    );
    return { state: "PREFLIGHT", itemId: config.itemId };
  }
  const listing = draftListing(name, { root });
  if (git(root, ["status", "--porcelain"]))
    throw Error("Working tree must be clean before a draft upload.");
  const dir = join(root, ".artifacts/webstore"),
    receiptFile = join(dir, name + ".json"),
    lock = join(dir, name + ".lock");
  mkdirSync(dir, { recursive: true });
  try {
    mkdirSync(lock);
  } catch (error) {
    if (error.code === "EEXIST")
      throw Error("Another draft upload is running for " + name);
    throw error;
  }
  let receipt;
  try {
    const previous = existsSync(receiptFile) ? json(receiptFile) : null;
    const pending = previous && pendingStates.includes(previous.state);
    if (
      pending &&
      (previous.itemId !== config.itemId ||
        previous.publisherId !== config.publisherId)
    )
      throw Error(
        "The pending upload belongs to another Web Store configuration. Reconcile that draft before changing the target.",
      );
    if (
      initial.lastAsyncUploadState === "IN_PROGRESS" &&
      (!pending || previous.state !== "PROCESSING")
    )
      throw Error(
        "The store is still processing another upload. Wait before starting a release.",
      );
    if (resume && !pending)
      throw Error("There is no pending draft upload to resume.");
    const current = json(join(project.path, "package.json")).version;
    if (pending) {
      if (previous.version !== current)
        throw Error(
          "The pending upload version differs from the app version; inspect the recorded receipt before releasing again.",
        );
      receipt = previous;
      console.log(`Resuming draft upload for ${name} v${receipt.version}.`);
    } else {
      const result = releaseImpl(name, "patch", { root });
      receipt = {
        app: name,
        publisherId: config.publisherId,
        itemId: config.itemId,
        version: result.version,
        state: "READY",
      };
    }
    const zip = join(
        project.path,
        "releases",
        `${name}_v${receipt.version}.zip`,
      ),
      digest = await verifyArchive(name, receipt.version, zip, root);
    if (receipt.sha256 && receipt.sha256 !== digest)
      throw Error(
        "The pending release ZIP changed; refusing to upload different bytes.",
      );
    receipt.listing = listing;
    writeJson(join(dir, name + "-listing.json"), {
      app: name,
      publisherId: config.publisherId,
      itemId: config.itemId,
      version: receipt.version,
      ...listing,
    });
    receipt.sha256 = digest;
    receipt.updatedAt = new Date().toISOString();
    writeJson(receiptFile, receipt);
    let state = initial.lastAsyncUploadState;
    if (receipt.state !== "PROCESSING") {
      receipt.state = "UPLOADING";
      delete receipt.error;
      writeJson(receiptFile, receipt);
      const size = statSync(zip).size;
      if (size > 2_000_000_000)
        throw Error("Release ZIP exceeds the 2 GB upload limit.");
      const body = createReadStream(zip);
      let response;
      try {
        response = await fetchImpl(
          `${API}/upload/v2/${config.resource}:upload`,
          {
            method: "POST",
            redirect: "error",
            signal: AbortSignal.timeout(120000),
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/zip",
              "Content-Length": String(size),
            },
            body,
            duplex: "half",
          },
        );
      } finally {
        body.destroy();
      }
      const uploaded = await responseJson(
        response,
        "Web Store draft upload",
        secretValues,
      );
      resourceMatches(uploaded, config);
      if (uploaded.crxVersion && uploaded.crxVersion !== receipt.version)
        throw Error("Web Store reported a different uploaded version.");
      state = uploaded.uploadState;
      if (state === "UPLOAD_IN_PROGRESS") state = "IN_PROGRESS";
      receipt.state =
        state === "IN_PROGRESS"
          ? "PROCESSING"
          : state === "SUCCEEDED"
            ? "SUCCEEDED"
            : "FAILED";
      writeJson(receiptFile, receipt);
    }
    let polls = 0;
    while (state === "IN_PROGRESS" && polls++ < pollLimit) {
      await wait(2000);
      const data = await status(config, token, fetchImpl, secretValues);
      state = data.lastAsyncUploadState;
    }
    if (state !== "SUCCEEDED") {
      if (state !== "IN_PROGRESS") receipt.state = "FAILED";
      throw Error(
        state === "IN_PROGRESS"
          ? "Draft upload is still processing. Rerun ext:publish with --resume to continue without another version bump."
          : `Draft upload did not succeed (${state ?? "missing upload state"}). Inspect the Developer Dashboard and rerun with --resume.`,
      );
    }
    receipt.state = "SUCCEEDED";
    delete receipt.error;
    receipt.updatedAt = new Date().toISOString();
    writeJson(receiptFile, receipt);
    console.log(
      `Uploaded ${name} v${receipt.version} to the Web Store draft. It was not submitted for review.`,
    );
    console.log(
      `Description update pending: copy the English text from ${join(dir, name + "-listing.json")} into this item’s Store listing in the Developer Dashboard and save the draft. The API upload did not change listing text.`,
    );
    return { ...receipt, zip };
  } catch (error) {
    const message = redact(String(error.message), secretValues);
    if (receipt) {
      if (receipt.state !== "PROCESSING") receipt.state = "FAILED";
      receipt.error = message;
      receipt.updatedAt = new Date().toISOString();
      writeJson(receiptFile, receipt);
    }
    throw Error(message);
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}
