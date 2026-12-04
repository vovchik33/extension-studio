import { useCallback, useEffect, useRef, useState } from "react";
import { LanguageSelect, ThemeSelect } from "@extensions/ui";
import "@extensions/ui/styles";
import {
  BOOKMARK_PREFERENCES_KEY,
  collectCategories,
  collectFolders,
  DEFAULT_BOOKMARK_PREFERENCES,
  normalizeBookmarkPreferences,
  type BookmarkCategory,
  type BookmarkPreferences,
  type FolderOption,
} from "./bookmarks";
import { themes, languageOptions } from "./config";
import { useUi } from "./hooks/useUi";
import { watchActiveSplit } from "./activeSplit";
import styles from "./App.module.scss";

type AppPage = "popup" | "options";

export function App({ page }: { page: AppPage }) {
  const ui = useUi();

  if (page === "options") {
    return <SettingsPage ui={ui} />;
  }

  return <BookmarkBrowser ui={ui} />;
}

function SettingsPage({
  ui,
}: {
  ui: ReturnType<typeof useUi>;
}) {
  const { preferences, ready, error, save, t } = ui;

  return (
    <main className={styles.settingsPage}>
      <h1>{t("app.name")}</h1>
      <p>{t("ui.settings")}</p>
      {error && <p className={styles.error} role="alert">{t("ui.error")}</p>}
      {!ready && <p role="status">{t("ui.loading")}</p>}
      <fieldset disabled={!ready}>
        <label>
          {t("ui.theme")}
          <ThemeSelect
            availableThemes={themes}
            value={preferences.theme}
            onValueChange={(theme) => save({ theme })}
            labelForTheme={(theme) => t(`theme.${theme}`)}
          />
        </label>
        <label>
          {t("ui.language")}
          <LanguageSelect
            availableLanguages={languageOptions}
            value={preferences.language}
            onValueChange={(language) => save({ language })}
          />
        </label>
      </fieldset>
      <p className={styles.note}>{t("settings.savedAutomatically")}</p>
    </main>
  );
}

function BookmarkBrowser({
  ui,
}: {
  ui: ReturnType<typeof useUi>;
}) {
  const { t } = ui;
  const sidePanel = location.pathname.includes("/sidepanel/");
  const [folders, setFolders] = useState<FolderOption[]>([]);
  const [preferences, setPreferences] = useState<BookmarkPreferences>(
    DEFAULT_BOOKMARK_PREFERENCES,
  );
  const [categories, setCategories] = useState<BookmarkCategory[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [preferenceError, setPreferenceError] = useState(false);
  const [bookmarkError, setBookmarkError] = useState(false);
  const [splitError, setSplitError] = useState<"unsupported" | "failed" | "closeFailed">();
  const [viewError, setViewError] = useState(false);
  const [settingsError, setSettingsError] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);
  const loadRequest = useRef(0);
  const [windowId, setWindowId] = useState<number>();
  const [activeSplit, setActiveSplit] = useState<boolean>();
  const [switchingView, setSwitchingView] = useState(true);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollIdleTimeout = useRef<number | undefined>(undefined);
  const bookmarkListRef = useRef<HTMLElement>(null);
  const bookmarkContentRef = useRef<HTMLDivElement>(null);
  const scrollThumbRef = useRef<HTMLDivElement>(null);

  const updateScrollThumb = useCallback(() => {
    const list = bookmarkListRef.current;
    const thumb = scrollThumbRef.current;
    if (!list || !thumb) return;

    const trackHeight = Math.max(0, list.clientHeight - 4);
    const scrollRange = list.scrollHeight - list.clientHeight;
    if (scrollRange <= 0 || trackHeight === 0) {
      thumb.style.height = "0px";
      return;
    }

    const thumbHeight = Math.min(
      trackHeight,
      Math.max(24, (trackHeight * list.clientHeight) / list.scrollHeight),
    );
    const progress = Math.max(0, Math.min(1, list.scrollTop / scrollRange));
    const top = list.offsetTop + 2 + (trackHeight - thumbHeight) * progress;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translateY(${top}px)`;
  }, []);

  useEffect(() => {
    if (windowId === undefined) return;
    return watchActiveSplit(windowId, setActiveSplit, (error) => {
      console.error("Could not identify the active tab:", error);
      setSplitError("failed");
    });
  }, [windowId]);

  function handleListScroll() {
    updateScrollThumb();
    setIsScrolling(true);
    window.clearTimeout(scrollIdleTimeout.current);
    scrollIdleTimeout.current = window.setTimeout(() => setIsScrolling(false), 800);
  }

  useEffect(() => {
    const observer = new ResizeObserver(updateScrollThumb);
    if (bookmarkListRef.current) observer.observe(bookmarkListRef.current);
    if (bookmarkContentRef.current) observer.observe(bookmarkContentRef.current);
    updateScrollThumb();
    return () => {
      observer.disconnect();
      window.clearTimeout(scrollIdleTimeout.current);
    };
  }, [updateScrollThumb]);

  useEffect(() => {
    let active = true;
    void chrome.windows
      .getCurrent()
      .then(async (currentWindow) => {
        if (typeof currentWindow.id !== "number") {
          throw new Error("Could not identify the current browser window.");
        }
        const response = await chrome.runtime.sendMessage({
          type: "bookmark:set-display-mode",
          mode: sidePanel ? "sidepanel" : "popup",
        });
        if (!response?.ok) {
          throw new Error(response?.error || "Could not save the display mode.");
        }
        if (active) {
          setWindowId(currentWindow.id);
          setSwitchingView(false);
        }
      })
      .catch((error: unknown) => {
        console.error("Could not identify the current browser window:", error);
        if (active) setViewError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function savePreferences(
    patch: Partial<BookmarkPreferences>,
  ): Promise<boolean> {
    setPreferences((current) =>
      normalizeBookmarkPreferences({ ...current, ...patch }),
    );
    setPreferenceError(false);

    try {
      const response = await chrome.runtime.sendMessage({
        type: "bookmark:save-preferences",
        patch,
      });
      if (!response?.ok) {
        throw new Error(response?.error || "Could not save preferences.");
      }
      setPreferences(normalizeBookmarkPreferences(response.preferences));
      return true;
    } catch (error) {
      console.error("Could not save bookmark preferences:", error);
      setPreferenceError(true);
      return false;
    }
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        const [saved, tree] = await Promise.all([
          chrome.storage.local.get(BOOKMARK_PREFERENCES_KEY),
          chrome.bookmarks.getTree(),
        ]);
        if (!active) return;

        const folderOptions = collectFolders(tree);
        const savedPreferences = normalizeBookmarkPreferences(
          saved[BOOKMARK_PREFERENCES_KEY],
        );
        const selectedFolderId = folderOptions.some(
          (folder) => folder.id === savedPreferences.selectedFolderId,
        )
          ? savedPreferences.selectedFolderId
          : (folderOptions[0]?.id ?? "");

        setFolders(folderOptions);
        setPreferences({ ...savedPreferences, selectedFolderId });
        setReady(true);

        if (selectedFolderId !== savedPreferences.selectedFolderId) {
          await savePreferences({ selectedFolderId });
        }
      } catch (error) {
        console.error("Could not load bookmark folders:", error);
        if (active) {
          setLoadError(t("bookmark.loadFoldersFailed"));
          setReady(true);
        }
      }
    }

    void initialize();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const changed = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      const change = changes[BOOKMARK_PREFERENCES_KEY];
      if (area !== "local" || !change) return;

      const next = normalizeBookmarkPreferences(change.newValue);
      if (!ready || !next.selectedFolderId || folders.some(
        (folder) => folder.id === next.selectedFolderId,
      )) {
        setPreferences(next);
        return;
      }

      void chrome.bookmarks
        .getTree()
        .then((tree) => {
          if (!active) return;
          const refreshedFolders = collectFolders(tree);
          const selectedFolderId = refreshedFolders.some(
            (folder) => folder.id === next.selectedFolderId,
          )
            ? next.selectedFolderId
            : (refreshedFolders[0]?.id ?? "");
          setFolders(refreshedFolders);
          setPreferences({ ...next, selectedFolderId });
          if (selectedFolderId !== next.selectedFolderId) {
            void savePreferences({ selectedFolderId });
          }
        })
        .catch((error: unknown) => {
          console.error("Could not refresh bookmark folders:", error);
          if (active) setLoadError(t("bookmark.loadFoldersFailed"));
        });
    };

    chrome.storage.onChanged.addListener(changed);
    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, [folders, ready]);

  useEffect(() => {
    if (!ready) return;
    const requestId = ++loadRequest.current;

    if (!preferences.selectedFolderId) {
      setCategories([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(undefined);
    void chrome.bookmarks
      .getSubTree(preferences.selectedFolderId)
      .then((nodes) => {
        if (requestId !== loadRequest.current) return;
        const folder = nodes[0];
        if (!folder) {
          throw new Error("The selected bookmark folder no longer exists.");
        }
        setCategories(collectCategories(folder));
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (requestId !== loadRequest.current) return;
        console.error("Could not load bookmarks:", error);
        setCategories([]);
        setLoadError(t("bookmark.loadBookmarksFailed"));
        setLoading(false);
      });
  }, [preferences.selectedFolderId, ready, reloadVersion]);

  async function openBookmark(url: string) {
    setBookmarkError(false);
    setSplitError(undefined);
    try {
      const response = await chrome.runtime.sendMessage({
        type: "bookmark:open-url",
        url,
        openInNewTab: preferences.openInNewTab,
      });
      if (!response?.ok) {
        throw new Error(response?.error || "Could not open this bookmark.");
      }
      if (!sidePanel) window.close();
    } catch (error) {
      console.error("Could not open bookmark:", error);
      setBookmarkError(true);
    }
  }

  async function openSplitBookmark(url: string) {
    setBookmarkError(false);
    setSplitError(undefined);
    if (!("createSplit" in chrome.tabs) || typeof chrome.tabs.createSplit !== "function") {
      setSplitError("unsupported");
      return;
    }
    try {
      if (windowId === undefined) {
        throw new Error("Could not identify the current browser window.");
      }
      const response = await chrome.runtime.sendMessage({
        type: "bookmark:open-split",
        url,
        windowId,
      });
      if (!response?.ok) {
        if (response?.code === "close-split-tab-failed") {
          console.error("Could not close the previous split tab:", response.error);
          setSplitError("closeFailed");
          return;
        }
        throw new Error(response?.error || "Could not open split view.");
      }
    } catch (error) {
      console.error("Could not open bookmark in split view:", error);
      setSplitError("failed");
    }
  }

  async function switchView() {
    setViewError(false);
    setSwitchingView(true);
    if (sidePanel) {
      try {
        if (windowId === undefined) {
          throw new Error("Could not identify the current browser window.");
        }
        const response = await chrome.runtime.sendMessage({
          type: "bookmark:open-popup",
          windowId,
        });
        if (!response?.ok) {
          throw new Error(response?.error || "Could not open the popup.");
        }
      } catch (error) {
        console.error("Could not switch to popup:", error);
        setViewError(true);
      } finally {
        setSwitchingView(false);
      }
      return;
    }

    let opened = false;
    try {
      if (windowId === undefined) {
        throw new Error("Could not identify the current browser window.");
      }
      await chrome.sidePanel.open({ windowId });
      opened = true;
      const response = await chrome.runtime.sendMessage({
        type: "bookmark:set-display-mode",
        mode: "sidepanel",
      });
      if (!response?.ok) {
        throw new Error(response?.error || "Could not save the side panel preference.");
      }
      window.close();
    } catch (error) {
      console.error("Could not switch to side panel:", error);
      try {
        const response = await chrome.runtime.sendMessage({
          type: "bookmark:set-display-mode",
          mode: opened ? "sidepanel" : "popup",
        });
        if (!response?.ok) {
          throw new Error(response?.error || "Could not restore the display mode.");
        }
      } catch (restoreError) {
        console.error("Could not restore the display mode:", restoreError);
      }
      setViewError(true);
    } finally {
      setSwitchingView(false);
    }
  }

  function toggleAll(open: boolean) {
    const visibleIds = new Set(categories.map((category) => category.id));
    const expandedFolderIds = preferences.expandedFolderIds.filter(
      (id) => !visibleIds.has(id),
    );
    if (open) expandedFolderIds.push(...visibleIds);
    void savePreferences({ expandedFolderIds });
  }

  function toggleCategory(categoryId: string, open: boolean) {
    const expanded = new Set(preferences.expandedFolderIds);
    if (open) expanded.add(categoryId);
    else expanded.delete(categoryId);
    void savePreferences({ expandedFolderIds: [...expanded] });
  }

  return (
    <main className={`${styles.browser} ${sidePanel ? styles.sidePanel : ""}`}>
      <header className={styles.header}>
        <div className={styles.titleRow}>
          <h1>{t("app.name")}</h1>
          <div className={styles.headerActions}>
            <button
              type="button"
              disabled={!ready || !preferences.selectedFolderId || loading}
              onClick={() => setReloadVersion((version) => version + 1)}
              aria-label={t("bookmark.reload")}
              title={t("bookmark.reload")}
            >
              <HeaderIcon kind="reload" />
            </button>
            <button
              type="button"
              disabled={!categories.length}
              onClick={() => toggleAll(true)}
              aria-label={t("bookmark.expandAll")}
              title={t("bookmark.expandAll")}
            >
              <HeaderIcon kind="expand" />
            </button>
            <button
              type="button"
              disabled={!categories.length}
              onClick={() => toggleAll(false)}
              aria-label={t("bookmark.collapseAll")}
              title={t("bookmark.collapseAll")}
            >
              <HeaderIcon kind="collapse" />
            </button>
            <button
              type="button"
              disabled={windowId === undefined || switchingView}
              onClick={switchView}
              aria-label={t(sidePanel ? "bookmark.openPopup" : "bookmark.openSidePanel")}
              title={t(sidePanel ? "bookmark.openPopup" : "bookmark.openSidePanel")}
            >
              <HeaderIcon kind={sidePanel ? "popup" : "sidepanel"} />
            </button>
            <button
              type="button"
              aria-label={t("ui.openSettings")}
              title={t("ui.openSettings")}
              onClick={() => {
                setSettingsError(false);
                void chrome.runtime.openOptionsPage().catch((error: unknown) => {
                  console.error("Could not open settings:", error);
                  setSettingsError(true);
                });
              }}
            >
              <HeaderIcon kind="settings" />
            </button>
          </div>
        </div>
        <label className={styles.folderLabel} htmlFor="source-folder">
          {t("bookmark.selectFolder")}
        </label>
        <div className={styles.folderRow}>
          <select
            id="source-folder"
            value={preferences.selectedFolderId}
            disabled={!ready || folders.length === 0}
            onChange={(event) => {
              const selectedFolderId = event.currentTarget.value;
              setPreferences((current) => ({ ...current, selectedFolderId }));
              void savePreferences({ selectedFolderId });
            }}
          >
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>{folder.path}</option>
            ))}
          </select>
        </div>
        {viewError && <p className={styles.error} role="alert">{t("bookmark.viewFailed")}</p>}
        {settingsError && (
          <p className={styles.error} role="alert">{t("bookmark.settingsFailed")}</p>
        )}
        {preferenceError && (
          <p className={styles.error} role="alert">{t("bookmark.savePreferencesFailed")}</p>
        )}
      </header>

      <section
        ref={bookmarkListRef}
        className={styles.bookmarkList}
        aria-label={t("bookmark.listLabel")}
        onScroll={handleListScroll}
      >
        <div ref={bookmarkContentRef}>
        {loadError && <p className={styles.message} role="alert">{loadError}</p>}
        {!loadError && !ready && <p className={styles.message} role="status">{t("bookmark.loading")}</p>}
        {!loadError && ready && loading && (
          <p className={styles.message} role="status">{t("bookmark.loading")}</p>
        )}
        {!loadError && ready && !loading && folders.length === 0 && (
          <p className={styles.message}>{t("bookmark.noFolders")}</p>
        )}
        {!loadError && ready && !loading && folders.length > 0 && categories.length === 0 && (
          <p className={styles.message}>{t("bookmark.noBookmarks")}</p>
        )}
        {!loadError && categories.map((category) => (
          <details
            className={styles.category}
            key={category.id}
            open={preferences.expandedFolderIds.includes(category.id)}
            onToggle={(event) => {
              const open = event.currentTarget.open;
              if (open !== preferences.expandedFolderIds.includes(category.id)) {
                toggleCategory(category.id, open);
              }

            }}
          >
            <summary>{category.path}</summary>
            <ul className={styles.bookmarkGrid}>
              {category.bookmarks.map((bookmark) => (
                <li key={bookmark.id}>
                  <button
                    className={styles.bookmarkTile}
                    type="button"
                    title={`${bookmark.title || bookmark.url}\n${bookmark.url}`}
                    onClick={() => void openBookmark(bookmark.url ?? "")}
                  >
                    <img
                      className={styles.bookmarkIcon}
                      src={faviconUrl(bookmark.url ?? "")}
                      alt=""
                      width="24"
                      height="24"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = chrome.runtime.getURL("bookmark.svg");
                      }}
                    />
                    <span className={styles.bookmarkTitle}>
                      {bookmark.title || bookmark.url}
                    </span>
                    <span className={styles.bookmarkUrl}>{bookmark.url}</span>
                  </button>
                  <button
                    className={styles.splitButton}
                    type="button"
                    disabled={windowId === undefined || activeSplit === undefined}
                    aria-label={`${t(activeSplit ? "bookmark.replaceSplitWithTab" : "bookmark.openSplit")}: ${bookmark.title || bookmark.url}`}
                    title={t(activeSplit ? "bookmark.replaceSplitWithTab" : "bookmark.openSplit")}
                    onClick={() => void openSplitBookmark(bookmark.url ?? "")}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"
                      strokeLinejoin="round" aria-hidden="true" focusable="false">
                      {activeSplit ? (
                        <path d="M4 12h16M14 6l6 6-6 6" />
                      ) : (
                        <>
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <path d="M12 4v16" />
                        </>
                      )}
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ))}
        </div>
      </section>
      <div
        ref={scrollThumbRef}
        className={`${styles.scrollThumb} ${isScrolling ? styles.scrolling : ""}`}
        aria-hidden="true"
      />

      <footer className={styles.footer}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={preferences.openInNewTab}
            onChange={(event) =>
              void savePreferences({ openInNewTab: event.currentTarget.checked })
            }
          />
          {t("bookmark.openInNewTab")}
        </label>
        {bookmarkError && (
          <p className={styles.error} role="alert">{t("bookmark.openFailed")}</p>
        )}
        {splitError && (
          <p className={styles.error} role="alert">
            {t(splitError === "unsupported" ? "bookmark.splitUnsupported" : splitError === "closeFailed" ? "bookmark.splitCloseFailed" : "bookmark.splitFailed")}
          </p>
        )}
      </footer>
    </main>
  );
}

function faviconUrl(url: string) {
  const favicon = new URL(chrome.runtime.getURL("/_favicon/"));
  favicon.searchParams.set("pageUrl", url);
  favicon.searchParams.set("size", "32");
  return favicon.href;
}

function HeaderIcon({
  kind,
}: {
  kind: "popup" | "sidepanel" | "settings" | "reload" | "expand" | "collapse";
}) {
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
      {kind === "reload" && (
        <path d="M20 7v5h-5M20 12a8 8 0 1 0-2.3 5.7" />
      )}
      {kind === "expand" && (
        <path d="m6 9 6-6 6 6M6 15l6 6 6-6" />
      )}
      {kind === "collapse" && (
        <path d="m6 4 6 6 6-6M6 20l6-6 6 6" />
      )}
      {kind === "popup" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 8h18M10 16l4-4M10 12h4v4" />
        </>
      )}
      {kind === "sidepanel" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M15 4v16M7 9l3 3-3 3M5 12h5" />
        </>
      )}
      {kind === "settings" && (
        <>
          <path d="m9 3-.6 2.5-2.2 1.3L3.7 6l-2 3.4 1.9 1.7v2.6l-1.9 1.7 2 3.4 2.5-.8 2.2 1.3L9 22h4l.6-2.7 2.2-1.3 2.5.8 2-3.4-1.9-1.7v-2.6l1.9-1.7-2-3.4-2.5.8-2.2-1.3L13 3Z" />
          <circle cx="11" cy="12.5" r="3" />
        </>
      )}
    </svg>
  );
}
