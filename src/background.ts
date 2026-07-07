import { DEFAULT_GROUPS } from "./data/defaultGroups";
import { DEFAULT_AUTO_GROUP_ENABLED, DEFAULT_GROUPS_ENABLED, DEFAULT_SYNC_CODE, DEFAULT_TAG_MATCH_ENABLED, SYNC_URL } from "./config";
import { getEffectiveDomainGroups } from "./utils/defaultGroupsPolicy";
import { tabMatchesGroup } from "./matchTabToGroup";
import type { DomainGroup } from "./types";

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

async function organizeTabsIntoWindows(): Promise<void> {
  const groups = await getStorageData<DomainGroup[]>("domainGroups", []);
  if (!groups || groups.length === 0) return;

  const manualOverrides = await getStorageData<Record<string, string | string[]>>("manualOverrides", {});
  const groupWindowMappings = await getStorageData<Record<string, number>>("groupWindowMappings", {});
  const tagMatchEnabled = await getStorageData("tagMatchEnabled", DEFAULT_TAG_MATCH_ENABLED);
  const defaultGroupsEnabled = await getStorageData("defaultGroupsEnabled", DEFAULT_GROUPS_ENABLED);
  const effectiveGroups = getEffectiveDomainGroups(groups, defaultGroupsEnabled);

  const tabs = await chrome.tabs.query({ windowType: "normal" });
  const userTabs = tabs.filter(
    (t) => t.url && !t.url.startsWith("chrome://") && !t.url.startsWith("chrome-extension://")
  );

  const movedTabIds = new Set<number>();

  for (const group of effectiveGroups) {
    if (!group.active) continue;

    const matchingTabs = userTabs.filter((tab) => {
      if (!tab.id || movedTabIds.has(tab.id)) {
        return false;
      }

      const overrideGroupId = manualOverrides[tab.url!];
      if (overrideGroupId) {
        const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
        if (arr.includes(group.id)) {
          return true;
        }
        const hasManualAssignments = arr.some((id) => id !== "group-unknown");
        if (hasManualAssignments) {
          return false;
        }
      }

      const urlObj = new URL(tab.url!);
      return tabMatchesGroup(urlObj.href, tab.title || "", group, { tagMatchEnabled });
    });

    if (matchingTabs.length > 0) {
      matchingTabs.forEach((t) => {
        if (t.id) movedTabIds.add(t.id);
      });

      let targetWindowId = groupWindowMappings[group.id];
      let windowExists = false;

      if (targetWindowId) {
        try {
          const win = await chrome.windows.get(targetWindowId);
          if (win) {
            windowExists = true;
          }
        } catch {
          // Window no longer exists
        }
      }

      if (windowExists && targetWindowId) {
        const tabsToMove = matchingTabs.filter((t) => t.windowId !== targetWindowId);
        if (tabsToMove.length > 0) {
          const ids = tabsToMove.map((t) => t.id).filter((id): id is number => typeof id === "number");
          if (ids.length === 0) continue;
          try {
            await chrome.tabs.move(ids, { windowId: targetWindowId, index: -1 });
          } catch (err) {
            console.error("Error moving tabs to existing window:", err);
          }
        }
      } else {
        const firstTab = matchingTabs[0];
        if (!firstTab.id) continue;

        try {
          const newWindow = await chrome.windows.create({ tabId: firstTab.id });
          if (newWindow.id) {
            groupWindowMappings[group.id] = newWindow.id;
            await setStorageData("groupWindowMappings", groupWindowMappings);

            if (matchingTabs.length > 1) {
              const otherTabIds = matchingTabs
                .slice(1)
                .map((t) => t.id)
                .filter((id): id is number => typeof id === "number");
              if (otherTabIds.length > 0) {
                await chrome.tabs.move(otherTabIds, { windowId: newWindow.id, index: -1 });
              }
            }
          }
        } catch (err) {
          console.error("Error creating window or moving tabs:", err);
        }
      }
    }
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "group-tabs" || command === "organize-tabs") {
    await organizeTabsIntoWindows();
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
    organizeTabsIntoWindows()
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
