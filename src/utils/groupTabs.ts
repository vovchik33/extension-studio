import { tabMatchesGroup } from "../matchTabToGroup";
import type { DisplayTab, DomainGroup, FavoriteTab } from "../types";
import { FAVORITE_GROUP_ID, UNKNOWN_GROUP_ID } from "./specialGroups";

type ManualOverrides = Record<string, string | string[]>;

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
  const eligibleTabs = tabs.filter(
    (t) => t.url && !t.url.startsWith("chrome://") && !t.url.startsWith("chrome-extension://")
  );

  if (group.id === FAVORITE_GROUP_ID) {
    return eligibleTabs.filter((tab) => favorites.some((f) => f.url === tab.url));
  }

  if (group.id === UNKNOWN_GROUP_ID) {
    const visibleStandardGroupIds = getVisibleStandardGroupIds(filteredGroups);
    const otherFilteredGroups = filteredGroups.filter(
      (g) => g.id !== UNKNOWN_GROUP_ID && g.id !== FAVORITE_GROUP_ID
    );

    return eligibleTabs.filter((tab) => {
      const visibleOverrides = getVisibleOverrideGroupIds(
        manualOverrides[tab.url!],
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
          return tabMatchesGroup(tab.url!, tab.title || "", og);
        } catch {
          return false;
        }
      });
    });
  }

  const visibleStandardGroupIds = getVisibleStandardGroupIds(filteredGroups);

  return eligibleTabs.filter((tab) => {
    try {
      const visibleOverrides = getVisibleOverrideGroupIds(
        manualOverrides[tab.url!],
        visibleStandardGroupIds
      );
      if (visibleOverrides.length > 0) {
        if (visibleOverrides.includes(group.id)) return true;
        const hasManualAssignments = visibleOverrides.some((id) => id !== UNKNOWN_GROUP_ID);
        if (hasManualAssignments) return false;
      }

      return tabMatchesGroup(tab.url!, tab.title || "", group);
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
