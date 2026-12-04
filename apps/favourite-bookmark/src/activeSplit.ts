export function watchActiveSplit(
  windowId: number,
  onChange: (split: boolean | undefined) => void,
  onError: (error: unknown) => void,
) {
  let disposed = false;
  let request = 0;

  function refresh() {
    const currentRequest = ++request;
    void chrome.tabs.query({ active: true, windowId }).then(([tab]) => {
      if (disposed || currentRequest !== request) return;
      if (!tab || typeof tab.id !== "number" || tab.id < 0) {
        onChange(undefined);
        onError(new Error("Could not identify the active tab."));
        return;
      }
      onChange(typeof tab.splitViewId === "number" && tab.splitViewId >= 0);
    }).catch((error: unknown) => {
      if (disposed || currentRequest !== request) return;
      onChange(undefined);
      onError(error);
    });
  }

  const activated = (info: chrome.tabs.TabActiveInfo) => {
    if (info.windowId === windowId) refresh();
  };
  const updated = (_tabId: number, _change: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => {
    if (tab.windowId === windowId) refresh();
  };
  const removed = (_tabId: number, info: chrome.tabs.TabRemoveInfo) => {
    if (info.windowId === windowId) refresh();
  };
  const attached = (_tabId: number, info: chrome.tabs.TabAttachInfo) => {
    if (info.newWindowId === windowId) refresh();
  };
  const detached = (_tabId: number, info: chrome.tabs.TabDetachInfo) => {
    if (info.oldWindowId === windowId) refresh();
  };

  chrome.tabs.onActivated.addListener(activated);
  chrome.tabs.onUpdated.addListener(updated);
  chrome.tabs.onRemoved.addListener(removed);
  chrome.tabs.onAttached.addListener(attached);
  chrome.tabs.onDetached.addListener(detached);
  refresh();

  return () => {
    disposed = true;
    chrome.tabs.onActivated.removeListener(activated);
    chrome.tabs.onUpdated.removeListener(updated);
    chrome.tabs.onRemoved.removeListener(removed);
    chrome.tabs.onAttached.removeListener(attached);
    chrome.tabs.onDetached.removeListener(detached);
  };
}
