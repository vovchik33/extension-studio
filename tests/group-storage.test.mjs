import test from "node:test";
import assert from "node:assert/strict";
import { source, mockChrome } from "./source.mjs";

const { DEFAULT_GROUPS } = await source("data/defaultGroups.ts");
const { encodeDomainGroups, decodeDomainGroups } = await source("utils/groupChanges.ts");
const { getStorageData, setStorageData, migrateDomainGroups } = await source("utils/storage.ts");
const { getEffectiveDomainGroups, applyGroupFormChanges, exportGroupsForBackup, cloneDefaultGroups } = await source("utils/defaultGroupsPolicy.ts");
const empty = () => ({ version: 1, added: [], changed: {}, removed: [] });
const custom = { id: "user-projects", name: "Projects", domains: ["project.example"], tags: ["work"], color: "#ffffff", active: true };
const legacyIds = new Set(["group-ai", "group-design", "group-dev", "group-cloud", "group-finance", "group-google", "group-media", "group-productivity", "group-travel"]);
const legacyDefaults = () => cloneDefaultGroups().filter((group) => legacyIds.has(group.id));

test("untouched defaults occupy only an empty changes record", async () => {
  const mock = mockChrome();
  await migrateDomainGroups();
  assert.deepEqual(mock.data.domainGroups, empty());
  assert.deepEqual(await getStorageData("domainGroups", []), DEFAULT_GROUPS);
  assert.deepEqual(encodeDomainGroups(cloneDefaultGroups()), empty());
  assert(Buffer.byteLength(JSON.stringify(mock.data.domainGroups)) < 100);
  assert(!JSON.stringify(mock.data.domainGroups).includes("diia.gov.ua"));
});

test("preset edits store only added/removed domains and tags plus changed scalar fields", () => {
  const groups = cloneDefaultGroups();
  const original = structuredClone(groups[0]);
  Object.assign(groups[0], {
    name: "My AI", active: false, color: undefined,
    domains: [...original.domains.slice(1), "private.example"],
    tags: [...original.tags.slice(1), "custom"],
  });
  groups.push(structuredClone(custom));
  const compact = encodeDomainGroups(groups);
  assert.deepEqual(compact.changed[original.id], {
    name: "My AI", active: false, color: null,
    domains: { added: ["private.example"], removed: [original.domains[0]] },
    tags: { added: ["custom"], removed: [original.tags[0]] },
  });
  assert.deepEqual(compact.added, [custom]);
  assert.equal(Object.keys(compact.changed).length, 1);
  const resolved = decodeDomainGroups(JSON.parse(JSON.stringify(compact)));
  assert.deepEqual(resolved, groups);
});

test("group deletions, Delete All and Reset survive writes and migration", async () => {
  const mock = mockChrome();
  const removedId = DEFAULT_GROUPS[0].id;
  await setStorageData("domainGroups", cloneDefaultGroups().filter((group) => group.id !== removedId));
  assert.deepEqual(mock.data.domainGroups.removed, [removedId]);
  await migrateDomainGroups();
  assert(!(await getStorageData("domainGroups", [])).some((group) => group.id === removedId));
  await setStorageData("domainGroups", []);
  await migrateDomainGroups();
  assert.deepEqual(await getStorageData("domainGroups", []), []);
  assert.equal(mock.data.domainGroups.removed.length, DEFAULT_GROUPS.length);
  await setStorageData("domainGroups", cloneDefaultGroups());
  assert.deepEqual(mock.data.domainGroups, empty());
});

test("legacy migration preserves old preset deletions, edits, additions and unrelated data", async () => {
  const old = legacyDefaults().filter((group) => group.id !== "group-google");
  old[0].domains.splice(0, 1);
  old[0].domains.push("my-ai.example");
  old[0].name = "My AI";
  old[0].active = false;
  old.push(structuredClone(custom));
  const mock = mockChrome({ domainGroups: old, defaultGroupsEnabled: false, favorite_tabs: [{ url: "https://example.com" }], uiPreferences: { language: "pl" } });
  const untouched = structuredClone(mock.data);
  await migrateDomainGroups();
  const resolved = await getStorageData("domainGroups", []);
  assert.deepEqual(resolved.find((group) => group.id === old[0].id), old[0]);
  assert(!resolved.some((group) => group.id === "group-google"));
  assert.deepEqual(resolved.find((group) => group.id === custom.id), custom);
  for (const id of ["group-shopping", "group-jobs", "group-property", "group-government"]) assert(resolved.some((group) => group.id === id), id);
  assert.deepEqual(mock.data.domainGroups.removed, ["group-google"]);
  for (const key of ["defaultGroupsEnabled", "favorite_tabs", "uiPreferences"]) assert.deepEqual(mock.data[key], untouched[key]);
  assert(mock.writes.every((write) => write.area === "sync" && Object.keys(write.patch).every((key) => key === "domainGroups")));
  const count = mock.writes.length;
  await migrateDomainGroups();
  assert.equal(mock.writes.length, count);
});

test("an intentionally empty legacy snapshot is never reseeded", async () => {
  const mock = mockChrome({ domainGroups: [] });
  await migrateDomainGroups();
  assert.deepEqual(await getStorageData("domainGroups", []), []);
  assert.equal(mock.data.domainGroups.removed.length, DEFAULT_GROUPS.length);
});

test("new shipped presets and domains appear automatically while user removals persist", () => {
  const originalDomains = [...DEFAULT_GROUPS[0].domains];
  const groups = cloneDefaultGroups();
  groups[0].domains.shift();
  const deletedId = groups[1].id;
  groups.splice(1, 1);
  const compact = encodeDomainGroups(groups);
  DEFAULT_GROUPS[0].domains.push("new-default.example");
  DEFAULT_GROUPS.push({ ...custom, id: "future-default", name: "Future default" });
  try {
    const resolved = decodeDomainGroups(compact);
    assert(resolved[0].domains.includes("new-default.example"));
    assert(!resolved[0].domains.includes(originalDomains[0]));
    assert(!resolved.some((group) => group.id === deletedId));
    assert(resolved.some((group) => group.id === "future-default"));
    assert(!JSON.stringify(encodeDomainGroups(resolved)).includes("new-default.example"));
  } finally {
    DEFAULT_GROUPS[0].domains = originalDomains;
    DEFAULT_GROUPS.pop();
  }
});

test("default-off custom domains and tags survive serialization and toggling", () => {
  const groups = cloneDefaultGroups();
  groups[0] = applyGroupFormChanges(groups[0], { name: groups[0].name, active: false, color: groups[0].color, domains: ["off-mode.example"], tags: ["custom"] }, false);
  const resolved = decodeDomainGroups(encodeDomainGroups(groups));
  assert.deepEqual(getEffectiveDomainGroups(resolved, false), getEffectiveDomainGroups(groups, false));
  assert.deepEqual(getEffectiveDomainGroups(resolved, true), getEffectiveDomainGroups(groups, true));
});

test("backups retain complete resolved records without resurrecting deleted groups or fields", async () => {
  mockChrome();
  const groups = cloneDefaultGroups().slice(1);
  groups[0].domains = [];
  groups[0].tags = [];
  groups.push(structuredClone(custom));
  const backup = JSON.parse(JSON.stringify(exportGroupsForBackup(groups)));
  assert.deepEqual(backup, groups);
  await setStorageData("domainGroups", backup);
  assert.deepEqual(await getStorageData("domainGroups", []), groups);
  assert.deepEqual(exportGroupsForBackup([]), []);
});

test("storage change events can resolve compact data for popup and side-panel consumers", async () => {
  const mock = mockChrome();
  const seen = [];
  mock.changed.addListener((changes, area) => {
    if (area === "sync" && changes.domainGroups) seen.push(decodeDomainGroups(changes.domainGroups.newValue));
  });
  const groups = cloneDefaultGroups();
  groups.push(structuredClone(custom));
  await setStorageData("domainGroups", groups);
  assert.deepEqual(seen, [groups]);
  assert.deepEqual(await getStorageData("domainGroups", []), groups);
});

test("migration failures and invalid schema versions leave stored data untouched", async () => {
  const old = legacyDefaults();
  const mock = mockChrome({ domainGroups: old });
  mock.failWrites(true);
  await assert.rejects(migrateDomainGroups(), /Storage write failed/);
  assert.deepEqual(mock.data.domainGroups, old);
  mock.failWrites(false);
  await migrateDomainGroups();
  mock.data.domainGroups = { version: 99, added: [], changed: {}, removed: [] };
  await assert.rejects(migrateDomainGroups(), /Invalid stored/);
  assert.equal(mock.data.domainGroups.version, 99);
  await assert.rejects(setStorageData("domainGroups", [{ id: "broken" }]), /Invalid domain groups/);
  assert.equal(mock.data.domainGroups.version, 99);
});

test("resolved groups and encoded arrays do not mutate bundled defaults", () => {
  const before = structuredClone(DEFAULT_GROUPS);
  const resolved = decodeDomainGroups(empty());
  resolved[0].domains.push("mutated.example");
  resolved[0].tags.push("mutated");
  const compact = encodeDomainGroups([...cloneDefaultGroups(), structuredClone(custom)]);
  compact.added[0].domains.push("also-mutated.example");
  assert.deepEqual(DEFAULT_GROUPS, before);
  assert.deepEqual(custom.domains, ["project.example"]);
});

test("the worker migrates on update and keeps Delete All empty on another update", async () => {
  const mock = mockChrome({ domainGroups: legacyDefaults(), defaultGroupsEnabled: false, syncCode: "my-code" });
  await source("background.ts", true);
  await chrome.runtime.onInstalled.listeners[0]({ reason: "update", previousVersion: "2.0.8" });
  assert.deepEqual(mock.data.domainGroups, empty());
  assert.equal(mock.data.defaultGroupsEnabled, false);
  assert.equal(mock.data.syncCode, "my-code");
  assert.equal(mock.local.updateNotice.previousVersion, "2.0.8");
  await setStorageData("domainGroups", []);
  await chrome.runtime.onInstalled.listeners[0]({ reason: "update", previousVersion: "2.0.9" });
  assert.deepEqual(await getStorageData("domainGroups", []), []);
});

test("a newly shipped preset ID cannot overwrite an existing custom group", () => {
  const compact = encodeDomainGroups([...cloneDefaultGroups(), structuredClone(custom)]);
  DEFAULT_GROUPS.push({ id: custom.id, name: "New bundled preset", domains: ["bundled.example"], tags: ["new"], active: false });
  try {
    const resolved = decodeDomainGroups(compact);
    assert.deepEqual(resolved.find((group) => group.id === custom.id), custom);
    assert.equal(resolved.filter((group) => group.id === custom.id).length, 1);
  } finally {
    DEFAULT_GROUPS.pop();
  }
});

test("browser grouping reads reconstructed groups from compact storage", async () => {
  mockChrome({ domainGroups: empty(), defaultGroupsEnabled: true });
  const tabs = [
    { id: 1, windowId: 5, groupId: -1, url: "https://github.com/", title: "GitHub" },
    { id: 2, windowId: 5, groupId: -1, url: "https://example.com/", title: "Example" },
  ];
  const created = [];
  const updated = [];
  chrome.windows = { getLastFocused: async () => ({ id: 5 }) };
  chrome.tabs = {
    query: async (query) => { assert.equal(query.windowId, 5); return tabs; },
    group: async (details) => { created.push(details); return created.length; },
    ungroup: async () => { throw new Error("Ungroup was not needed"); },
  };
  chrome.tabGroups = { TAB_GROUP_ID_NONE: -1, update: async (id, patch) => { updated.push({ id, ...patch }); } };
  const { organizeTabsIntoBrowserGroups } = await source("utils/organizeBrowserTabGroups.ts");
  await organizeTabsIntoBrowserGroups();
  const development = updated.find((group) => group.title === "Development");
  assert(development);
  assert.deepEqual(created[development.id - 1].tabIds, [1]);
  assert.equal(created.length, 2);
});
