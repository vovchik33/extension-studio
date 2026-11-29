import { defaultUiPreferences } from "@extensions/core";
// MV3 listeners must be registered before any asynchronous initialization.
chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.sync
    .get("uiPreferences")
    .then((data) => {
      if (data.uiPreferences === undefined)
        return chrome.storage.sync.set({ uiPreferences: defaultUiPreferences });
    })
    .catch((error) => console.error("Could not initialize preferences", error));
});
chrome.runtime.onMessage.addListener(
  (request: { type?: string }, _sender, sendResponse) => {
    if (request.type !== "studio:ping") return;
    void Promise.resolve().then(() =>
      sendResponse({ ok: true, version: chrome.runtime.getManifest().version }),
    );
    return true;
  },
);
