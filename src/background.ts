import { DEFAULT_GROUPS } from "./data/defaultGroups";
import {
  DEFAULT_GROUPS_ENABLED,
  DEFAULT_SYNC_CODE,
  SYNC_URL,
} from "./config";
import type { DomainGroup, ExtensionUpdateNotice } from "./types";
import { closeAllTabs } from "./utils/closeAllTabs";
import { focusGroupInNewWindow } from "./utils/focusGroupInNewWindow";
import { organizeTabsIntoBrowserGroups } from "./utils/organizeBrowserTabGroups";

async function getStorageData<T>(key: string, defaultValue: T): Promise<T> {
  return new Promise((resolve) => {
    chrome.storage.sync.get({ [key]: defaultValue }, (result) => {
      resolve(result[key] as T);
    });
  });
}

async function setStorageData<T>(key: string, value: T): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ [key]: value }, () => {
      resolve();
    });
  });
}

chrome.runtime.onInstalled.addListener(async (details) => {
  const existingGroups = await getStorageData<DomainGroup[] | null>("domainGroups", null);
  if (!existingGroups || existingGroups.length === 0) {
    await setStorageData("domainGroups", DEFAULT_GROUPS);
  }

  const existingSyncCode = await getStorageData("syncCode", null);
  if (!existingSyncCode) {
    await setStorageData("syncCode", DEFAULT_SYNC_CODE);
  }

  const existingDefaultGroups = await getStorageData("defaultGroupsEnabled", null);
  if (existingDefaultGroups === null) {
    await setStorageData("defaultGroupsEnabled", DEFAULT_GROUPS_ENABLED);
  }

  if (details.reason === "update" && details.previousVersion) {
    const updateNotice: ExtensionUpdateNotice = {
      previousVersion: details.previousVersion,
      currentVersion: chrome.runtime.getManifest().version,
    };

    await chrome.storage.local.set({ updateNotice });
    await chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" });
    await chrome.action.setBadgeText({ text: "NEW" });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "group-tabs" || command === "organize-tabs") {
    await organizeTabsIntoBrowserGroups();
  } else if (command === "sync-cloud") {
    const syncCode = await getStorageData("syncCode", "");
    if (syncCode) {
      await performCloudSync(syncCode);
    }
  }
});

async function performCloudSync(syncCode: string): Promise<void> {
  if (!syncCode || !SYNC_URL) return;

  try {
    const domainGroups = await getStorageData<DomainGroup[]>("domainGroups", []);
    const response = await fetch(`${SYNC_URL}/api/sync/backup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ syncCode, domainGroups }),
    });
    const resData = await response.json();
    if (resData.success) {
      console.log("Cloud sync completed successfully!");
    }
  } catch (error) {
    console.error("Cloud sync failed:", error);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "group-tabs" || message.action === "organize-tabs") {
    organizeTabsIntoBrowserGroups()
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((err: Error) => {
        console.error(err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  if (message.action === "focus-group-in-window" && message.groupId) {
    focusGroupInNewWindow(message.groupId, sender.tab?.windowId)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((err: Error) => {
        console.error(err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }

  if (message.action === "close-all-tabs" && typeof message.windowId === "number") {
    closeAllTabs(message.windowId)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((err: Error) => {
        console.error(err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }
});
