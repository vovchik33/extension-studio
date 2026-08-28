export async function prepareTabsForCrossWindowMove(tabIds: number[]): Promise<void> {
  const tabs = (
    await Promise.all(
      tabIds.map(async (id) => {
        try {
          return await chrome.tabs.get(id);
        } catch {
          return null;
        }
      })
    )
  ).filter((tab): tab is chrome.tabs.Tab => tab !== null && tab.id !== undefined);

  const groupedIds = tabs
    .filter((tab) => tab.id && tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE)
    .map((tab) => tab.id!);

  if (groupedIds.length > 0) {
    try {
      await chrome.tabs.ungroup(groupedIds);
    } catch {
      for (const tabId of groupedIds) {
        try {
          await chrome.tabs.ungroup(tabId);
        } catch (error) {
          console.error(`Failed to ungroup tab ${tabId}:`, error);
        }
      }
    }
  }

  const pinnedIds = tabs.filter((tab) => tab.id && tab.pinned).map((tab) => tab.id!);
  for (const tabId of pinnedIds) {
    try {
      await chrome.tabs.update(tabId, { pinned: false });
    } catch (error) {
      console.error(`Failed to unpin tab ${tabId}:`, error);
    }
  }
}

/** Move tabs one-by-one — chrome.tabs.move rejects batches from different source windows. */
export async function moveTabsToWindow(tabIds: number[], targetWindowId: number): Promise<void> {
  for (const tabId of tabIds) {
    try {
      await chrome.tabs.move(tabId, { windowId: targetWindowId, index: -1 });
    } catch (error) {
      console.error(`Failed to move tab ${tabId} to window ${targetWindowId}:`, error);
    }
  }
}

async function removeExtraTabsInWindow(windowId: number, keepTabIds: number[]): Promise<void> {
  const keepSet = new Set(keepTabIds);
  const tabsInWindow = await chrome.tabs.query({ windowId });
  const extraTabIds = tabsInWindow
    .map((tab) => tab.id)
    .filter((id): id is number => id !== undefined && !keepSet.has(id));

  if (extraTabIds.length === 0) return;

  try {
    await chrome.tabs.remove(extraTabIds);
  } catch (error) {
    console.error("Failed to remove extra tab(s) from window:", error);
  }
}

/** Create a focused window and move tabs into it (works across all browser windows). */
export async function createWindowWithTabs(
  tabIds: number[],
  preferredWindowId?: number
): Promise<void> {
  if (tabIds.length === 0) return;

  await prepareTabsForCrossWindowMove(tabIds);

  const allTabs = await chrome.tabs.query({ windowType: "normal" });
  const anchorTabId =
    (preferredWindowId
      ? tabIds.find((id) => allTabs.find((tab) => tab.id === id)?.windowId === preferredWindowId)
      : undefined) ?? tabIds[0];
  const remainingTabIds = tabIds.filter((id) => id !== anchorTabId);

  try {
    const newWindow = await chrome.windows.create({ tabId: anchorTabId, focused: true });
    if (!newWindow?.id) return;

    if (remainingTabIds.length > 0) {
      await moveTabsToWindow(remainingTabIds, newWindow.id);
    }
    return;
  } catch {
    // tabId can fail when the anchor tab is not in the popup's host window
  }

  const newWindow = await chrome.windows.create({ focused: true });
  if (!newWindow?.id) return;

  await moveTabsToWindow(tabIds, newWindow.id);
  await removeExtraTabsInWindow(newWindow.id, tabIds);
}
