import { tabMatchesGroup } from "../matchTabToGroup";
import type { DisplayTab, DomainGroup, FavoriteTab } from "../types";
import { FAVORITE_GROUP_ID, UNKNOWN_GROUP_ID } from "./specialGroups";

type ManualOverrides = Record<string, string | string[]>;

function getTabUrl(tab: chrome.tabs.Tab): string | undefined {
  return tab.url || tab.pendingUrl;
}

function isEligibleTab(tab: chrome.tabs.Tab): boolean {
  const url = getTabUrl(tab);
  return Boolean(
    url &&
      !url.startsWith("chrome://") &&
      !url.startsWith("chrome-extension://")
  );
}

function overrideIncludesGroup(
  overrideGroupId: string | string[] | undefined,
  groupId: string
): boolean {
  if (!overrideGroupId) return false;
  const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
  return arr.includes(groupId);
}

function getVisibleStandardGroupIds(filteredGroups: DomainGroup[]): Set<string> {
  return new Set(
    filteredGroups
      .filter((g) => g.id !== UNKNOWN_GROUP_ID && g.id !== FAVORITE_GROUP_ID)
      .map((g) => g.id)
  );
}

/** Manual overrides pointing at tag-filtered-out groups are ignored for assignment. */
function getVisibleOverrideGroupIds(
  overrideGroupId: string | string[] | undefined,
  visibleStandardGroupIds: Set<string>
): string[] {
  if (!overrideGroupId) return [];

  const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
  return arr.filter(
    (id) => id === UNKNOWN_GROUP_ID || id === "none" || visibleStandardGroupIds.has(id)
  );
}

export function getGroupTabs(
  group: DomainGroup,
  tabs: chrome.tabs.Tab[],
  favorites: FavoriteTab[],
  filteredGroups: DomainGroup[],
  manualOverrides: ManualOverrides
): chrome.tabs.Tab[] {
  const eligibleTabs = tabs.filter(isEligibleTab);

  if (group.id === FAVORITE_GROUP_ID) {
    return eligibleTabs.filter((tab) => favorites.some((f) => f.url === tab.url));
  }

  if (group.id === UNKNOWN_GROUP_ID) {
    const visibleStandardGroupIds = getVisibleStandardGroupIds(filteredGroups);
    const otherFilteredGroups = filteredGroups.filter(
      (g) => g.id !== UNKNOWN_GROUP_ID && g.id !== FAVORITE_GROUP_ID
    );

    return eligibleTabs.filter((tab) => {
      const tabUrl = getTabUrl(tab);
      if (!tabUrl) return false;

      const visibleOverrides = getVisibleOverrideGroupIds(
        manualOverrides[tabUrl],
        visibleStandardGroupIds
      );
      if (visibleOverrides.length > 0) {
        const hasExplicitVisibleGroups = visibleOverrides.some(
          (id) => id !== UNKNOWN_GROUP_ID && id !== "none"
        );
        if (hasExplicitVisibleGroups) return false;
        if (visibleOverrides.includes(UNKNOWN_GROUP_ID) || visibleOverrides.includes("none")) {
          return true;
        }
      }

      return !otherFilteredGroups.some((og) => {
        try {
          return tabMatchesGroup(tabUrl, tab.title || "", og);
        } catch {
          return false;
        }
      });
    });
  }

  const visibleStandardGroupIds = getVisibleStandardGroupIds(filteredGroups);

  return eligibleTabs.filter((tab) => {
    const tabUrl = getTabUrl(tab);
    if (!tabUrl) return false;

    try {
      const visibleOverrides = getVisibleOverrideGroupIds(
        manualOverrides[tabUrl],
        visibleStandardGroupIds
      );
      if (visibleOverrides.length > 0) {
        if (visibleOverrides.includes(group.id)) return true;
        const hasManualAssignments = visibleOverrides.some((id) => id !== UNKNOWN_GROUP_ID);
        if (hasManualAssignments) return false;
      }

      return tabMatchesGroup(tabUrl, tab.title || "", group);
    } catch {
      return false;
    }
  });
}

/** Open tabs to move into a new window — matches all group domains; other overrides do not exclude. */
export function getGroupTabsForWindowMove(
  group: DomainGroup,
  tabs: chrome.tabs.Tab[],
  favorites: FavoriteTab[],
  filteredGroups: DomainGroup[],
  manualOverrides: ManualOverrides
): chrome.tabs.Tab[] {
  if (group.id === FAVORITE_GROUP_ID || group.id === UNKNOWN_GROUP_ID) {
    return getGroupTabs(group, tabs, favorites, filteredGroups, manualOverrides);
  }

  return tabs.filter((tab) => {
    const tabUrl = getTabUrl(tab);
    if (!isEligibleTab(tab) || !tabUrl) return false;

    if (overrideIncludesGroup(manualOverrides[tabUrl], group.id)) {
      return true;
    }

    try {
      return tabMatchesGroup(tabUrl, tab.title || "", group);
    } catch {
      return false;
    }
  });
}

export function getCombinedGroupTabs(
  group: DomainGroup,
  tabs: chrome.tabs.Tab[],
  favorites: FavoriteTab[],
  filteredGroups: DomainGroup[],
  manualOverrides: ManualOverrides
): DisplayTab[] {
  const openTabs = getGroupTabs(group, tabs, favorites, filteredGroups, manualOverrides);

  const openTabsWithFavInfo: DisplayTab[] = openTabs.map((ot) => ({
    id: ot.id!,
    title: ot.title || ot.url || "",
    url: ot.url!,
    favIconUrl: ot.favIconUrl,
    active: ot.active,
    isFavorite: favorites.some((f) => f.url === ot.url),
    isOpen: true,
    windowId: ot.windowId,
  }));

  const closedFavorites: DisplayTab[] = favorites
    .filter((f) => !openTabs.some((ot) => ot.url === f.url))
    .filter((f) =>
      closedFavoriteBelongsToGroup(f, group, favorites, filteredGroups, manualOverrides)
    )
    .map((f) => ({
      id: `fav-${f.url}`,
      title: f.title,
      url: f.url,
      favIconUrl: f.favIconUrl,
      active: false,
      isFavorite: true,
      isOpen: false,
    }));

  return [...openTabsWithFavInfo, ...closedFavorites];
}

function closedFavoriteBelongsToGroup(
  favorite: FavoriteTab,
  group: DomainGroup,
  favorites: FavoriteTab[],
  filteredGroups: DomainGroup[],
  manualOverrides: ManualOverrides
): boolean {
  if (group.id === FAVORITE_GROUP_ID) {
    return true;
  }

  if (favorite.groupId === group.id) {
    return true;
  }

  const syntheticTab = { url: favorite.url, title: favorite.title } as chrome.tabs.Tab;
  return (
    getGroupTabs(group, [syntheticTab], favorites, filteredGroups, manualOverrides).length > 0
  );
}
