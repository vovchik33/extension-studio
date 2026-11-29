import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
test("worker preserves offline updates, retries, and merges remote progress by timestamp", async (t) => {
  const events = {};
  const local = {};
  const sync = {};
  let offline = false;
  function event(name) {
    return {
      addListener(fn) {
        (events[name] ??= []).push(fn);
      },
    };
  }
  function area(name, data) {
    return {
      async get(keys) {
        if (keys === null) return { ...data };
        if (typeof keys === "string") return { [keys]: data[keys] };
        if (Array.isArray(keys))
          return Object.fromEntries(
            keys.filter((k) => k in data).map((k) => [k, data[k]]),
          );
        return { ...keys, ...data };
      },
      async set(values) {
        if (name === "sync" && offline) throw Error("offline");
        const changes = {};
        for (const [key, value] of Object.entries(values)) {
          changes[key] = { oldValue: data[key], newValue: value };
          data[key] = value;
        }
        for (const fn of events.changed || []) fn(changes, name);
      },
    };
  }
  globalThis.chrome = {
    action: { async setPopup() {} },
    sidePanel: { async setPanelBehavior() {} },
    storage: {
      local: area("local", local),
      sync: area("sync", sync),
      onChanged: event("changed"),
    },
    alarms: {
      async get() {
        return { periodInMinutes: 0.5 };
      },
      async create() {},
      onAlarm: event("alarm"),
    },
    runtime: {
      onInstalled: event("installed"),
      onStartup: event("startup"),
      onMessage: event("message"),
    },
  };
  const source = await readFile(
    new URL("../src/background.ts", import.meta.url),
    "utf8",
  );
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  js = js
    .replace(
      '"./utils/learning"',
      JSON.stringify(new URL("../src/utils/learning.ts", import.meta.url).href),
    )
    .replace(
      "'./utils/learning'",
      JSON.stringify(new URL("../src/utils/learning.ts", import.meta.url).href),
    );
  js = js.replace('"./utils/viewMode"', JSON.stringify(new URL("../src/utils/viewMode.ts", import.meta.url).href));
  await import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
  function message(body) {
    return new Promise((resolve) => events.message[0](body, {}, resolve));
  }
  const key = "progress:en:hotel:room";
  await t.test("local outbox survives a failed sync", async () => {
    offline = true;
    const result = await message({
      type: "save-progress",
      records: {
        [key]: { kind: "progress", updatedAt: 100, outcome: "needed-help" },
      },
    });
    assert.equal(result.ok, true);
    assert.equal(local.records[key].outcome, "needed-help");
    assert.equal(local.pending[key].updatedAt, 100);
    assert.match(local.syncError, /offline/);
    assert.equal(sync[key], undefined);
  });
  await t.test(
    "scheduled retry uploads updates and clears the outbox",
    async () => {
      offline = false;
      events.alarm[0]({ name: "flush-vocabulary-progress" });
      await message({ type: "get-progress" });
      assert.equal(sync[key].updatedAt, 100);
      assert.deepEqual(local.pending, {});
      assert.equal(local.syncError, "");
    },
  );
  await t.test(
    "newer remote attempt replaces an older local attempt",
    async () => {
      sync[key] = { kind: "progress", updatedAt: 200, outcome: "practiced" };
      events.changed[0]({ [key]: { newValue: sync[key] } }, "sync");
      const result = await message({ type: "get-progress" });
      assert.equal(result.records[key].outcome, "practiced");
    },
  );
  await t.test(
    "new local changes stay durable while writes are batched",
    async () => {
      await message({
        type: "save-progress",
        records: {
          [key]: { kind: "progress", updatedAt: 300, outcome: "needed-help" },
        },
      });
      assert.equal(local.records[key].updatedAt, 300);
      assert.equal(local.pending[key].updatedAt, 300);
      assert.equal(sync[key].updatedAt, 200);
      events.alarm[0]({ name: "flush-vocabulary-progress" });
      await message({ type: "get-progress" });
      assert.equal(sync[key].updatedAt, 300);
    },
  );
  delete globalThis.chrome;
});
