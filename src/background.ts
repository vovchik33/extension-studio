import { DEFAULT_GROUPS } from "./data/defaultGroups";
import {
  DEFAULT_AUTO_GROUP_ENABLED,
  DEFAULT_GROUPS_ENABLED,
  DEFAULT_SYNC_CODE,
  DEFAULT_TAG_MATCH_ENABLED,
  SYNC_URL,
} from "./config";
import type { DomainGroup } from "./types";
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

chrome.runtime.onInstalled.addListener(async () => {
  const existingGroups = await getStorageData<DomainGroup[] | null>("domainGroups", null);
  if (!existingGroups || existingGroups.length === 0) {
    await setStorageData("domainGroups", DEFAULT_GROUPS);
  }

  const existingSyncCode = await getStorageData("syncCode", null);
  if (!existingSyncCode) {
    await setStorageData("syncCode", DEFAULT_SYNC_CODE);
  }

  const existingAutoGroup = await getStorageData("autoGroupEnabled", null);
  if (existingAutoGroup === null) {
    await setStorageData("autoGroupEnabled", DEFAULT_AUTO_GROUP_ENABLED);
  }

  const existingTagMatch = await getStorageData("tagMatchEnabled", null);
  if (existingTagMatch === null) {
    await setStorageData("tagMatchEnabled", DEFAULT_TAG_MATCH_ENABLED);
  }

  const existingDefaultGroups = await getStorageData("defaultGroupsEnabled", null);
  if (existingDefaultGroups === null) {
    await setStorageData("defaultGroupsEnabled", DEFAULT_GROUPS_ENABLED);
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

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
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
});
