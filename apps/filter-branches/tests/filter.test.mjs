import test from "node:test";
import assert from "node:assert/strict";
import { installFilter } from "../src/filter/pageFilter.ts";

function fixture(t, mode, specs) {
  const previous = {
    chrome: globalThis.chrome,
    document: globalThis.document,
    MutationObserver: globalThis.MutationObserver,
  };
  const listeners = [],
    observers = [];
  const makeRow = ({ name, state, comments, display = "" } = {}) => ({
    isConnected: true,
    style: { display },
    querySelector(selector) {
      if (selector === ".user-avatar img")
        return name === undefined ? null : { getAttribute: () => name };
      if (selector === ".pull-request-list-trigger")
        return state
          ? { classList: { contains: (value) => value === state } }
          : null;
      if (selector === ".count-column-value.comments span")
        return comments === undefined ? null : { getAttribute: () => comments };
      return null;
    },
  });
  const rows = specs.map(makeRow),
    table = {
      querySelectorAll: () => rows,
      contains: (row) => rows.includes(row),
    };
  globalThis.document = {
    title: "Repository — Bitbucket",
    documentElement: {},
    querySelector: (selector) =>
      (mode === "branches" && selector === "#branch-list") ||
      (mode === "pullRequests" && selector === ".pull-requests-table")
        ? table
        : null,
  };
  globalThis.MutationObserver = class {
    constructor(fn) {
      observers.push(fn);
    }
    observe() {}
  };
  globalThis.chrome = {
    runtime: {
      id: "filter-test",
      onMessage: { addListener: (fn) => listeners.push(fn) },
    },
  };
  t.after(() => {
    delete globalThis.__studioFilterBranches;
    Object.assign(globalThis, previous);
  });
  const send = (query, sender = { id: "filter-test" }) => {
    let reply;
    listeners[0](
      { type: "filterBranches:search", query },
      sender,
      (value) => (reply = value),
    );
    return reply;
  };
  return { rows, makeRow, listeners, observers, send };
}

test("branch filtering preserves headers and shows per-user counts and states", (t) => {
  const f = fixture(t, "branches", [
    {},
    { name: "Alice", state: "open" },
    { name: "Alice", state: "merged" },
    { name: "Bob" },
  ]);
  const all = installFilter();
  assert.equal(all.total, 3);
  assert.equal(all.users[0].username, "Alice");
  assert.equal(all.users[0].count, 2);
  assert.equal(all.users[0].open, 1);
  assert.equal(all.users[0].merged, 1);
  assert.equal(all.users[1].unknown, 1);
  const result = f.send("aLi");
  assert.equal(result.visible, 2);
  assert.equal(f.rows[3].style.display, "none");
  assert.equal(f.rows[0].style.display, "");
  assert.equal(document.title, "Repository — Bitbucket");
});
test("clearing restores the original display style rather than forcing table-row", (t) => {
  const f = fixture(t, "branches", [
    { name: "Alice", display: "inline-table" },
    { name: "Bob", display: "none" },
  ]);
  installFilter();
  f.send("Bob");
  assert.equal(f.rows[0].style.display, "none");
  f.send("");
  assert.equal(f.rows[0].style.display, "inline-table");
  assert.equal(f.rows[1].style.display, "none");
});
test("pull requests aggregate comments and handle malformed or missing counts", (t) => {
  fixture(t, "pullRequests", [
    { name: "Alice", comments: "12 comments" },
    { name: "Alice", comments: "1,200 comments" },
    { name: "Bob", comments: "Not available" },
    { name: "Bob" },
  ]);
  const result = installFilter();
  const alice = result.users.find((u) => u.username === "Alice"),
    bob = result.users.find((u) => u.username === "Bob");
  assert.equal(alice.count, 2);
  assert.equal(alice.comments, 1212);
  assert.equal(alice.averageComments, 606);
  assert.equal(bob.averageComments, 0);
});
test("injection is idempotent and can be serialized without captured runtime dependencies", (t) => {
  const f = fixture(t, "branches", [{ name: "Alice" }]);
  const serialized = (0, eval)(`(${installFilter.toString()})`);
  serialized();
  f.send("Alice");
  assert.equal(serialized().query, "Alice");
  assert.equal(f.listeners.length, 1);
  assert.equal(f.observers.length, 1);
});
test("unsupported pages are left untouched and missing avatars do not crash", (t) => {
  const f = fixture(t, "unsupported", [{}]);
  const result = installFilter();
  assert.equal(result.mode, "unsupported");
  assert.equal(result.total, 0);
  assert.equal(f.rows[0].style.display, "");
  assert.equal(document.title, "Repository — Bitbucket");
});
test("dynamic rows receive the active filter and removed rows are restored", async (t) => {
  const f = fixture(t, "branches", [
    { name: "Alice" },
    { name: "Bob", display: "inline-table" },
  ]);
  installFilter();
  f.send("Alice");
  const bob = f.rows.pop();
  bob.isConnected = false;
  const added = f.makeRow({ name: "Charlie" });
  f.rows.push(added);
  f.observers[0]();
  await new Promise((r) => setTimeout(r, 140));
  assert.equal(added.style.display, "none");
  assert.equal(bob.style.display, "inline-table");
  assert.equal(installFilter().total, 2);
});
test("untrusted messages and malformed queries cannot change the active filter", (t) => {
  const f = fixture(t, "branches", [{ name: "Alice" }, { name: "Bob" }]);
  installFilter();
  f.send("Alice");
  assert.equal(f.send("Bob", { id: "other-extension" }), undefined);
  assert.equal(f.send({ bad: true }), undefined);
  assert.equal(installFilter().query, "Alice");
});
