import {
  createQueue,
  mergeSettings,
  LAYOUT_SETTINGS_KEY,
} from "./utils/settings";
import type { Request, Response } from "./utils/messages";
import { errorInfo } from "./utils/errors";
import { AppError } from "./utils/errors";
import {
  createDefaultLayoutSettings,
  upgradeLegacyDefaultLayouts,
} from "./data/defaultLayouts";
import type {
  ExtensionUpdateNotice,
  WindowBounds,
  WindowLayout,
} from "./types";
import {
  arrangeWindows,
  arrangeWindowsWithActiveSlot,
  moveActiveWindowToSlot,
} from "./utils/arrangeWindows";
import {
  captureLayoutWindows,
  layoutHasOverlaps,
  normalizeLayoutSettings,
  parseLayoutCollection,
} from "./utils/gridLayout";
import {
  displayWorkArea,
  getDisplayWindowContext,
} from "./utils/displayBounds";
import { getStorageData, setStorageData } from "./utils/storage";

const enqueue = createQueue();
const DEFAULT_LAYOUTS_VERSION = 2;
async function loadLayoutSettings() {
  const saved = await getStorageData<unknown | null>(LAYOUT_SETTINGS_KEY, null);
  let settings = normalizeLayoutSettings(saved);
  const version = await getStorageData("defaultLayoutsVersion", 0, "local");
  if (version < DEFAULT_LAYOUTS_VERSION) {
    const upgraded = upgradeLegacyDefaultLayouts(settings);
    if (saved === null || upgraded !== settings)
      await setStorageData(LAYOUT_SETTINGS_KEY, upgraded);
    settings = upgraded;
    await setStorageData(
      "defaultLayoutsVersion",
      DEFAULT_LAYOUTS_VERSION,
      "local",
    );
  } else if (saved === null) {
    await setStorageData(LAYOUT_SETTINGS_KEY, settings);
  }
  return settings;
}

function applyLayout(layoutId?: string, preserveWindowSlots = false) {
  return enqueue(async () => {
    const settings = await loadLayoutSettings();
    return arrangeWindows(settings, layoutId, preserveWindowSlots);
  });
}

function applyLayoutSlot(
  layoutId: string,
  slotIndex: number,
  moveOnlyCurrent: boolean,
) {
  return enqueue(async () => {
    const settings = await loadLayoutSettings();
    return moveOnlyCurrent
      ? moveActiveWindowToSlot(settings, layoutId, slotIndex)
      : arrangeWindowsWithActiveSlot(settings, layoutId, slotIndex);
  });
}

function getWindowBounds(
  win: chrome.windows.Window,
  index: number,
): WindowBounds {
  if (
    win.left === undefined ||
    win.top === undefined ||
    win.width === undefined ||
    win.height === undefined
  ) {
    throw new AppError("bounds", { index: index + 1 });
  }
  return {
    left: win.left,
    top: win.top,
    width: win.width,
    height: win.height,
  };
}

function captureCurrentLayout() {
  return enqueue(async () => {
    const settings = await loadLayoutSettings();
    const context = await getDisplayWindowContext();
    const windows = captureLayoutWindows(
      displayWorkArea(context.display),
      context.windows.map(getWindowBounds),
      settings.applyMargins
        ? settings.margins
        : { top: 0, right: 0, bottom: 0, left: 0 },
    );

    let suffix = 1;
    while (
      settings.layouts.some((layout) => layout.id === `custom-${suffix}`)
    ) {
      suffix += 1;
    }
    const layout: WindowLayout = {
      id: `custom-${suffix}`,
      windows,
    };
    const layouts = parseLayoutCollection([...settings.layouts, layout]);
    await setStorageData(LAYOUT_SETTINGS_KEY, {
      ...settings,
      selectedLayoutId: layout.id,
      layouts,
    });
    return {
      layout,
      hasOverlaps: layoutHasOverlaps(layout),
    };
  });
}

chrome.runtime.onInstalled.addListener((details) => {
  void enqueue(async () => {
    await setStorageData(LAYOUT_SETTINGS_KEY, await loadLayoutSettings());

    if (details.reason === "update" && details.previousVersion) {
      const updateNotice: ExtensionUpdateNotice = {
        previousVersion: details.previousVersion,
        currentVersion: chrome.runtime.getManifest().version,
      };
      await chrome.storage.local.set({ updateNotice });
      await chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" });
      await chrome.action.setBadgeText({ text: "NEW" });
    }
  }).catch((error) => console.error("Install failed", error));
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "apply-layout") return;

  try {
    await applyLayout(undefined, true);
  } catch (error) {
    console.error("Failed to apply window layout:", error);
  }
});

async function mutateSettings(message: Request) {
  const current = await loadLayoutSettings();
  let next = current;
  switch (message.action) {
    case "select-layout":
      if (!current.layouts.some((layout) => layout.id === message.layoutId))
        throw new AppError("unknownLayout", { id: message.layoutId });
      next = { ...current, selectedLayoutId: message.layoutId };
      break;
    case "remove-layout":
      next = normalizeLayoutSettings({
        ...current,
        layouts: current.layouts.filter(
          (layout) => layout.id !== message.layoutId,
        ),
      });
      break;
    case "restore-layouts": {
      const defaults = createDefaultLayoutSettings();
      next = {
        ...current,
        layouts: defaults.layouts,
        selectedLayoutId: defaults.selectedLayoutId,
      };
      break;
    }
    case "update-settings": {
      const allowed = new Set([
        "selectedLayoutId",
        "layouts",
        "applyGap",
        "gap",
        "applyMargins",
        "margins.top",
        "margins.right",
        "margins.bottom",
        "margins.left",
      ]);
      if (
        !Array.isArray(message.fields) ||
        message.fields.some((field) => !allowed.has(field))
      )
        throw new AppError("unexpected");
      next = mergeSettings(
        current,
        message.base,
        message.draft,
        message.fields,
      );
      break;
    }
    default:
      throw new AppError("unexpected");
  }
  await setStorageData(LAYOUT_SETTINGS_KEY, next);
  return next;
}
function applyEditedSettings(
  message: Extract<Request, { action: "update-settings" | "apply-settings" }>,
) {
  return enqueue(async () => {
    const settings = await mutateSettings({
      ...message,
      action: "update-settings",
    });
    if (!settings.selectedLayoutId) return { settings };
    try {
      const arrangement = await arrangeWindows(
        settings,
        settings.selectedLayoutId,
        true,
      );
      return { settings, arrangement };
    } catch (error) {
      return { settings, error: errorInfo(error) };
    }
  });
}

chrome.runtime.onMessage.addListener(
  (
    message: Request,
    sender,
    sendResponse: (response: Response<unknown>) => void,
  ) => {
    if (
      sender.id !== chrome.runtime.id ||
      !message ||
      typeof message !== "object"
    )
      return;
    const operation =
      message.action === "apply-settings"
        ? applyEditedSettings(message)
        : message.action === "arrange-windows"
          ? applyLayout(message.layoutId, message.preserveWindowSlots === true)
          : message.action === "arrange-layout-slot"
            ? applyLayoutSlot(
                message.layoutId,
                message.slotIndex,
                message.moveOnlyCurrent === true,
              )
            : message.action === "capture-layout"
              ? captureCurrentLayout()
              : [
                    "select-layout",
                    "remove-layout",
                    "restore-layouts",
                    "update-settings",
                  ].includes(message.action)
                ? enqueue(() => mutateSettings(message))
                : undefined;
    if (!operation) return;
    operation
      .then((result) => sendResponse({ success: true, result }))
      .catch((error) =>
        sendResponse({ success: false, error: errorInfo(error) }),
      );
    return true;
  },
);

void enqueue(loadLayoutSettings).catch((error) =>
  console.error("Default layout initialization failed", error),
);
