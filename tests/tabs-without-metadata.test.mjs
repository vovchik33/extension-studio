import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { source, mockChrome } from "./source.mjs";

const { getGroupTabs, getGroupTabsForWindowMove, getCombinedGroupTabs } = await source("utils/groupTabs.ts");
const { FAVORITE_GROUP, UNKNOWN_GROUP } = await source("utils/specialGroups.ts");
const { organizeTabsIntoBrowserGroups } = await source("utils/organizeBrowserTabGroups.ts");
const { focusGroupInNewWindow } = await source("utils/focusGroupInNewWindow.ts");
const { closeAllTabs } = await source("utils/closeAllTabs.ts");
const { encodeDomainGroups } = await source("utils/groupChanges.ts");

const development = { id: "my-dev", name: "Development", active: true, domains: ["github.com"], tags: [] };
const blank = { id: "my-blank", name: "Blank", active: true, domains: ["about:blank", "chrome://newtab"], tags: [] };
const groups = [FAVORITE_GROUP, development, blank, UNKNOWN_GROUP];
const redacted = { id: 42, windowId: 5, groupId: 7, pinned: false, active: true };

test("release manifest omits tabs access and the unavailable grouping shortcut", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8"));
  assert(!manifest.permissions.includes("tabs"));
  assert(!manifest.permissions.includes("activeTab"));
  for (const key of ["host_permissions", "optional_permissions", "optional_host_permissions", "content_scripts"]) {
    assert.equal((manifest[key] ?? []).length, 0, key);
  }
  assert.equal(manifest.commands["group-tabs"], undefined);
});

test("hidden metadata is Unknown, never a blank tab or URL-based manual match", () => {
  const overrides = { "https://github.com/": development.id };
  assert.deepEqual(getGroupTabs(UNKNOWN_GROUP, [redacted], [], groups, overrides), [redacted]);
  for (const group of [development, blank, FAVORITE_GROUP]) {
    assert.deepEqual(getGroupTabs(group, [redacted], [], groups, overrides), []);
    assert.deepEqual(getGroupTabsForWindowMove(group, [redacted], [], groups, overrides), []);
  }
  const knownBlank = { ...redacted, id: 43, pendingUrl: "about:blank" };
  assert.deepEqual(getGroupTabs(blank, [knownBlank], [], groups, {}), [knownBlank]);
});

test("redacted open tabs retain IDs and saved favorites remain reopenable", () => {
  const favorite = { url: "https://github.com/", title: "Saved GitHub", domain: "github.com", favIconUrl: "", groupId: development.id };
  const before = structuredClone(favorite);
  const displayed = getCombinedGroupTabs(UNKNOWN_GROUP, [redacted], [favorite], groups, {});
  assert.equal(displayed.length, 1);
  assert.equal(displayed[0].id, redacted.id);
  assert.equal(displayed[0].title, ""); // UI supplies its translated Tab {id} label.
  assert.equal(displayed[0].url, "");
  assert.equal(displayed[0].isOpen, true);
  assert.equal(displayed[0].isFavorite, false);
  const saved = getCombinedGroupTabs(FAVORITE_GROUP, [redacted], [favorite], groups, {});
  assert.equal(saved[0].url, favorite.url);
  assert.equal(saved[0].title, favorite.title);
  assert.equal(saved[0].isOpen, false);
  assert.deepEqual(favorite, before);
});

test("legacy automatic grouping leaves all redacted Chrome groups untouched", async () => {
  mockChrome({ domainGroups: encodeDomainGroups([development, blank]) });
  chrome.windows = { getLastFocused: async () => ({ id: 5 }) };
  chrome.tabs = {
    query: async () => [redacted],
    group: async () => assert.fail("A redacted tab must not be grouped"),
    ungroup: async () => assert.fail("Existing Chrome groups must remain intact"),
  };
  await organizeTabsIntoBrowserGroups();
});

test("even with some readable metadata, grouping does not modify redacted tabs", async () => {
  mockChrome({ domainGroups: encodeDomainGroups([development, blank]) });
  const readable = { ...redacted, id: 43, url: "https://github.com/" };
  const ungrouped = [];
  const grouped = [];
  chrome.windows = { getLastFocused: async () => ({ id: 5 }) };
  chrome.tabs = {
    query: async () => [redacted, readable],
    group: async ({ tabIds }) => { grouped.push(...tabIds); return 10; },
    ungroup: async (ids) => { ungrouped.push(...ids); },
  };
  chrome.tabGroups = { TAB_GROUP_ID_NONE: -1, update: async () => {} };
  await organizeTabsIntoBrowserGroups();
  assert.deepEqual(grouped, [43]);
  assert.deepEqual(ungrouped, [43]);
});

test("Unknown tabs can still move into a focused window using IDs only", async () => {
  mockChrome({ domainGroups: encodeDomainGroups([development, blank]) });
  const moved = [];
  const other = { ...redacted, id: 43, windowId: 6 };
  const ungrouped = [];
  chrome.tabs = {
    query: async () => [redacted, other],
    get: async (id) => [redacted, other].find((tab) => tab.id === id),
    ungroup: async (ids) => { ungrouped.push(...ids); },
    move: async (id, destination) => { moved.push({ id, ...destination }); },
  };
  chrome.tabGroups = { TAB_GROUP_ID_NONE: -1 };
  chrome.windows = {
    create: async (details) => { assert.equal(details.tabId, redacted.id); return { id: 10 }; },
  };
  await focusGroupInNewWindow(UNKNOWN_GROUP.id, 5);
  assert.deepEqual(ungrouped, [42, 43]);
  assert.deepEqual(moved, [{ id: 43, windowId: 10, index: -1 }]);
});

test("Close All needs only IDs and leaves one replacement tab", async () => {
  mockChrome();
  const removedTabs = [];
  const removedWindows = [];
  const activations = [];
  let remaining = [redacted];
  chrome.windows = { getAll: async () => [{ id: 5, type: "normal" }, { id: 6, type: "normal" }], remove: async (id) => { removedWindows.push(id); } };
  chrome.tabs = {
    query: async () => remaining,
    create: async (details) => { assert.equal(details.windowId, 5); remaining = [...remaining, { id: 99, windowId: 5 }]; return remaining[1]; },
    remove: async (ids) => { removedTabs.push(...(Array.isArray(ids) ? ids : [ids])); remaining = remaining.filter((tab) => !removedTabs.includes(tab.id)); },
    update: async (id, patch) => { activations.push({ id, ...patch }); },
  };
  await closeAllTabs(5);
  assert.deepEqual(removedWindows, [6]);
  assert.deepEqual(removedTabs, [42]);
  assert.deepEqual(remaining.map((tab) => tab.id), [99]);
  assert.deepEqual(activations, [{ id: 99, active: true }]);
});
