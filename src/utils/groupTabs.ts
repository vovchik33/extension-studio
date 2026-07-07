import { tabMatchesGroup } from "../matchTabToGroup";
import type { DisplayTab, DomainGroup, FavoriteTab } from "../types";
import { FAVORITE_GROUP_ID, UNKNOWN_GROUP_ID } from "./specialGroups";

type ManualOverrides = Record<string, string | string[]>;

export function getGroupTabs(
  group: DomainGroup,
  tabs: chrome.tabs.Tab[],
  favorites: FavoriteTab[],
  filteredGroups: DomainGroup[],
  manualOverrides: ManualOverrides,
  tagMatchEnabled: boolean
): chrome.tabs.Tab[] {
  const eligibleTabs = tabs.filter(
    (t) => t.url && !t.url.startsWith("chrome://") && !t.url.startsWith("chrome-extension://")
  );

  if (group.id === FAVORITE_GROUP_ID) {
    return eligibleTabs.filter((tab) => favorites.some((f) => f.url === tab.url));
  }

  if (group.id === UNKNOWN_GROUP_ID) {
    const otherFilteredGroups = filteredGroups.filter(
      (g) => g.id !== UNKNOWN_GROUP_ID && g.id !== FAVORITE_GROUP_ID
    );

    return eligibleTabs.filter((tab) => {
      const overrideGroupId = manualOverrides[tab.url!];
      if (overrideGroupId) {
        const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
        const hasExplicitOtherGroups = arr.some(
          (id) => id !== UNKNOWN_GROUP_ID && id !== "none"
        );
        if (hasExplicitOtherGroups) return false;
        if (arr.includes(UNKNOWN_GROUP_ID) || arr.includes("none")) return true;
      }

      return !otherFilteredGroups.some((og) => {
        try {
          return tabMatchesGroup(tab.url!, tab.title || "", og, { tagMatchEnabled });
        } catch {
          return false;
        }
      });
    });
  }

  return eligibleTabs.filter((tab) => {
    try {
      const overrideGroupId = manualOverrides[tab.url!];
      if (overrideGroupId) {
        const arr = Array.isArray(overrideGroupId) ? overrideGroupId : [overrideGroupId];
        if (arr.includes(group.id)) return true;
        const hasManualAssignments = arr.some((id) => id !== UNKNOWN_GROUP_ID);
        if (hasManualAssignments) return false;
      }

      return tabMatchesGroup(tab.url!, tab.title || "", group, { tagMatchEnabled });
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
  manualOverrides: ManualOverrides,
  tagMatchEnabled: boolean
): DisplayTab[] {
  const openTabs = getGroupTabs(
    group,
    tabs,
    favorites,
    filteredGroups,
    manualOverrides,
    tagMatchEnabled
  );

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
    .filter((f) => closedFavoriteBelongsToGroup(
      f,
      group,
      favorites,
      filteredGroups,
      manualOverrides,
      tagMatchEnabled
    ))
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
  manualOverrides: ManualOverrides,
  tagMatchEnabled: boolean
): boolean {
  if (group.id === FAVORITE_GROUP_ID) {
    return true;
  }

  if (favorite.groupId === group.id) {
    return true;
  }

  const syntheticTab = { url: favorite.url, title: favorite.title } as chrome.tabs.Tab;
  return (
    getGroupTabs(
      group,
      [syntheticTab],
      favorites,
      filteredGroups,
      manualOverrides,
      tagMatchEnabled
    ).length > 0
  );
}
