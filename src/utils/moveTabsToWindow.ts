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
export async function createWindowWithTabs(tabIds: number[]): Promise<void> {
  if (tabIds.length === 0) return;

  try {
    const newWindow = await chrome.windows.create({ tabId: tabIds[0], focused: true });
    if (!newWindow?.id) return;

    if (tabIds.length > 1) {
      await moveTabsToWindow(tabIds.slice(1), newWindow.id);
    }
    return;
  } catch {
    // tabId can fail when the tab is not in the popup's host window
  }

  const newWindow = await chrome.windows.create({ focused: true });
  if (!newWindow?.id) return;

  await moveTabsToWindow(tabIds, newWindow.id);
  await removeExtraTabsInWindow(newWindow.id, tabIds);
}
