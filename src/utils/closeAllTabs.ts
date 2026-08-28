export async function closeAllTabs(windowId: number): Promise<void> {
  const [oldTabs, windows] = await Promise.all([
    chrome.tabs.query({ windowId }),
    chrome.windows.getAll({ windowTypes: ["normal"] }),
  ]);
  const oldTabIds = oldTabs
    .map((tab) => tab.id)
    .filter((id): id is number => id !== undefined);

  const replacement = await chrome.tabs.create({
    windowId,
    url: "chrome://newtab",
    active: false,
  });

  const otherWindowIds = windows
    .map((win) => win.id)
    .filter((id): id is number => id !== undefined && id !== windowId);

  for (const otherWindowId of otherWindowIds) {
    await chrome.windows.remove(otherWindowId);
  }

  if (oldTabIds.length > 0) {
    try {
      await chrome.tabs.remove(oldTabIds);
    } catch (error) {
      console.error("Failed to close tabs in batch:", error);
    }

    const remainingTabs = await chrome.tabs.query({ windowId });
    const remainingOldIds = remainingTabs
      .map((tab) => tab.id)
      .filter(
        (id): id is number =>
          id !== undefined && id !== replacement.id && oldTabIds.includes(id)
      );

    for (const tabId of remainingOldIds) {
      await chrome.tabs.remove(tabId);
    }
  }

  if (replacement.id !== undefined) {
    await chrome.tabs.update(replacement.id, { active: true });
  }
}
