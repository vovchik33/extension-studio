import { defaultUiPreferences } from "@extensions/core";
// No page scripts run until the user opens the popup. Keep settings initialization in the worker.
chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.sync
    .get("uiPreferences")
    .then((data) => {
      if (data.uiPreferences === undefined)
        return chrome.storage.sync.set({ uiPreferences: defaultUiPreferences });
    })
    .catch((error) => console.error("Could not initialize preferences", error));
});
