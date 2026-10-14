import test from "node:test";
import assert from "node:assert/strict";
import { source, mockChrome } from "./helpers.mjs";
const grid = await source("utils/gridLayout.ts");
const defaults = (await source("data/defaultLayouts.ts"))
  .createDefaultLayoutSettings;
const settings = await source("utils/settings.ts");
const layout = {
  id: "two",
  windows: [
    { position: { left: 0, top: 0, width: 0.5, height: 1 } },
    { position: { left: 0.5, top: 0, width: 0.5, height: 1 } },
  ],
};
const zero = { top: 0, right: 0, bottom: 0, left: 0 };
test("disabled spacing retains stored and legacy values through normalization", () => {
  const input = {
    ...defaults(),
    gap: 17,
    margins: { top: 12, right: 13, bottom: 14, left: 15 },
    applyGap: false,
    applyMargins: false,
  };
  assert.equal(grid.normalizeLayoutSettings(input).gap, 17);
  assert.deepEqual(grid.normalizeLayoutSettings(input).margins, input.margins);
  const legacy = grid.normalizeLayoutSettings({
    customLayout: { gap: 7, margins: { ...zero, left: 9 } },
  });
  assert.equal(legacy.applyGap, true);
  assert.equal(legacy.gap, 7);
  assert.equal(legacy.margins.left, 9);
});
test("geometry supports negative monitor origins and exact odd gaps", () => {
  const slots = grid.calculateLayoutSlots(
    { left: -1200, top: -200, width: 1200, height: 860 },
    layout,
    7,
    zero,
  );
  assert.deepEqual(slots, [
    { left: -1200, top: -200, width: 597, height: 860 },
    { left: -596, top: -200, width: 596, height: 860 },
  ]);
  assert.equal(slots[1].left - (slots[0].left + slots[0].width), 7);
});
test("invalid imports, excessive margins and undersized slots fail before mutation", () => {
  assert.throws(() => grid.parseLayoutCollection({}), { code: "layoutArray" });
  assert.throws(() => grid.parseLayoutCollection([layout, layout]), {
    code: "duplicateId",
  });
  assert.throws(
    () =>
      grid.parseLayoutCollection([
        {
          ...layout,
          windows: [{ position: { left: 0, top: 0, width: 2, height: 1 } }],
        },
      ]),
    { code: "positionArea" },
  );
  assert.throws(
    () =>
      grid.calculateLayoutSlots(
        { left: 0, top: 0, width: 400, height: 300 },
        layout,
        0,
        { ...zero, left: 240, right: 240 },
      ),
    { code: "margins" },
  );
  assert.throws(
    () =>
      grid.calculateLayoutSlots(
        { left: 0, top: 0, width: 150, height: 300 },
        layout,
        64,
        zero,
      ),
    { code: "smallSlot" },
  );
  assert.deepEqual(grid.parseLayoutCollection([]), []);
});
test("settings merge unrelated fields and separate margin edges but reject same-field edits", () => {
  const base = defaults();
  const current = { ...base, gap: 20, margins: { ...base.margins, left: 30 } };
  const draft = {
    ...base,
    applyGap: true,
    margins: { ...base.margins, top: 8 },
  };
  const merged = settings.mergeSettings(current, base, draft, [
    "applyGap",
    "margins.top",
  ]);
  assert.equal(merged.gap, 20);
  assert.equal(merged.margins.left, 30);
  assert.equal(merged.margins.top, 8);
  assert.throws(
    () => settings.mergeSettings(current, base, { ...draft, gap: 40 }, ["gap"]),
    { code: "conflict" },
  );
});
test("queue serializes operations and recovers after failure", async () => {
  const queue = settings.createQueue();
  const log = [];
  let release;
  const blocked = new Promise((resolve) => (release = resolve));
  const first = queue(async () => {
    log.push("first");
    await blocked;
    throw Error("failed");
  });
  const failure = assert.rejects(first, /failed/);
  const second = queue(async () => {
    log.push("second");
    return 2;
  });
  await Promise.resolve();
  assert.deepEqual(log, ["first"]);
  release();
  await failure;
  assert.equal(await second, 2);
  assert.deepEqual(log, ["first", "second"]);
});
test("failed selection prevents a dependent arrangement request", async () => {
  const { selectThenApply, request } = await source("utils/messages.ts");
  let applied = false;
  globalThis.chrome = {
    runtime: {
      async sendMessage() {
        return { success: false, error: { code: "unexpected" } };
      },
    },
  };
  await assert.rejects(
    selectThenApply(
      () => request({ action: "select-layout", layoutId: "two" }),
      async () => {
        applied = true;
      },
    ),
    { code: "unexpected" },
  );
  assert.equal(applied, false);
});
test("window operations keep other monitors untouched, reuse slots and restore state", async () => {
  const cfg = {
    ...defaults(),
    layouts: [layout],
    selectedLayoutId: "two",
    gap: 17,
    applyGap: false,
    margins: { ...zero, left: 30 },
    applyMargins: false,
  };
  const mock = mockChrome(cfg);
  const {
    arrangeWindows,
    arrangeWindowsWithActiveSlot,
    moveActiveWindowToSlot,
  } = await source("utils/arrangeWindows.ts");
  const result = await arrangeWindows(cfg);
  assert.equal(result.arrangedCount, 3);
  assert.equal(result.displayName, "Left");
  const bounds = mock.updated.filter((w) => "width" in w);
  assert.deepEqual(
    bounds.map((w) => [w.id, w.left, w.width]),
    [
      [1, -1200, 600],
      [2, -600, 600],
      [3, -1200, 600],
    ],
  );
  assert.deepEqual(mock.updated[0], { id: 1, state: "normal" });
  assert.ok(!mock.updated.some((w) => w.id === 4 || w.id === 5));
  mock.updated.length = 0;
  await arrangeWindowsWithActiveSlot(cfg, "two", 1);
  assert.deepEqual(
    mock.updated.filter((w) => "width" in w).map((w) => [w.id, w.left]),
    [
      [1, -600],
      [2, -1200],
      [3, -1200],
    ],
  );
  mock.updated.length = 0;
  await moveActiveWindowToSlot(cfg, "two", 0);
  assert.deepEqual(
    mock.updated.filter((w) => "width" in w).map((w) => w.id),
    [1],
  );
});
test("nearest-slot mode preserves spatial positions deterministically", async () => {
  const cfg = { ...defaults(), layouts: [layout], selectedLayoutId: "two" };
  const mock = mockChrome(cfg);
  mock.windows[0].left = -600;
  mock.windows[1].left = -1200;
  const { arrangeWindows } = await source("utils/arrangeWindows.ts");
  await arrangeWindows(cfg, "two", true);
  const positions = Object.fromEntries(
    mock.updated.filter((w) => "width" in w).map((w) => [w.id, w.left]),
  );
  assert.equal(positions[1], -600);
  assert.equal(positions[2], -1200);
  assert.equal(positions[3], -1200);
});
