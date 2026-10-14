import { useUi } from "../hooks/useUi";
import { errorInfo, type ErrorInfo } from "../utils/errors";
import { request, selectThenApply } from "../utils/messages";
import { useCallback, useEffect, useState } from "react";
import { createDefaultLayoutSettings } from "../data/defaultLayouts";
import { useStorageSync } from "../hooks/useStorageSync";
import type {
  ExtensionUpdateNotice,
  LayoutSettings,
  WindowLayout,
} from "../types";
import { cn } from "../utils/cn";
import { getDisplayWindowContext } from "../utils/displayBounds";
import { normalizeLayoutSettings } from "../utils/gridLayout";
import { getStorageData } from "../utils/storage";
import styles from "./Popup.module.scss";

const LAYOUT_SETTINGS_KEY = "layoutSettings";
const STORAGE_KEYS = [LAYOUT_SETTINGS_KEY];
const isStandaloneWindow =
  new URLSearchParams(window.location.search).get("standalone") === "1";

function cloneDefaultSettings(): LayoutSettings {
  return createDefaultLayoutSettings();
}

export function Popup() {
  const { t, status, setStatus, fail, ready } = useUi("popup");

  const [settings, setSettings] =
    useState<LayoutSettings>(cloneDefaultSettings);
  const [settingsReady, setSettingsReady] = useState(false);
  const [context, setContext] = useState<{
    name: string;
    count: number;
  } | null>(null);
  const [contextError, setContextError] = useState<ErrorInfo | null>(null);
  const contextLabel = contextError
    ? t(`error.${contextError.code}`, contextError.params)
    : context
      ? t("context.windows", context)
      : t("context.loading");
  const [statusKind, setStatusKind] = useState<
    "idle" | "success" | "warning" | "error"
  >("idle");
  const [isApplying, setIsApplying] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isMovingWindow, setIsMovingWindow] = useState(false);
  const [updateNotice, setUpdateNotice] =
    useState<ExtensionUpdateNotice | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const saved = await getStorageData<unknown>(
        LAYOUT_SETTINGS_KEY,
        createDefaultLayoutSettings(),
      );
      setSettings(normalizeLayoutSettings(saved));
      setSettingsReady(true);
    } catch (error) {
      fail(error);
      setStatusKind("error");
    }
  }, []);

  const loadContext = useCallback(async () => {
    try {
      const context = await getDisplayWindowContext();
      const displayName = context.display.name || context.display.id;
      const count = context.windows.length;
      setContext({ name: displayName, count });
      setContextError(null);
    } catch (error) {
      setContextError(errorInfo(error));
    }
  }, []);

  useEffect(() => {
    void loadSettings();
    void loadContext();
  }, [loadContext, loadSettings]);

  useStorageSync(STORAGE_KEYS, loadSettings);

  useEffect(() => {
    const refreshContext = () => void loadContext();
    chrome.windows.onCreated.addListener(refreshContext);
    chrome.windows.onRemoved.addListener(refreshContext);
    chrome.windows.onFocusChanged.addListener(refreshContext);
    chrome.windows.onBoundsChanged.addListener(refreshContext);

    return () => {
      chrome.windows.onCreated.removeListener(refreshContext);
      chrome.windows.onRemoved.removeListener(refreshContext);
      chrome.windows.onFocusChanged.removeListener(refreshContext);
      chrome.windows.onBoundsChanged.removeListener(refreshContext);
    };
  }, [loadContext]);

  useEffect(() => {
    void chrome.storage.local
      .get("updateNotice")
      .then((result) => {
        setUpdateNotice(
          (result.updateNotice as ExtensionUpdateNotice | undefined) ?? null,
        );
      })
      .catch(fail);

    const listener: Parameters<
      typeof chrome.storage.onChanged.addListener
    >[0] = (changes, areaName) => {
      if (areaName !== "local" || !changes.updateNotice) return;
      setUpdateNotice(
        (changes.updateNotice.newValue as ExtensionUpdateNotice | undefined) ??
          null,
      );
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  const selectLayout = async (layoutId: string) => {
    setSettings(await request({ action: "select-layout", layoutId }));
  };
  const removeLayout = async (layoutId: string) => {
    try {
      setSettings(await request({ action: "remove-layout", layoutId }));
      setStatus("status.removed");
      setStatusKind("success");
    } catch (error) {
      fail(error);
      setStatusKind("error");
    }
  };
  const restoreDefaultLayouts = async () => {
    try {
      setSettings(await request({ action: "restore-layouts" }));
      setStatus("status.restored");
      setStatusKind("success");
    } catch (error) {
      fail(error);
      setStatusKind("error");
    }
  };

  const applyLayout = async (layoutId: string) => {
    setIsApplying(true);
    setStatusKind("idle");
    setStatus("status.arranging");

    try {
      const preserveWindowSlots = settings.selectedLayoutId === layoutId;
      await selectThenApply(
        () => selectLayout(layoutId),
        async () => {
          const result = await request({
            action: "arrange-windows",
            layoutId,
            preserveWindowSlots,
          });
          setStatus("status.arranged", {
            count: result.arrangedCount,
            name: result.displayName,
          });
        },
      );
      setStatusKind("success");
      await loadContext();
    } catch (error) {
      fail(error);
      setStatusKind("error");
    } finally {
      setIsApplying(false);
    }
  };

  const arrangeLayoutSlot = async (
    layoutId: string,
    slotIndex: number,
    moveOnlyCurrent: boolean,
  ) => {
    setIsMovingWindow(true);
    setStatusKind("idle");
    setStatus(moveOnlyCurrent ? "status.moving" : "status.arranging");

    try {
      if (!moveOnlyCurrent) {
        await selectLayout(layoutId);
      }
      const result = await request({
        action: "arrange-layout-slot",
        layoutId,
        slotIndex,
        moveOnlyCurrent,
      });
      setStatus(moveOnlyCurrent ? "status.moved" : "status.arrangedSlot", {
        count: result.arrangedCount,
        index: slotIndex + 1,
        name: result.displayName,
      });
      setStatusKind("success");
      await loadContext();
    } catch (error) {
      fail(error);
      setStatusKind("error");
    } finally {
      setIsMovingWindow(false);
    }
  };

  const addCustomLayout = async () => {
    setIsCapturing(true);
    setStatusKind("idle");
    setStatus("status.capturing");

    try {
      const { layout, hasOverlaps } = await request({
        action: "capture-layout",
      });
      await loadSettings();
      setStatus(hasOverlaps ? "status.capturedOverlaps" : "status.captured", {
        id: layout.id,
        count: layout.windows.length,
      });
      setStatusKind(hasOverlaps ? "warning" : "success");
    } catch (error) {
      fail(error);
      setStatusKind("error");
    } finally {
      setIsCapturing(false);
    }
  };

  const openInSeparateWindow = async () => {
    await chrome.windows.create({
      url: `${chrome.runtime.getURL("src/popup/index.html")}?standalone=1`,
      type: "popup",
      width: 420,
      height: 640,
      focused: true,
    });
    window.close();
  };

  const dismissUpdateNotice = async () => {
    await Promise.all([
      chrome.storage.local.remove("updateNotice"),
      chrome.action.setBadgeText({ text: "" }),
    ]);
    setUpdateNotice(null);
  };

  return (
    <div
      className={cn(styles.container, isStandaloneWindow && styles.standalone)}
    >
      <header className={styles.header}>
        <div>
          <h1>{t("app.name")}</h1>
          <div className={styles.context}>{contextLabel}</div>
        </div>
        <div className={styles.headerActions}>
          {!isStandaloneWindow && (
            <button
              type="button"
              className={styles.iconButton}
              title={t("action.detach")}
              aria-label={t("action.detach")}
              onClick={() => void openInSeparateWindow().catch(fail)}
            >
              <OpenWindowIcon />
            </button>
          )}
          <button
            type="button"
            className={styles.iconButton}
            title={t("options.heading")}
            aria-label={t("options.heading")}
            onClick={() => void chrome.runtime.openOptionsPage().catch(fail)}
          >
            <SettingsIcon />
          </button>
        </div>
      </header>

      {updateNotice && (
        <div className={styles.updateNotice} role="status">
          <span>
            {t("update.notice", {
              previous: updateNotice.previousVersion,
              current: updateNotice.currentVersion,
            })}
          </span>
          <button
            type="button"
            className={styles.noticeClose}
            aria-label={t("update.dismiss")}
            onClick={() => void dismissUpdateNotice().catch(fail)}
          >
            ×
          </button>
        </div>
      )}

      <main className={styles.content}>
        <p
          role="status"
          className={cn(
            styles.status,
            statusKind === "success" && styles.statusSuccess,
            statusKind === "warning" && styles.statusWarning,
            statusKind === "error" && styles.statusError,
          )}
        >
          {status}
        </p>
        <div
          className={cn(
            styles.layoutGrid,
            settings.layouts.length > 6 && styles.layoutGridDense,
          )}
        >
          {settings.layouts.map((layout) => (
            <div key={layout.id} className={styles.layoutCardWrapper}>
              <div
                className={cn(
                  styles.layoutCard,
                  settings.selectedLayoutId === layout.id &&
                    styles.layoutCardSelected,
                )}
              >
                <button
                  type="button"
                  className={styles.layoutApply}
                  aria-label={t("layout.apply", { id: layout.id })}
                  disabled={
                    !ready ||
                    !settingsReady ||
                    isApplying ||
                    isCapturing ||
                    isMovingWindow
                  }
                  onClick={() => void applyLayout(layout.id)}
                />
                <LayoutPreview
                  t={t}
                  layout={layout}
                  disabled={
                    !ready ||
                    !settingsReady ||
                    isApplying ||
                    isCapturing ||
                    isMovingWindow
                  }
                  onSelectSlot={(slotIndex, moveOnlyCurrent) =>
                    void arrangeLayoutSlot(
                      layout.id,
                      slotIndex,
                      moveOnlyCurrent,
                    )
                  }
                />
              </div>
              <button
                type="button"
                className={styles.removeLayoutButton}
                disabled={
                  !ready ||
                  !settingsReady ||
                  isApplying ||
                  isCapturing ||
                  isMovingWindow
                }
                aria-label={t("layout.remove", { id: layout.id })}
                title={t("layout.remove", { id: layout.id })}
                onClick={(event) => {
                  event.stopPropagation();
                  void removeLayout(layout.id);
                }}
              >
                ×
              </button>
            </div>
          ))}
          {settings.layouts.length === 0 && (
            <div className={styles.emptyLayouts}>
              <span>{t("layout.empty")}</span>
              <button
                type="button"
                className={styles.emptyRestoreButton}
                disabled={!ready || !settingsReady}
                onClick={() => void restoreDefaultLayouts()}
              >
                {t("layout.restore")}
              </button>
            </div>
          )}
        </div>

        <div className={styles.layoutActions}>
          <button
            type="button"
            className={styles.addCustomButton}
            disabled={
              !ready ||
              !settingsReady ||
              isCapturing ||
              isApplying ||
              isMovingWindow
            }
            onClick={() => void addCustomLayout()}
          >
            {t(isCapturing ? "status.saving" : "layout.capture")}
          </button>
        </div>
      </main>
    </div>
  );
}

interface LayoutPreviewProps {
  t: ReturnType<typeof useUi>["t"];
  layout: WindowLayout;
  disabled: boolean;
  onSelectSlot: (slotIndex: number, moveOnlyCurrent: boolean) => void;
}

function LayoutPreview({
  t,
  layout,
  disabled,
  onSelectSlot,
}: LayoutPreviewProps) {
  return (
    <div className={styles.preview}>
      {layout.windows.map(({ position }, index) => (
        <button
          key={index}
          type="button"
          className={styles.previewSlot}
          disabled={disabled}
          aria-label={t("layout.slotLabel", {
            id: layout.id,
            index: index + 1,
          })}
          title={t("layout.slotHint")}
          onClick={(event) => {
            event.stopPropagation();
            onSelectSlot(index, event.shiftKey);
          }}
          style={{
            top: `${position.top * 100}%`,
            left: `${position.left * 100}%`,
            width: `${position.width * 100}%`,
            height: `${position.height * 100}%`,
          }}
        />
      ))}
    </div>
  );
}

function SettingsIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m9 3-.6 2.5-2.2 1.3L3.7 6l-2 3.4 1.9 1.7v2.6l-1.9 1.7 2 3.4 2.5-.8 2.2 1.3L9 22h4l.6-2.7 2.2-1.3 2.5.8 2-3.4-1.9-1.7v-2.6l1.9-1.7-2-3.4-2.5.8-2.2-1.3L13 3Z" />
      <circle cx="11" cy="12.5" r="3" />
    </svg>
  );
}

function OpenWindowIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="5" width="16" height="16" rx="2" />
      <path d="M14 3h7v7M21 3l-9 9" />
    </svg>
  );
}
