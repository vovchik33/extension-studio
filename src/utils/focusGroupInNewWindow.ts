import type { DomainGroup } from "../types";
import { getEffectiveDomainGroups } from "./defaultGroupsPolicy";
import { getGroupTabsForWindowMove } from "./groupTabs";
import { createWindowWithTabs } from "./moveTabsToWindow";
import { filterGroupsByTags } from "./specialGroups";
import { getFavoriteTabs, getStorageData } from "./storage";
import { normalizeSelectedTags } from "./tags";

type ManualOverrides = Record<string, string | string[]>;

export async function focusGroupInNewWindow(
  groupId: string,
  preferredWindowId?: number
): Promise<void> {
  const [groups, overrides, defaultGroupsEnabled, selectedTags, favorites, allTabs] =
    await Promise.all([
      getStorageData<DomainGroup[]>("domainGroups", []),
      getStorageData<ManualOverrides>("manualOverrides", {}),
      getStorageData("defaultGroupsEnabled", true),
      getStorageData<string[]>("popupSelectedTags", ["all"]),
      getFavoriteTabs(),
      chrome.tabs.query({ windowType: "normal" }),
    ]);

  const effectiveGroups = getEffectiveDomainGroups(groups, defaultGroupsEnabled);
  const filteredGroups = filterGroupsByTags(effectiveGroups, normalizeSelectedTags(selectedTags));
  const group = effectiveGroups.find((g) => g.id === groupId);

  if (!group) {
    throw new Error(`Group not found: ${groupId}`);
  }

  const groupTabs = getGroupTabsForWindowMove(
    group,
    allTabs,
    favorites,
    filteredGroups,
    overrides
  );

  const tabIds = groupTabs.map((t) => t.id).filter((id): id is number => id !== undefined);
  if (tabIds.length === 0) return;

  await createWindowWithTabs(tabIds, preferredWindowId);
}
