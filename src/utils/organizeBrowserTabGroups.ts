import type { DomainGroup } from "../types";
import { getEffectiveDomainGroups } from "./defaultGroupsPolicy";
import { getGroupTabs } from "./groupTabs";
import { getFavoriteTabs, getStorageData } from "./storage";
import { filterGroupsByTags, FAVORITE_GROUP_ID, UNKNOWN_GROUP_ID } from "./specialGroups";
import { mapHexToTabGroupColor } from "./tabGroupColors";

type ManualOverrides = Record<string, string | string[]>;

export async function organizeTabsIntoBrowserGroups(): Promise<void> {
  const [groups, manualOverrides, defaultGroupsEnabled, selectedTags, favorites] =
    await Promise.all([
      getStorageData<DomainGroup[]>("domainGroups", []),
      getStorageData<ManualOverrides>("manualOverrides", {}),
      getStorageData("defaultGroupsEnabled", true),
      getStorageData<string[]>("popupSelectedTags", ["all"]),
      getFavoriteTabs(),
    ]);

  if (!groups.length) return;

  const focusedWindow = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
  if (!focusedWindow.id) return;

  const effectiveGroups = getEffectiveDomainGroups(groups, defaultGroupsEnabled);
  const filteredGroups = filterGroupsByTags(effectiveGroups, selectedTags);
  // Without URL access, leave existing Chrome groups untouched. Never classify
  // redacted tabs as blank tabs or ungroup them while their category is unknown.
  const windowTabs = (await chrome.tabs.query({ windowId: focusedWindow.id }))
    .filter((tab) => Boolean(tab.url || tab.pendingUrl));
  if (windowTabs.length === 0) return;

  await ungroupAllTabsInWindow(focusedWindow.id, windowTabs);

  const assignedTabIds = new Set<number>();

  for (const group of filteredGroups) {
    if (!shouldOrganizeGroup(group)) continue;

    const matchingTabs = getGroupTabs(
      group,
      windowTabs,
      favorites,
      filteredGroups,
      manualOverrides
    ).filter((tab) => tab.id !== undefined && !assignedTabIds.has(tab.id));

    if (matchingTabs.length === 0) continue;

    const tabIds = matchingTabs.map((tab) => tab.id!);
    tabIds.forEach((tabId) => assignedTabIds.add(tabId));

    try {
      const chromeGroupId = await chrome.tabs.group({
        tabIds,
        createProperties: { windowId: focusedWindow.id },
      });

      await chrome.tabGroups.update(chromeGroupId, {
        title: group.name,
        color: mapHexToTabGroupColor(group.color),
        collapsed: false,
      });
    } catch (error) {
      console.error(`Error creating browser tab group for ${group.name}:`, error);
    }
  }
}

function shouldOrganizeGroup(group: DomainGroup): boolean {
  return group.id === FAVORITE_GROUP_ID || group.id === UNKNOWN_GROUP_ID || group.active;
}

async function ungroupAllTabsInWindow(
  windowId: number,
  tabs: chrome.tabs.Tab[]
): Promise<void> {
  const groupedTabIds = tabs
    .filter(
      (tab) =>
        tab.windowId === windowId &&
        tab.id !== undefined &&
        tab.groupId !== undefined &&
        tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE
    )
    .map((tab) => tab.id!);

  if (groupedTabIds.length === 0) return;

  try {
    await chrome.tabs.ungroup(groupedTabIds);
  } catch (error) {
    console.error("Error ungrouping tabs before reorganizing:", error);
  }
}
