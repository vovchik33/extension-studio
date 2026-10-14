import test from "node:test";
import assert from "node:assert/strict";
import { source, mockChrome } from "./helpers.mjs";
const { createDefaultLayoutSettings, LEGACY_DEFAULT_LAYOUTS } = await source(
  "data/defaultLayouts.ts",
);
const { parseLayoutCollection, layoutHasOverlaps, calculateLayoutSlots } =
  await source("utils/gridLayout.ts");
test("all nine defaults cover the display without overlapping or leaving gaps", () => {
  const settings = createDefaultLayoutSettings();
  assert.equal(settings.layouts.length, 9);
  assert.equal(new Set(settings.layouts.map((layout) => layout.id)).size, 9);
  assert.equal(settings.selectedLayoutId, "two-columns");
  assert.deepEqual(parseLayoutCollection(settings.layouts), settings.layouts);
  for (const layout of settings.layouts) {
    assert.equal(layoutHasOverlaps(layout), false, layout.id);
    const area = layout.windows.reduce(
      (sum, { position }) => sum + position.width * position.height,
      0,
    );
    assert.ok(Math.abs(area - 1) < 1e-9, layout.id);
    const slots = calculateLayoutSlots(
      { left: -1200, top: 0, width: 1200, height: 860 },
      layout,
      7,
      { top: 10, right: 10, bottom: 10, left: 10 },
    );
    for (const slot of slots) {
      assert.ok(slot.width >= 100 && slot.height >= 80, layout.id);
      assert.ok(slot.left >= -1190 && slot.left + slot.width <= -10, layout.id);
      assert.ok(slot.top >= 10 && slot.top + slot.height <= 850, layout.id);
    }
  }
});
test("untouched legacy defaults migrate once without changing selection or spacing", async () => {
  const legacy = {
    ...createDefaultLayoutSettings(),
    layouts: structuredClone(LEGACY_DEFAULT_LAYOUTS),
    selectedLayoutId: "two-rows",
    gap: 17,
    margins: { top: 1, right: 2, bottom: 3, left: 4 },
  };
  const mock = mockChrome(legacy);
  await source("background.ts", true);
  const result = await mock.message({
    action: "select-layout",
    layoutId: "two-rows",
  });
  assert.equal(result.success, true);
  assert.equal(mock.data.layoutSettings.layouts.length, 9);
  assert.equal(mock.data.layoutSettings.selectedLayoutId, "two-rows");
  assert.equal(mock.data.layoutSettings.gap, 17);
  assert.deepEqual(mock.data.layoutSettings.margins, legacy.margins);
  assert.equal(
    (await chrome.storage.local.get("defaultLayoutsVersion"))
      .defaultLayoutsVersion,
    2,
  );
  assert.equal(mock.updated.length, 0);
  // Removing the five new layouts is an intentional edit, even though the result matches the old defaults.
  const base = structuredClone(mock.data.layoutSettings);
  await mock.message({
    action: "update-settings",
    base,
    draft: legacy,
    fields: ["layouts"],
  });
  const restarted = mockChrome(mock.data.layoutSettings, {
    defaultLayoutsVersion: 2,
  });
  await source("background.ts", true);
  await restarted.message({ action: "select-layout", layoutId: "two-rows" });
  assert.equal(restarted.data.layoutSettings.layouts.length, 4);
});
test("custom, reduced and empty collections are preserved during initialization", async () => {
  for (const layouts of [
    [],
    LEGACY_DEFAULT_LAYOUTS.slice(0, 2),
    [
      ...LEGACY_DEFAULT_LAYOUTS,
      {
        id: "custom-1",
        windows: [{ position: { top: 0, left: 0, width: 1, height: 1 } }],
      },
    ],
  ]) {
    const settings = {
      ...createDefaultLayoutSettings(),
      layouts: structuredClone(layouts),
      selectedLayoutId: layouts[0]?.id ?? "",
    };
    const mock = mockChrome(settings);
    await source("background.ts", true);
    const result = await mock.message({
      action: "update-settings",
      base: settings,
      draft: settings,
      fields: [],
    });
    assert.equal(result.success, true);
    assert.deepEqual(mock.data.layoutSettings.layouts, layouts);
    const restored = await mock.message({ action: "restore-layouts" });
    assert.equal(restored.result.layouts.length, 9);
  }
});

test("restoration persists all nine layouts, preserves other settings, and survives reopening", async (t) => {
  t.mock.method(console, "error", () => {});
  const original = {
    ...createDefaultLayoutSettings(),
    layouts: [
      {
        id: "custom-one",
        windows: [{ position: { top: 0, left: 0, width: 1, height: 1 } }],
      },
    ],
    selectedLayoutId: "custom-one",
    gap: 19,
    applyGap: true,
    margins: { top: 11, right: 12, bottom: 13, left: 14 },
  };
  const mock = mockChrome(original, { defaultLayoutsVersion: 2 });
  mock.data.uiPreferences = { theme: "ocean", language: "uk" };
  await source("background.ts", true);
  await mock.message({
    action: "update-settings",
    base: original,
    draft: original,
    fields: [],
  });
  mock.failWrite(true);
  const failure = await mock.message({ action: "restore-layouts" });
  assert.equal(failure.success, false);
  assert.deepEqual(mock.data.layoutSettings, original);
  mock.failWrite(false);
  const result = await mock.message({ action: "restore-layouts" });
  assert.equal(result.success, true);
  assert.deepEqual(
    mock.data.layoutSettings.layouts,
    createDefaultLayoutSettings().layouts,
  );
  assert.equal(mock.data.layoutSettings.selectedLayoutId, "two-columns");
  assert.equal(mock.data.layoutSettings.gap, 19);
  assert.deepEqual(mock.data.layoutSettings.margins, original.margins);
  assert.deepEqual(mock.data.uiPreferences, { theme: "ocean", language: "uk" });
  assert.equal(mock.updated.length, 0);
  const reopened = mockChrome(mock.data.layoutSettings, {
    defaultLayoutsVersion: 2,
  });
  await source("background.ts", true);
  const saved = reopened.data.layoutSettings;
  await reopened.message({
    action: "update-settings",
    base: saved,
    draft: saved,
    fields: [],
  });
  assert.equal(reopened.data.layoutSettings.layouts.length, 9);
});

test("restoring layouts retains spacing drafts and their original conflict baseline", async () => {
  const { overlaySettings, mergeSettings } = await source("utils/settings.ts");
  const base = { ...createDefaultLayoutSettings(), gap: 12 };
  const draft = {
    ...base,
    layouts: [],
    selectedLayoutId: "",
    gap: 27,
    margins: { ...base.margins, top: 21 },
  };
  const saved = { ...createDefaultLayoutSettings(), gap: 16 };
  const fields = ["gap", "margins.top"];
  const rebasedDraft = overlaySettings(saved, draft, fields);
  const rebasedBase = overlaySettings(saved, base, fields);
  assert.equal(rebasedDraft.layouts.length, 9);
  assert.equal(rebasedDraft.selectedLayoutId, "two-columns");
  assert.equal(rebasedDraft.gap, 27);
  assert.equal(rebasedDraft.margins.top, 21);
  assert.equal(rebasedBase.gap, 12);
  assert.throws(() => mergeSettings(saved, rebasedBase, rebasedDraft, fields), {
    code: "conflict",
  });
});
