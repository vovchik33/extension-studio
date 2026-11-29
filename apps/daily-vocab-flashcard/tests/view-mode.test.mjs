import test from "node:test";
import assert from "node:assert/strict";
import {
  rememberViewMode,
  restoreViewMode,
  popupPath,
} from "../src/utils/viewMode.ts";
test("sidebar becomes the default for existing installations and later view choices survive restart", async () => {
  let saved = { viewMode: "popup" };
  let popup, behavior;
  globalThis.chrome = {
    action: {
      async setPopup(options) {
        popup = options.popup;
      },
    },
    sidePanel: {
      async setPanelBehavior(options) {
        behavior = options.openPanelOnActionClick;
      },
    },
    storage: {
      local: {
        async get() {
          return saved;
        },
        async set(values) {
          saved = { ...saved, ...values };
        },
      },
    },
  };
  await restoreViewMode();
  assert.equal(popup, "");
  assert.equal(behavior, true);
  assert.equal(saved.sidebarDefaultApplied, true);
  await rememberViewMode("sidepanel");
  assert.equal(saved.viewMode, "sidepanel");
  assert.equal(popup, "");
  assert.equal(behavior, true);
  popup = undefined;
  behavior = undefined;
  await restoreViewMode();
  assert.equal(popup, "");
  assert.equal(behavior, true);
  await rememberViewMode("popup");
  await restoreViewMode();
  assert.equal(popup, popupPath);
  assert.equal(behavior, false);
});
