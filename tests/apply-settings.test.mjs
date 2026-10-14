import test from "node:test";
import assert from "node:assert/strict";
import { source, mockChrome } from "./helpers.mjs";
const { createDefaultLayoutSettings } = await source("data/defaultLayouts.ts");
const { calculateLayoutSlots } = await source("utils/gridLayout.ts");
test("Apply saves spacing first and arranges windows using those exact edited values", async () => {
  const base = createDefaultLayoutSettings();
  const draft = {
    ...base,
    applyGap: true,
    gap: 14,
    applyMargins: true,
    margins: { ...base.margins, top: 12, left: 22 },
  };
  const mock = mockChrome(base, { defaultLayoutsVersion: 2 });
  const update = chrome.windows.update;
  chrome.windows.update = async (id, patch) => {
    assert.equal(mock.data.layoutSettings.gap, 14);
    assert.equal(mock.data.layoutSettings.margins.left, 22);
    return update(id, patch);
  };
  await source("background.ts", true);
  const result = await mock.message({
    action: "apply-settings",
    base,
    draft,
    fields: ["applyGap", "gap", "applyMargins", "margins.top", "margins.left"],
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.result.settings, draft);
  assert.equal(result.result.arrangement.arrangedCount, 3);
  const slots = calculateLayoutSlots(
    { left: -1200, top: 0, width: 1200, height: 860 },
    draft.layouts.find((layout) => layout.id === draft.selectedLayoutId),
    14,
    draft.margins,
  );
  const bounds = mock.updated.filter((update) => "width" in update);
  assert.deepEqual(
    bounds.sort((a, b) => a.id - b.id).map(({ id, ...rect }) => rect),
    [slots[0], slots[1], slots[0]],
  );
});
test("failed storage writes and conflicting edits cannot move windows", async (t) => {
  t.mock.method(console, "error", () => {});
  const base = createDefaultLayoutSettings();
  const mock = mockChrome(base, { defaultLayoutsVersion: 2 });
  await source("background.ts", true);
  mock.failWrite(true);
  const failed = await mock.message({
    action: "apply-settings",
    base,
    draft: { ...base, gap: 15 },
    fields: ["gap"],
  });
  assert.equal(failed.success, false);
  assert.deepEqual(mock.data.layoutSettings, base);
  assert.equal(mock.updated.length, 0);
  mock.failWrite(false);
  mock.data.layoutSettings.gap = 20;
  const conflict = await mock.message({
    action: "apply-settings",
    base,
    draft: { ...base, gap: 15 },
    fields: ["gap"],
  });
  assert.equal(conflict.error.code, "conflict");
  assert.equal(mock.data.layoutSettings.gap, 20);
  assert.equal(mock.updated.length, 0);
  const reviewed = structuredClone(mock.data.layoutSettings);
  const retried = await mock.message({
    action: "apply-settings",
    base: reviewed,
    draft: { ...reviewed, gap: 15 },
    fields: ["gap"],
  });
  assert.equal(retried.success, true);
  assert.equal(retried.result.arrangement.arrangedCount, 3);
});
test("window failures return saved settings and a localized error; retry recovers", async (t) => {
  t.mock.method(console, "error", () => {});
  const base = createDefaultLayoutSettings();
  const mock = mockChrome(base, { defaultLayoutsVersion: 2 });
  await source("background.ts", true);
  mock.failWindow(true);
  const failed = await mock.message({
    action: "apply-settings",
    base,
    draft: { ...base, gap: 17, applyGap: true },
    fields: ["gap", "applyGap"],
  });
  assert.equal(failed.success, true);
  assert.equal(failed.result.settings.gap, 17);
  assert.equal(mock.data.layoutSettings.gap, 17);
  assert.equal(failed.result.error.code, "unexpected");
  mock.failWindow(false);
  const saved = failed.result.settings;
  const retry = await mock.message({
    action: "apply-settings",
    base: saved,
    draft: saved,
    fields: [],
  });
  assert.equal(retry.result.arrangement.arrangedCount, 3);
  assert.equal(retry.result.error, undefined);
});
test("Apply can persist an intentionally empty layout collection without window mutations", async () => {
  const base = createDefaultLayoutSettings();
  const mock = mockChrome(base, { defaultLayoutsVersion: 2 });
  await source("background.ts", true);
  const result = await mock.message({
    action: "apply-settings",
    base,
    draft: { ...base, layouts: [], selectedLayoutId: "", gap: 9 },
    fields: ["layouts", "selectedLayoutId", "gap"],
  });
  assert.equal(result.success, true);
  assert.deepEqual(result.result.settings.layouts, []);
  assert.equal(mock.data.layoutSettings.gap, 9);
  assert.equal(result.result.arrangement, undefined);
  assert.equal(result.result.error, undefined);
  assert.equal(mock.updated.length, 0);
});
