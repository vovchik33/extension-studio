import { applyViewMode, restoreViewMode } from "./utils/viewMode";
import type { SyncedRecord } from "./types";
import { newerRecord } from "./utils/learning";
const alarm = "flush-vocabulary-progress";
type Records = Record<string, SyncedRecord>;
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job);
  queue = next.catch(console.error);
  return next;
}
function isRecord(value: unknown): value is SyncedRecord {
  if (!value || typeof value !== "object") return false;
  const r = value as SyncedRecord;
  return (
    Number.isFinite(r.updatedAt) &&
    (r.kind === "position"
      ? typeof r.cardId === "string"
      : r.kind === "progress" &&
        ["practiced", "needed-help"].includes(r.outcome))
  );
}
async function mergeRemote() {
  const [remote, local] = await Promise.all([
    chrome.storage.sync.get(null),
    chrome.storage.local.get("records"),
  ]);
  const records: Records = local.records || {};
  for (const [key, value] of Object.entries(remote))
    if (
      (key.startsWith("progress:") || key.startsWith("position:")) &&
      isRecord(value)
    )
      records[key] = newerRecord(records[key], value);
  await chrome.storage.local.set({ records });
  return records;
}
async function flush() {
  const local = await chrome.storage.local.get(["pending", "lastFlush"]);
  const pending: Records = local.pending || {};
  if (!Object.keys(pending).length) return;
  try {
    const remote = await chrome.storage.sync.get(Object.keys(pending));
    const merged: Records = {};
    for (const [key, value] of Object.entries(pending))
      merged[key] = isRecord(remote[key])
        ? newerRecord(remote[key], value)
        : value;
    await chrome.storage.sync.set(merged);
    await chrome.storage.local.set({
      pending: {},
      lastFlush: Date.now(),
      syncError: "",
    });
    await mergeRemote();
  } catch (error) {
    await chrome.storage.local.set({
      syncError:
        error instanceof Error
          ? error.message
          : "Progress could not be synced.",
    });
  }
}
async function ensureAlarm() {
  if (!(await chrome.alarms.get(alarm)))
    await chrome.alarms.create(alarm, { periodInMinutes: 0.5 });
}
chrome.runtime.onInstalled.addListener(() => {
  restoreViewMode().catch(console.error);
  enqueue(async () => {
    await ensureAlarm();
    await mergeRemote();
    await flush();
  }).catch(console.error);
});
chrome.runtime.onStartup.addListener(() => {
  restoreViewMode().catch(console.error);
  enqueue(async () => {
    await ensureAlarm();
    await mergeRemote();
    await flush();
  }).catch(console.error);
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === alarm) enqueue(flush).catch(console.error);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.viewMode)
    applyViewMode(
      changes.viewMode.newValue === "sidepanel" ? "sidepanel" : "popup",
    ).catch(console.error);
  if (
    area === "sync" &&
    Object.keys(changes).some(
      (k) => k.startsWith("progress:") || k.startsWith("position:"),
    )
  )
    enqueue(mergeRemote).catch(console.error);
});
chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message.type !== "get-progress" && message.type !== "save-progress")
    return;
  enqueue(async () => {
    await ensureAlarm();
    if (message.type === "get-progress")
      return { ok: true, records: await mergeRemote() };
    const changes = message.records as Records;
    if (
      !changes ||
      Object.entries(changes).some(
        ([key, value]) =>
          !(key.startsWith("progress:") || key.startsWith("position:")) ||
          !isRecord(value),
      )
    )
      throw new Error("Invalid progress data.");
    const local = await chrome.storage.local.get([
      "records",
      "pending",
      "lastFlush",
    ]);
    const records: Records = local.records || {};
    const pending: Records = local.pending || {};
    for (const [key, value] of Object.entries(changes)) {
      records[key] = newerRecord(records[key], value);
      pending[key] = newerRecord(pending[key], value);
    }
    await chrome.storage.local.set({ records, pending });
    if (Date.now() - (local.lastFlush || 0) >= 30000) await flush();
    return { ok: true };
  })
    .then(reply)
    .catch((error) => reply({ ok: false, error: error.message }));
  return true;
});
