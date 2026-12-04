import test from "node:test";
import assert from "node:assert/strict";

test("worker persists preferences and routes bookmark opening through Chrome APIs", async () => {
  const listeners = {};
  const calls = [];
  let stored = { bookmarkPreferences: { displayMode: "sidepanel" } };
  let popup = "src/popup/index.html";
  let openPanelOnActionClick = false;
  let activeTabs = [{ id: 42, splitViewId: -1 }];
  let createError;
  let removeError;

  globalThis.chrome = {
    runtime: {
      getURL: (path) => `chrome-extension://test/${path}`,
      onInstalled: { addListener: (listener) => (listeners.installed = listener) },
      onStartup: { addListener: (listener) => (listeners.startup = listener) },
      onMessage: { addListener: (listener) => (listeners.message = listener) },
    },
    storage: {
      local: {
        get: async (key) => ({ [key]: stored[key] }),
        set: async (patch) => {
          Object.assign(stored, patch);
          calls.push(["storage.set", patch]);
        },
      },
    },
    action: {
      getPopup: async () => popup ? `chrome-extension://test/${popup}` : "",
      setPopup: async (options) => {
        popup = options.popup;
        calls.push(["action.setPopup", options]);
      },
      openPopup: async (options) => calls.push(["action.openPopup", options]),
    },
    sidePanel: {
      getPanelBehavior: async () => ({ openPanelOnActionClick }),
      setPanelBehavior: async (options) => {
        openPanelOnActionClick = options.openPanelOnActionClick;
        calls.push(["sidePanel.setPanelBehavior", options]);
      },
      close: async (options) => calls.push(["sidePanel.close", options]),
    },
    tabs: {
      create: async (options) => {
        calls.push(["tabs.create", options]);
        if (createError) throw createError;
      },
      createSplit: async () => {},
      remove: async (tabId) => {
        calls.push(["tabs.remove", tabId]);
        if (removeError) throw removeError;
      },
      query: async (options) => {
        calls.push(["tabs.query", options]);
        return activeTabs;
      },
      update: async (...args) => {
        calls.push(["tabs.update", ...args]);
      },
    },
    windows: { WINDOW_ID_CURRENT: -2 },
  };

  await import("../src/background.ts");
  assert.ok(listeners.installed);
  assert.ok(listeners.startup);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(popup, "");
  assert.equal(openPanelOnActionClick, true);
  calls.length = 0;
  listeners.startup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, []);

  let response;
  assert.equal(
    listeners.message(
      {
        type: "bookmark:save-preferences",
        patch: { openInNewTab: false, expandedFolderIds: ["folder-1"] },
      },
      {},
      (value) => (response = value),
    ),
    true,
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(response.ok, true);
  assert.equal(stored.bookmarkPreferences.openInNewTab, false);
  assert.deepEqual(stored.bookmarkPreferences.expandedFolderIds, ["folder-1"]);

  response = undefined;
  listeners.message(
    {
      type: "bookmark:open-url",
      url: "https://example.com/",
      openInNewTab: true,
    },
    {},
    (value) => (response = value),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(response, { ok: true });
  assert.ok(calls.some(([name, options]) =>
    name === "tabs.create" && options.url === "https://example.com/",
  ));

  response = undefined;
  listeners.message(
    {
      type: "bookmark:open-url",
      url: "https://current.example/",
      openInNewTab: false,
    },
    {},
    (value) => (response = value),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(response, { ok: true });
  assert.ok(calls.some(([name, options]) =>
    name === "tabs.update" && options.url === "https://current.example/",
  ));

  calls.length = 0;
  response = undefined;
  assert.equal(listeners.message(
    { type: "bookmark:open-split", url: "https://split.example/", windowId: 7 },
    {},
    (value) => (response = value),
  ), true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(response, { ok: true });
  assert.deepEqual(calls, [
    ["tabs.query", { active: true, windowId: 7 }],
    ["tabs.create", { url: "https://split.example/", windowId: 7, splitWithTabId: 42 }],
  ]);
  assert.equal(stored.bookmarkPreferences.openInNewTab, false);

  const requestSplit = async (url = "https://split.example/") => {
    let result;
    calls.length = 0;
    listeners.message(
      { type: "bookmark:open-split", url, windowId: 7 },
      {},
      (value) => (result = value),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    return result;
  };
  activeTabs = [{ id: 42, splitViewId: 0 }];
  assert.deepEqual(await requestSplit("https://replacement.example/"), { ok: true });
  assert.deepEqual(calls, [
    ["tabs.query", { active: true, windowId: 7 }],
    ["tabs.create", { url: "https://replacement.example/", windowId: 7, active: true }],
    ["tabs.remove", 42],
  ]);
  assert.equal(stored.bookmarkPreferences.openInNewTab, false);

  const originalError = console.error;
  console.error = () => {};
  try {
    delete chrome.tabs.createSplit;
    assert.equal((await requestSplit()).ok, false);
    assert.deepEqual(calls, []);
    chrome.tabs.createSplit = async () => {};
    assert.equal((await requestSplit("javascript:alert(1)")).ok, false);
    assert.deepEqual(calls, []);
    activeTabs = [];
    assert.equal((await requestSplit()).ok, false);
    assert.deepEqual(calls, [["tabs.query", { active: true, windowId: 7 }]]);
    activeTabs = [{ id: 42, splitViewId: 0 }];
    createError = new Error("Could not create tab");
    let failed = await requestSplit();
    assert.equal(failed.ok, false);
    assert.equal(failed.error, "Could not create tab");
    assert.deepEqual(calls, [
      ["tabs.query", { active: true, windowId: 7 }],
      ["tabs.create", { url: "https://split.example/", windowId: 7, active: true }],
    ]);
    createError = undefined;
    removeError = new Error("Could not remove tab");
    failed = await requestSplit();
    assert.equal(failed.ok, false);
    assert.equal(failed.code, "close-split-tab-failed");
    assert.deepEqual(calls, [
      ["tabs.query", { active: true, windowId: 7 }],
      ["tabs.create", { url: "https://split.example/", windowId: 7, active: true }],
      ["tabs.remove", 42],
    ]);
    removeError = undefined;
    activeTabs = [{ id: 42, splitViewId: -1 }];
    createError = new Error("Could not create split");
    failed = await requestSplit();
    assert.equal(failed.ok, false);
    assert.equal(failed.error, "Could not create split");
    createError = undefined;
  } finally {
    console.error = originalError;
  }
  assert.equal(listeners.message(
    { type: "bookmark:open-split", url: "https://example.com/", windowId: -1 },
    {},
    () => {},
  ), undefined);

  response = undefined;
  listeners.message(
    { type: "bookmark:set-display-mode", mode: "sidepanel" },
    {},
    (value) => (response = value),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(response.ok, true);
  assert.equal(stored.bookmarkPreferences.displayMode, "sidepanel");
  assert.equal(openPanelOnActionClick, true);

  calls.length = 0;
  response = undefined;
  assert.equal(listeners.message(
    { type: "bookmark:open-popup", windowId: 7 },
    {},
    (value) => (response = value),
  ), true);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(response, { ok: true });
  assert.equal(stored.bookmarkPreferences.displayMode, "popup");
  assert.equal(popup, "src/popup/index.html");
  assert.equal(openPanelOnActionClick, false);
  assert.deepEqual(calls.slice(-2), [
    ["sidePanel.close", { windowId: 7 }],
    ["action.openPopup", { windowId: 7 }],
  ]);

  calls.length = 0;
  listeners.startup();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(calls, []);
});
