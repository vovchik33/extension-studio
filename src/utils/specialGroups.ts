import type { DomainGroup } from "../types";
import { getFilterTags, isAllTagsSelected, normalizeTag, normalizeTags, tagInList } from "./tags";

export const FAVORITE_GROUP_ID = "group-favorite";
export const UNKNOWN_GROUP_ID = "group-unknown";

export const FAVORITE_GROUP: DomainGroup = {
  id: FAVORITE_GROUP_ID,
  name: "Favorite",
  domains: [],
  tags: [],
  active: true,
  color: "#F59E0B",
};

export const UNKNOWN_GROUP: DomainGroup = {
  id: UNKNOWN_GROUP_ID,
  name: "Unknown",
  domains: [],
  tags: [],
  active: true,
  color: "#64748B",
};

export function collectUniqueTags(groups: DomainGroup[]): string[] {
  const tagsSet = new Set<string>();
  groups.forEach((group) => {
    normalizeTags(group.tags ?? []).forEach((tag) => {
      if (tag !== "all") tagsSet.add(tag);
    });
  });
  return ["all", ...Array.from(tagsSet).sort()];
}

export function filterGroupsByTags(
  domainGroups: DomainGroup[],
  selectedTags: string[]
): DomainGroup[] {
  const activeDomainGroups = domainGroups.filter((g) => g.active);
  const allGroupsList = [FAVORITE_GROUP, ...activeDomainGroups, UNKNOWN_GROUP];

  if (isAllTagsSelected(selectedTags)) {
    return allGroupsList;
  }

  const filterTags = getFilterTags(selectedTags);
  const filteredStandard = activeDomainGroups.filter((g) =>
    normalizeTags(g.tags ?? []).some((tag) => tagInList(tag, filterTags))
  );
  return [FAVORITE_GROUP, ...filteredStandard, UNKNOWN_GROUP];
}
