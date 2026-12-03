import test from "node:test";
import assert from "node:assert/strict";
import { defaultUiPreferences } from "@extensions/core";
test("worker registers immediately and initializes only missing preferences", async (t) => {
  const before = globalThis.chrome;
  let installed,
    data = { uiPreferences: { theme: "ocean", language: "bg" } },
    writes = 0;
  globalThis.chrome = {
    runtime: { onInstalled: { addListener: (fn) => (installed = fn) } },
    storage: {
      sync: {
        get: async () => data,
        set: async (patch) => {
          data = patch;
          writes++;
        },
      },
    },
  };
  t.after(() => {
    globalThis.chrome = before;
  });
  await import("../src/background.ts");
  assert.equal(typeof installed, "function");
  installed();
  await new Promise((r) => setImmediate(r));
  assert.equal(writes, 0);
  data = {};
  installed();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(data.uiPreferences, defaultUiPreferences);
  assert.equal(writes, 1);
});
