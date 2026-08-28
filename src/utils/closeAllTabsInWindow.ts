export async function closeAllTabsInWindow(windowId: number): Promise<void> {
  const windowTabs = await chrome.tabs.query({ windowId });
  const ids = windowTabs.map((tab) => tab.id).filter((id): id is number => id !== undefined);

  if (ids.length === 0) return;

  const keepId = ids[ids.length - 1];
  const removeIds = ids.filter((id) => id !== keepId);

  if (removeIds.length > 0) {
    await chrome.tabs.remove(removeIds);
  }

  await chrome.tabs.update(keepId, { url: "chrome://newtab", active: true });
}
