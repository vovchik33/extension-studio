import { useUi } from "../hooks/useUi";
import { useCallback, useEffect, useRef, useState } from "react";
import { TagFilterBar, toggleSelectedTag } from "../components/TagFilterBar";
import { useStorageSync } from "../hooks/useStorageSync";
import type {
  DisplayTab,
  DomainGroup,
  ExtensionUpdateNotice,
  FavoriteTab,
} from "../types";
import { cn } from "../utils/cn";
import { getCombinedGroupTabs, getGroupTabs } from "../utils/groupTabs";
import { moveTabsToWindow } from "../utils/moveTabsToWindow";
import { getEffectiveDomainGroups } from "../utils/defaultGroupsPolicy";
import { decodeDomainGroups } from "../utils/groupChanges";
import { collectUniqueTags, filterGroupsByTags, FAVORITE_GROUP_ID, UNKNOWN_GROUP_ID } from "../utils/specialGroups";
import { getFavoriteTabs, getStorageData, setFavoriteTabs, setStorageData } from "../utils/storage";
import { getFilterTags, isAllTagsSelected, normalizeSelectedTags, tagExistsInList } from "../utils/tags";
import styles from "./Popup.module.scss";

type ManualOverrides = Record<string, string | string[]>;

const isStandaloneWindow =
  new URLSearchParams(window.location.search).get("standalone") === "1";

async function getActiveBrowserTab(): Promise<chrome.tabs.Tab | undefined> {
  const browserWindow = isStandaloneWindow
    ? await chrome.windows.getLastFocused({ windowTypes: ["normal"] })
    : await chrome.windows.getCurrent();
  if (browserWindow.id === undefined) return undefined;

  return chrome.tabs
    .query({ active: true, windowId: browserWindow.id })
    .then((tabs) => tabs[0]);
}

export function Popup({ sidepanel = false }: { sidepanel?: boolean }) {
  const { t } = useUi("popup");
  const [domainGroups, setDomainGroups] = useState<DomainGroup[]>([]);
  const [favorites, setFavorites] = useState<FavoriteTab[]>([]);
  const [manualOverrides, setManualOverrides] = useState<ManualOverrides>({});
  const [defaultGroupsEnabled, setDefaultGroupsEnabled] = useState(true);
  const [tabs, setTabs] = useState<chrome.tabs.Tab[]>([]);
  const [currentTab, setCurrentTab] = useState<chrome.tabs.Tab | undefined>();
  const [selectedTags, setSelectedTags] = useState<string[]>(["all"]);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [updateNotice, setUpdateNotice] = useState<ExtensionUpdateNotice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollIdleTimeout = useRef<number | undefined>(undefined);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const groupListRef = useRef<HTMLDivElement>(null);
  const scrollThumbRef = useRef<HTMLDivElement>(null);

  const updateScrollThumb = useCallback(() => {
    const list = scrollBodyRef.current;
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
    const scrollProgress = Math.max(0, Math.min(1, list.scrollTop / scrollRange));
    const top = list.offsetTop + 2 + (trackHeight - thumbHeight) * scrollProgress;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.transform = `translateY(${top}px)`;
  }, []);

  const handleListScroll = useCallback(() => {
    updateScrollThumb();
    setIsScrolling(true);
    window.clearTimeout(scrollIdleTimeout.current);
    scrollIdleTimeout.current = window.setTimeout(() => setIsScrolling(false), 800);
  }, [updateScrollThumb]);

  useEffect(() => {
    const observer = new ResizeObserver(updateScrollThumb);
    if (scrollBodyRef.current) observer.observe(scrollBodyRef.current);
    if (groupListRef.current) observer.observe(groupListRef.current);
    updateScrollThumb();

    return () => {
      observer.disconnect();
      window.clearTimeout(scrollIdleTimeout.current);
    };
  }, [updateScrollThumb]);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [groups, favs, overrides, defaultGroups, allTabs, activeTab] = await Promise.all([
        getStorageData<DomainGroup[]>("domainGroups", []),
        getFavoriteTabs(),
        getStorageData<ManualOverrides>("manualOverrides", {}),
        getStorageData("defaultGroupsEnabled", true),
        chrome.tabs.query({ windowType: "normal" }),
        getActiveBrowserTab(),
      ]);

      setDomainGroups(groups);
      setFavorites(favs);
      setManualOverrides(overrides);
      setDefaultGroupsEnabled(defaultGroups);
      setTabs(allTabs);
      setCurrentTab(activeTab);
    } catch (err) {
      console.error(err);
      setError("Error listing groups.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void chrome.storage.local.get("updateNotice").then((result) => {
      setUpdateNotice((result.updateNotice as ExtensionUpdateNotice | undefined) ?? null);
    });

    const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      areaName
    ) => {
      if (areaName !== "local" || !changes.updateNotice) return;
      setUpdateNotice(
        (changes.updateNotice.newValue as ExtensionUpdateNotice | undefined) ?? null
      );
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  useEffect(() => {
    let refreshTimeout: ReturnType<typeof setTimeout> | undefined;

    const refreshTabs = () => {
      if (refreshTimeout) clearTimeout(refreshTimeout);
      refreshTimeout = setTimeout(() => {
        void Promise.all([
          chrome.tabs.query({ windowType: "normal" }),
          getActiveBrowserTab(),
        ])
          .then(([allTabs, activeTab]) => {
            setTabs(allTabs);
            setCurrentTab(activeTab);
          })
          .catch((error) => {
            console.error(error);
            setError("Error listing groups.");
          });
      }, 200);
    };

    chrome.tabs.onActivated.addListener(refreshTabs);
    chrome.tabs.onCreated.addListener(refreshTabs);
    chrome.tabs.onRemoved.addListener(refreshTabs);
    chrome.tabs.onUpdated.addListener(refreshTabs);
    chrome.tabs.onMoved.addListener(refreshTabs);
    chrome.tabs.onAttached.addListener(refreshTabs);
    chrome.tabs.onDetached.addListener(refreshTabs);

    return () => {
      if (refreshTimeout) clearTimeout(refreshTimeout);
      chrome.tabs.onActivated.removeListener(refreshTabs);
      chrome.tabs.onCreated.removeListener(refreshTabs);
      chrome.tabs.onRemoved.removeListener(refreshTabs);
      chrome.tabs.onUpdated.removeListener(refreshTabs);
      chrome.tabs.onMoved.removeListener(refreshTabs);
      chrome.tabs.onAttached.removeListener(refreshTabs);
      chrome.tabs.onDetached.removeListener(refreshTabs);
    };
  }, []);

  useEffect(() => {
    const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      areaName
    ) => {
      if (areaName !== "sync") return;

      let needsTabRefresh = false;

      if ("domainGroups" in changes) {
        try {
          setDomainGroups(decodeDomainGroups(changes.domainGroups.newValue));
        } catch {
          setError("Error listing groups.");
          return;
        }
        needsTabRefresh = true;
      }
      if ("manualOverrides" in changes) {
        setManualOverrides((changes.manualOverrides.newValue as ManualOverrides) ?? {});
        needsTabRefresh = true;
      }
      if ("defaultGroupsEnabled" in changes) {
        setDefaultGroupsEnabled((changes.defaultGroupsEnabled.newValue as boolean) ?? true);
        needsTabRefresh = true;
      }

      if (needsTabRefresh) {
        void chrome.tabs.query({ windowType: "normal" }).then(setTabs);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  useEffect(() => {
    void getStorageData<string[]>("popupSelectedTags", ["all"]).then((saved) => {
      setSelectedTags(normalizeSelectedTags(saved));
    });
  }, []);

  useStorageSync(["favorite_tabs"], loadData);

  useStorageSync(["popupSelectedTags"], () => {
    void getStorageData<string[]>("popupSelectedTags", ["all"]).then((saved) => {
      setSelectedTags(normalizeSelectedTags(saved));
    });
  });

  const effectiveGroups = getEffectiveDomainGroups(domainGroups, defaultGroupsEnabled);
  const activeGroups = effectiveGroups.filter((g) => g.active);
  const allTags = collectUniqueTags(activeGroups);

  useEffect(() => {
    setSelectedTags((prev) => {
      const normalized = normalizeSelectedTags(prev);

      if (isAllTagsSelected(normalized)) {
        const next = ["all"];
        if (prev.length === 1 && prev[0] === "all") return prev;
        void setStorageData("popupSelectedTags", next);
        return next;
      }

      const valid = getFilterTags(normalized).filter((tag) => tagExistsInList(tag, allTags));
      const next = valid.length === 0 ? ["all"] : valid;
      const prevFilters = getFilterTags(normalizeSelectedTags(prev));

      if (
        next.length === prevFilters.length &&
        next.every((tag, index) => tag === prevFilters[index])
      ) {
        return prev;
      }

      void setStorageData("popupSelectedTags", next);
      return next;
    });
  }, [allTags]);

  const filteredGroups = filterGroupsByTags(effectiveGroups, selectedTags);
  const openTabsCount = tabs.length;
  const hasHiddenTabMetadata = tabs.some((tab) => !tab.url && !tab.pendingUrl);
  const isCurrentTabFavorite = Boolean(
    currentTab?.url && favorites.some((f) => f.url === currentTab.url)
  );

  const handleTagToggle = (tag: string) => {
    setSelectedTags((prev) => {
      const next = toggleSelectedTag(prev, tag);
      void setStorageData("popupSelectedTags", next);
      return next;
    });
  };

  const handleTabClick = async (tab: DisplayTab) => {
    if (!tab.isOpen) {
      await chrome.tabs.create({ url: tab.url });
    } else if (typeof tab.id === "number") {
      await chrome.tabs.update(tab.id, { active: true });
      if (tab.windowId) {
        await chrome.windows.update(tab.windowId, { focused: true });
      }
    }
    await loadData();
  };

  const toggleFavorite = async (tab: DisplayTab, groupId: string) => {
    if (!tab.url) return;
    let nextFavorites = await getFavoriteTabs();
    const isFav = nextFavorites.some((f) => f.url === tab.url);

    if (isFav) {
      nextFavorites = nextFavorites.filter((f) => f.url !== tab.url);
    } else {
      let domain = "unknown";
      try {
        domain = new URL(tab.url).hostname;
      } catch {
        // ignore invalid URL
      }
      nextFavorites.push({
        url: tab.url,
        title: tab.title || tab.url,
        domain,
        favIconUrl: tab.favIconUrl || "",
        groupId,
      });
    }

    await setFavoriteTabs(nextFavorites);
    await loadData();
  };

  const toggleCurrentTabFavorite = async () => {
    if (!currentTab?.url) return;

    await toggleFavorite(
      {
        id: currentTab.id ?? currentTab.url,
        title: currentTab.title || currentTab.url,
        url: currentTab.url,
        favIconUrl: currentTab.favIconUrl,
        active: currentTab.active,
        isOpen: true,
        windowId: currentTab.windowId,
      },
      FAVORITE_GROUP_ID
    );
  };

  const handleAddCurrentTabToGroup = async (group: DomainGroup) => {
    if (!currentTab?.url) return;

    try {
      const overrides = await getStorageData<ManualOverrides>("manualOverrides", {});
      const currentVal = overrides[currentTab.url];
      let currentArr = Array.isArray(currentVal) ? currentVal : currentVal ? [currentVal] : [];
      if (!currentArr.includes(group.id)) {
        currentArr = [...currentArr, group.id].filter((id) => id !== "none");
      }
      overrides[currentTab.url] = currentArr;
      await setStorageData("manualOverrides", overrides);

      const domainToAdd = new URL(currentTab.url).hostname.toLowerCase();
      const nextGroups = domainGroups.map((g) => {
        if (g.id === group.id && !g.domains.includes(domainToAdd)) {
          return { ...g, domains: [...g.domains, domainToAdd] };
        }
        return g;
      });

      await setStorageData("domainGroups", nextGroups);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleRemoveCurrentTabFromGroup = async (group: DomainGroup) => {
    if (!currentTab?.url) return;

    try {
      const overrides = await getStorageData<ManualOverrides>("manualOverrides", {});
      const currentVal = overrides[currentTab.url];
      let currentArr = Array.isArray(currentVal) ? currentVal : currentVal ? [currentVal] : [];
      currentArr = currentArr.filter((id) => id !== group.id);
      if (currentArr.length === 0) currentArr = ["none"];
      overrides[currentTab.url] = currentArr;
      await setStorageData("manualOverrides", overrides);

      const domainToRemove = new URL(currentTab.url).hostname.toLowerCase();
      const nextGroups = domainGroups.map((g) => {
        if (g.id === group.id) {
          return {
            ...g,
            domains: g.domains.filter((d) => d.trim().toLowerCase() !== domainToRemove),
          };
        }
        return g;
      });

      await setStorageData("domainGroups", nextGroups);
      await loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleCloseGroupTabs = async (groupTabsList: chrome.tabs.Tab[]) => {
    const ids = groupTabsList.map((t) => t.id).filter((id): id is number => id !== undefined);
    if (ids.length > 0) {
      await chrome.tabs.remove(ids);
      await loadData();
    }
  };

  const handleFocusGroupTabs = async (group: DomainGroup) => {
    try {
      await chrome.runtime.sendMessage({
        action: "focus-group-in-window",
        groupId: group.id,
      });
      await loadData();
    } catch (err) {
      console.error("Error moving group tabs to separate window:", err);
    }
  };

  const mergeWindows = async () => {
    const allWindows = await chrome.windows.getAll({ populate: true });
    const currentWindow = await chrome.windows.getCurrent();
    const tabIdsToMove: number[] = [];

    allWindows.forEach((win) => {
      if (win.id === currentWindow.id || !win.tabs) return;
      win.tabs.forEach((tab) => {
        if (tab.id) tabIdsToMove.push(tab.id);
      });
    });

    if (tabIdsToMove.length > 0 && currentWindow.id) {
      await moveTabsToWindow(tabIdsToMove, currentWindow.id);
      await loadData();
    }
  };

  const closeAllTabsHandler = async () => {
    try {
      if (currentTab?.windowId === undefined) return;

      const response = await chrome.runtime.sendMessage({
        action: "close-all-tabs",
        windowId: currentTab.windowId,
      });

      if (!response?.success) {
        throw new Error(response?.error || t("Failed to close tabs"));
      }
    } catch (err) {
      console.error("Error closing all tabs:", err);
    }
  };

  const openInSeparateWindow = () => {
    void chrome.windows
      .create({
        url: `${chrome.runtime.getURL("src/popup/index.html")}?standalone=1`,
        type: "popup",
        width: 400,
        height: 600,
        focused: true,
      })
      .then(() => {
        if (!sidepanel) window.close();
      })
      .catch((error) => {
        console.error(error);
        setError("Unable to open separate window. Please try again.");
      });
  };

  const openSidebar = () => {
    if (currentTab?.windowId === undefined) return;

    // Call directly from the click handler to preserve Chrome's user gesture.
    void chrome.sidePanel
      .open({ windowId: currentTab.windowId })
      .then(() => window.close())
      .catch((error) => {
        console.error(error);
        setError("Unable to open sidebar. Please try again.");
      });
  };

  const dismissUpdateNotice = async () => {
    await Promise.all([
      chrome.storage.local.remove("updateNotice"),
      chrome.action.setBadgeText({ text: "" }),
    ]);
    setUpdateNotice(null);
  };

  return (
    <div className={cn(styles.container, (sidepanel || isStandaloneWindow) && styles.containerSidepanel)}>
      <div className={styles.chrome}>
        <div className={styles.header}>
          <div className={styles.headerTitleContainer}>
            <h1 className={styles.title}>{t("Tabs Groups Pro")}</h1>
          </div>
          <div className={styles.headerActions}>
            {!isStandaloneWindow && (
              <button
                type="button"
                className={styles.settingsBtn}
                title={t("Open in separate window")}
                aria-label={t("Open in separate window")}
                onClick={openInSeparateWindow}
              >
                <OpenWindowIcon />
              </button>
            )}
            <button
              type="button"
              className={cn(styles.settingsBtn, sidepanel && styles.viewActive)}
              title={t("Open in sidebar")}
              aria-label={t("Open in sidebar")}
              aria-pressed={sidepanel}
              disabled={sidepanel || currentTab?.windowId === undefined}
              onClick={openSidebar}
            >
              <SidebarIcon />
            </button>
            <button
              type="button"
              className={styles.settingsBtn}
              title={t("Options")}
              aria-label={t("Options")}
              onClick={() => chrome.runtime.openOptionsPage()}
            >
              <SettingsIcon />
            </button>
          </div>
        </div>

        {updateNotice && (
          <div className={styles.updateNotice} role="status">
            <div>
              <strong>{t("Updated to v{version}", {version: updateNotice.currentVersion})}</strong>
              <span>{t(" from v{version}", {version: updateNotice.previousVersion})}</span>
            </div>
            <button
              type="button"
              className={styles.updateNoticeClose}
              title={t("Dismiss update notification")}
              aria-label={t("Dismiss update notification")}
              onClick={() => void dismissUpdateNotice()}
            >
              <SmallCloseIcon />
            </button>
          </div>
        )}

        {hasHiddenTabMetadata && (
          <p className={styles.metadataNotice} role="status">
            {t("Open tabs are listed by ID. Domain grouping and adding favorites are unavailable.")}
          </p>
        )}

        <TagFilterBar tags={allTags} selectedTags={selectedTags} onToggle={handleTagToggle} variant="popup" />
      </div>

      <div
        ref={scrollBodyRef}
        className={styles.scrollBody}
        onScroll={handleListScroll}
      >
        <div ref={groupListRef} className={styles.groupList}>
        {error ? (
          <div className={styles.emptyState} role="alert">{t(error)}</div>
        ) : filteredGroups.length === 0 ? (
          <div className={styles.emptyState}>{t("No matching groups.")}</div>
        ) : (
          filteredGroups.map((group) => {
            const groupTabsList = getGroupTabs(
              group,
              tabs,
              favorites,
              filteredGroups,
              manualOverrides
            );
            const combinedTabsList = getCombinedGroupTabs(
              group,
              tabs,
              favorites,
              filteredGroups,
              manualOverrides
            );
            const isExpanded = expandedGroupId === group.id;
            const isCurrentTabInGroup = currentTab
              ? groupTabsList.some((t) => t.id === currentTab.id)
              : false;
            const isFavoriteGroup = group.id === FAVORITE_GROUP_ID;
            const isUnknownGroup = group.id === UNKNOWN_GROUP_ID;
            const isCurrentTabHighlighted = isFavoriteGroup ? isCurrentTabFavorite : isCurrentTabInGroup;
            const color = group.color || "#8b5cf6";

            return (
              <div key={group.id} className={styles.groupContainer}>
                <div className={styles.groupRow}>
                  <button
                    type="button"
                    className={styles.groupLeftBtn}
                    title={isExpanded ? t("Collapse Tabs") : t("Expand Tabs")}
                    onClick={() => setExpandedGroupId(isExpanded ? null : group.id)}
                  >
                    <span className={styles.groupColorDot} style={{ backgroundColor: color }} />
                    <span className={cn(styles.groupName, isCurrentTabHighlighted && styles.activeTabInGroup)}>
                      {group.id === FAVORITE_GROUP_ID ? t("Favorite") : group.id === UNKNOWN_GROUP_ID ? t("Unknown") : group.name}
                    </span>
                    <span className={cn(styles.groupCount, isCurrentTabHighlighted && styles.activeTabInGroup)}>
                      ({groupTabsList.length})
                    </span>
                  </button>

                  <div className={styles.groupActions}>
                    {isFavoriteGroup && (
                      <button
                        type="button"
                        className={cn(
                          styles.rowActionBtn,
                          isCurrentTabFavorite ? styles.removeTabBtn : styles.addTabBtn,
                          !currentTab?.url && styles.disabledBtn
                        )}
                        disabled={!currentTab?.url}
                        title={
                          isCurrentTabFavorite
                            ? t("Remove current tab from favorites")
                            : currentTab
                              ? t("Add current tab to favorites")
                              : t("No active tab selected")
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (currentTab) {
                            void toggleCurrentTabFavorite();
                          }
                        }}
                      >
                        {isCurrentTabFavorite ? <MinusIcon /> : <PlusIcon />}
                      </button>
                    )}
                    {!isUnknownGroup && !isFavoriteGroup && (
                      <button
                        type="button"
                        className={cn(
                          styles.rowActionBtn,
                          isCurrentTabInGroup ? styles.removeTabBtn : styles.addTabBtn,
                          !currentTab?.url && styles.disabledBtn
                        )}
                        disabled={!currentTab?.url}
                        title={
                          isCurrentTabInGroup
                            ? t("Remove current tab from group")
                            : currentTab
                              ? t("Add current tab to group")
                              : t("No active tab selected")
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isCurrentTabInGroup) {
                            void handleRemoveCurrentTabFromGroup(group);
                          } else if (currentTab) {
                            void handleAddCurrentTabToGroup(group);
                          }
                        }}
                      >
                        {isCurrentTabInGroup ? <MinusIcon /> : <PlusIcon />}
                      </button>
                    )}
                    <button
                      type="button"
                      className={cn(styles.rowActionBtn, styles.closeBtn)}
                      title={t("Close Tabs in Group")}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCloseGroupTabs(groupTabsList);
                      }}
                    >
                      <CloseIcon />
                    </button>
                    <button
                      type="button"
                      className={cn(styles.rowActionBtn, styles.focusBtn)}
                      title={t("Move Group Tabs to Separate Window")}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleFocusGroupTabs(group);
                      }}
                    >
                      <FocusIcon />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className={styles.expandedTabsList}>
                    {combinedTabsList.length === 0 ? (
                      <div className={cn(styles.emptyState, styles.compact)}>{t("No tabs in this group.")}</div>
                    ) : (
                      combinedTabsList.map((tab) => (
                        <div key={String(tab.id)} className={styles.expandedTabItem}>
                          <div className={styles.tabInfoLeft}>
                            {(tab.url || tab.favIconUrl) && <img
                              className={styles.tabFavicon}
                              src={
                                tab.favIconUrl ||
                                `https://www.google.com/s2/favicons?sz=64&domain=${
                                  tab.url ? new URL(tab.url).hostname : "about:blank"
                                }`
                              }
                              alt=""
                              onError={(e) => {
                                (e.target as HTMLImageElement).src =
                                  "https://www.google.com/s2/favicons?sz=64&domain=about:blank";
                              }}
                            />}
                            <button
                              type="button"
                              className={cn(
                                styles.tabTitleBtn,
                                tab.active && styles.activeTab,
                                !tab.isOpen && styles.closedTab
                              )}
                              title={tab.url}
                              onClick={() => void handleTabClick(tab)}
                            >
                              {tab.title || tab.url || t("Tab {id}", {id: tab.id})}
                              {!tab.isOpen && <span className={styles.closedLabel}>{t("(closed)")}</span>}
                            </button>
                          </div>
                          <div className={styles.tabActions}>
                            <button
                              type="button"
                              className={styles.tabFlagBtn}
                              disabled={!tab.url}
                              title={
                                tab.isFavorite
                                  ? t("Unflag / Unmark as favorite")
                                  : t("Flag / Mark as favorite")
                              }
                              onClick={() => void toggleFavorite(tab, group.id)}
                            >
                              <FlagIcon filled={!!tab.isFavorite} />
                            </button>
                            <button
                              type="button"
                              className={styles.tabCloseBtn}
                              disabled={!tab.isOpen}
                              title={tab.isOpen ? t("Close Tab") : t("Tab is closed")}
                              onClick={() => {
                                if (tab.isOpen && typeof tab.id === "number") {
                                  void chrome.tabs.remove(tab.id).then(loadData);
                                }
                              }}
                            >
                              <SmallCloseIcon />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        </div>
      </div>

      <div
        ref={scrollThumbRef}
        className={cn(styles.scrollThumb, isScrolling && styles.scrolling)}
        aria-hidden="true"
      />

      <div className={styles.footer}>
        <div className={styles.footerButtonsGrid}>
          <button
            type="button"
            className={cn(styles.footerBtn, styles.footerBtnMerge)}
            title={t("Merge all tabs from all windows into a single window")}
            onClick={() => void mergeWindows()}
          >
            <LayersIcon />
            <span>{t("Merge Tabs ({count})", {count: openTabsCount})}</span>
          </button>
          <button
            type="button"
            className={cn(styles.footerBtn, styles.footerBtnClose)}
            title={t("Close all open tabs in every window")}
            onClick={() => void closeAllTabsHandler()}
          >
            <TrashIcon />
            <span>{t("Close All")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function LayersIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="m12 3-10 5 10 5 10-5-10-5Z" />
      <path d="m2 17 10 5 10-5" />
      <path d="m2 12 10 5 10-5" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg className={styles.iconMd} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function OpenWindowIcon() {
  return (
    <svg className={styles.iconMd} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="5" width="16" height="16" rx="2" />
      <path d="M14 3h7v7" />
      <path d="m21 3-9 9" />
    </svg>
  );
}

function SidebarIcon() {
  return (
    <svg className={styles.iconMd} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
      <path d="M15 5h5v14h-5z" fill="currentColor" fillOpacity="0.2" stroke="none" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function FocusIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="7" y1="17" x2="17" y2="7" />
      <polyline points="7 7 17 7 17 17" />
    </svg>
  );
}

function FlagIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      className={cn(styles.iconSm, filled ? styles.flagIconFilled : styles.flagIconEmpty)}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

function SmallCloseIcon() {
  return (
    <svg className={styles.iconXs} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className={styles.iconSm} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  );
}
