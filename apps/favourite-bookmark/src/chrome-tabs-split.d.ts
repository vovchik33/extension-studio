export {};

declare global {
  namespace chrome.tabs {
    interface Tab {
      splitViewId?: number;
    }

    interface CreateProperties {
      splitWithTabId?: number;
    }

    function createSplit(tabIds: [number, number]): Promise<number>;
  }
}
