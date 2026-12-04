import {
  BOOKMARK_PREFERENCES_KEY,
  DEFAULT_BOOKMARK_PREFERENCES,
  normalizeBookmarkPreferences,
  type BookmarkPreferences,
  type DisplayMode,
} from "./bookmarks.ts";

type WorkerMessage =
  | {
      type: "bookmark:save-preferences";
      patch: Partial<BookmarkPreferences>;
    }
  | {
      type: "bookmark:set-display-mode";
      mode: DisplayMode;
    }
  | {
      type: "bookmark:open-popup";
      windowId: number;
    }
  | {
      type: "bookmark:open-url";
      url: string;
      openInNewTab: boolean;
    }
  | {
      type: "bookmark:open-split";
      url: string;
      windowId: number;
    };

let operationQueue = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const result = operationQueue.then(operation);
  operationQueue = result.then(
    () => undefined,
    (error: unknown) => {
      console.error("A bookmark worker operation failed:", error);
    },
  );
  return result;
}

async function applyDisplayMode(mode: DisplayMode) {
  const popup = mode === "popup" ? "src/popup/index.html" : "";
  const [currentPopup, panelBehavior] = await Promise.all([
    chrome.action.getPopup({}),
    chrome.sidePanel.getPanelBehavior(),
  ]);
  if (currentPopup !== (popup ? chrome.runtime.getURL(popup) : "")) {
    await chrome.action.setPopup({ popup });
  }
  if (panelBehavior.openPanelOnActionClick !== (mode === "sidepanel")) {
    await chrome.sidePanel.setPanelBehavior({
      openPanelOnActionClick: mode === "sidepanel",
    });
  }
}

async function restoreDisplayMode() {
  await enqueue(async () => {
    const saved = await chrome.storage.local.get(BOOKMARK_PREFERENCES_KEY);
    const preferences = normalizeBookmarkPreferences(
      saved[BOOKMARK_PREFERENCES_KEY],
    );
    if (saved[BOOKMARK_PREFERENCES_KEY] === undefined) {
      await chrome.storage.local.set({
        [BOOKMARK_PREFERENCES_KEY]: DEFAULT_BOOKMARK_PREFERENCES,
      });
    }
    await applyDisplayMode(preferences.displayMode);
  });
}

async function updatePreferences(
  patch: Partial<BookmarkPreferences>,
): Promise<BookmarkPreferences> {
  const saved = await chrome.storage.local.get(BOOKMARK_PREFERENCES_KEY);
  const current = normalizeBookmarkPreferences(
    saved[BOOKMARK_PREFERENCES_KEY],
  );
  const next = normalizeBookmarkPreferences({ ...current, ...patch });
  if (patch.displayMode !== undefined) {
    await applyDisplayMode(next.displayMode);
  }
  await chrome.storage.local.set({ [BOOKMARK_PREFERENCES_KEY]: next });
  return next;
}

function savePreferences(patch: Partial<BookmarkPreferences>) {
  return enqueue(() => updatePreferences(patch));
}

function parseBookmarkUrl(url: string) {
  const parsedUrl = new URL(url);
  if (parsedUrl.protocol === "javascript:" || parsedUrl.protocol === "data:") {
    throw new Error("This bookmark uses an unsupported URL scheme.");
  }
  return parsedUrl.href;
}

class CloseSplitTabError extends Error {
  constructor(cause: unknown) {
    super("The bookmark opened, but the previous tab could not be closed.", { cause });
  }
}

async function openBookmark(url: string, openInNewTab: boolean) {
  const parsedUrl = parseBookmarkUrl(url);
  if (openInNewTab) {
    await chrome.tabs.create({ url: parsedUrl, active: true });
  } else {
    await chrome.tabs.update({ url: parsedUrl });
  }
}

async function openSplitBookmark(url: string, windowId: number) {
  const parsedUrl = parseBookmarkUrl(url);
  if (!("createSplit" in chrome.tabs) || typeof chrome.tabs.createSplit !== "function") {
    throw new Error("Split view requires Chrome 155 or newer.");
  }
  const [activeTab] = await chrome.tabs.query({ active: true, windowId });
  if (typeof activeTab?.id !== "number" || activeTab.id < 0) {
    throw new Error("Could not identify the active tab.");
  }
  if (typeof activeTab.splitViewId === "number" && activeTab.splitViewId >= 0) {
    await chrome.tabs.create({ url: parsedUrl, windowId, active: true });
    try {
      await chrome.tabs.remove(activeTab.id);
    } catch (error) {
      throw new CloseSplitTabError(error);
    }
    return;
  }
  const properties: chrome.tabs.CreateProperties = {
    url: parsedUrl,
    windowId,
    splitWithTabId: activeTab.id,
  };
  await chrome.tabs.create(properties);
}

function isWorkerMessage(message: unknown): message is WorkerMessage {
  if (!message || typeof message !== "object") return false;
  const candidate = message as Partial<WorkerMessage>;
  if (candidate.type === "bookmark:save-preferences") {
    return Boolean(candidate.patch && typeof candidate.patch === "object");
  }
  if (candidate.type === "bookmark:set-display-mode") {
    return candidate.mode === "popup" || candidate.mode === "sidepanel";
  }
  if (candidate.type === "bookmark:open-popup") {
    return typeof candidate.windowId === "number" &&
      Number.isInteger(candidate.windowId) && candidate.windowId >= 0;
  }
  if (candidate.type === "bookmark:open-split") {
    return typeof candidate.url === "string" &&
      typeof candidate.windowId === "number" &&
      Number.isInteger(candidate.windowId) && candidate.windowId >= 0;
  }
  return (
    candidate.type === "bookmark:open-url" &&
    typeof candidate.url === "string" &&
    typeof candidate.openInNewTab === "boolean"
  );
}

void restoreDisplayMode().catch((error: unknown) =>
  console.error("Could not restore bookmark display mode:", error),
);

chrome.runtime.onInstalled.addListener(() => {
  void restoreDisplayMode().catch((error: unknown) =>
    console.error("Could not initialize bookmark display mode:", error),
  );
});
chrome.runtime.onStartup.addListener(() => {
  void restoreDisplayMode().catch((error: unknown) =>
    console.error("Could not restore bookmark display mode:", error),
  );
});

chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isWorkerMessage(message)) return;

  void (async () => {
    try {
      if (message.type === "bookmark:save-preferences") {
        const preferences = await savePreferences(message.patch);
        sendResponse({ ok: true, preferences });
        return;
      }

      if (message.type === "bookmark:set-display-mode") {
        const preferences = await savePreferences({
          displayMode: message.mode,
        });
        sendResponse({ ok: true, preferences });
        return;
      }

      if (message.type === "bookmark:open-popup") {
        await enqueue(async () => {
          await updatePreferences({ displayMode: "popup" });
          await chrome.sidePanel.close({ windowId: message.windowId });
          await chrome.action.openPopup({ windowId: message.windowId });
        });
        sendResponse({ ok: true });
        return;
      }

      if (message.type === "bookmark:open-split") {
        await openSplitBookmark(message.url, message.windowId);
        sendResponse({ ok: true });
        return;
      }

      await openBookmark(message.url, message.openInNewTab);
      sendResponse({ ok: true });
    } catch (error) {
      console.error("Bookmark worker request failed:", error);
      sendResponse({
        ok: false,
        error: error instanceof Error ? error.message : "The request failed.",
        ...(error instanceof CloseSplitTabError ? { code: "close-split-tab-failed" } : {}),
      });
    }
  })();
  return true;
});
