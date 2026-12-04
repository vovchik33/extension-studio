export {};

declare global {
  namespace chrome.sidePanel {
    interface CloseOptions {
      windowId?: number;
      tabId?: number;
    }

    function close(options: CloseOptions): Promise<void>;
  }
}
