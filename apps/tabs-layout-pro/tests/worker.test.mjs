import test from "node:test";
import assert from "node:assert/strict";
import { source, mockChrome } from "./helpers.mjs";
test("worker merges concurrent mutations, detects conflicts, and recovers after storage/window errors", async (t) => {
  const diagnostics = t.mock.method(console, "error", () => {});
  const defaults = (
    await source("data/defaultLayouts.ts")
  ).createDefaultLayoutSettings();
  const mock = mockChrome(defaults);
  await source("background.ts");
  const base = structuredClone(defaults);
  const draft = { ...base, gap: 19 };
  const chosen = base.layouts.find((l) => l.id !== base.selectedLayoutId).id;
  const [selected, saved] = await Promise.all([
    mock.message({ action: "select-layout", layoutId: chosen }),
    mock.message({ action: "update-settings", base, draft, fields: ["gap"] }),
  ]);
  assert.equal(selected.success, true);
  assert.equal(saved.success, true);
  assert.equal(mock.data.layoutSettings.selectedLayoutId, chosen);
  assert.equal(mock.data.layoutSettings.gap, 19);
  assert.equal(mock.updated.length, 0, "saving must never move windows");
  const conflict = await mock.message({
    action: "update-settings",
    base,
    draft: { ...base, gap: 24 },
    fields: ["gap"],
  });
  assert.equal(conflict.error.code, "conflict");
  assert.equal(mock.data.layoutSettings.gap, 19);
  mock.failWrite(true);
  const failed = await mock.message({
    action: "select-layout",
    layoutId: base.selectedLayoutId,
  });
  assert.equal(failed.success, false);
  assert.equal(mock.data.layoutSettings.selectedLayoutId, chosen);
  mock.failWrite(false);
  assert.equal(
    (
      await mock.message({
        action: "select-layout",
        layoutId: base.selectedLayoutId,
      })
    ).success,
    true,
  );
  mock.failWindow(true);
  assert.equal(
    (await mock.message({ action: "arrange-windows" })).success,
    false,
  );
  mock.failWindow(false);
  assert.equal(
    (await mock.message({ action: "arrange-windows" })).success,
    true,
  );
  const snapshot = structuredClone(mock.data.layoutSettings);
  await mock.message({ action: "remove-layout", layoutId: chosen });
  assert.ok(!mock.data.layoutSettings.layouts.some((l) => l.id === chosen));
  assert.equal(mock.data.layoutSettings.gap, snapshot.gap);
  const captured = await mock.message({ action: "capture-layout" });
  assert.equal(captured.success, true);
  assert.equal(
    mock.data.layoutSettings.selectedLayoutId,
    captured.result.layout.id,
  );
  assert.equal(diagnostics.mock.callCount(), 2);
  await mock.message({ action: "restore-layouts" });
  assert.deepEqual(mock.data.layoutSettings.layouts, defaults.layouts);
  assert.equal(mock.data.layoutSettings.gap, 19);
});
