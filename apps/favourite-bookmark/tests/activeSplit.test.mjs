import test from "node:test";
import assert from "node:assert/strict";
import { watchActiveSplit } from "../src/activeSplit.ts";

test("active split state tracks its window, ignores stale results, and cleans up", async () => {
  const events = {};
  const queries = [];
  const states = [];
  const errors = [];
  const event = (name) => {
    const listeners = new Set();
    events[name] = (...args) => listeners.forEach((listener) => listener(...args));
    return {
      addListener: (listener) => listeners.add(listener),
      removeListener: (listener) => listeners.delete(listener),
      listeners,
    };
  };
  globalThis.chrome = {
    tabs: {
      onActivated: event("activated"),
      onUpdated: event("updated"),
      onRemoved: event("removed"),
      onAttached: event("attached"),
      onDetached: event("detached"),
      query: (options) => new Promise((resolve, reject) => {
        queries.push({ options, resolve, reject });
      }),
    },
  };

  const stop = watchActiveSplit(7, (state) => states.push(state), (error) => errors.push(error));
  assert.deepEqual(queries[0].options, { active: true, windowId: 7 });
  events.activated({ windowId: 8 });
  assert.equal(queries.length, 1);
  events.activated({ windowId: 7 });
  queries[1].resolve([{ id: 2, splitViewId: 5 }]);
  await Promise.resolve();
  queries[0].resolve([{ id: 1, splitViewId: -1 }]);
  await Promise.resolve();
  assert.deepEqual(states, [true]);

  events.updated(2, {}, { windowId: 7 });
  queries[2].resolve([{ id: 2, splitViewId: -1 }]);
  await Promise.resolve();
  assert.deepEqual(states, [true, false]);
  events.removed(2, { windowId: 7 });
  queries[3].reject(new Error("query failed"));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(states, [true, false, undefined]);
  assert.equal(errors[0].message, "query failed");

  events.attached(3, { newWindowId: 7 });
  stop();
  queries[4].resolve([{ id: 3, splitViewId: 9 }]);
  await Promise.resolve();
  assert.deepEqual(states, [true, false, undefined]);
  assert.ok(Object.values(chrome.tabs).filter((value) => value.listeners)
    .every((value) => value.listeners.size === 0));
});
