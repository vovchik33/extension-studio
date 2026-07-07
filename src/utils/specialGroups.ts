import type { DomainGroup } from "../types";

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
    group.tags?.forEach((tag) => {
      if (tag?.trim()) tagsSet.add(tag.trim());
    });
  });
  return ["All", ...Array.from(tagsSet).sort()];
}

export function filterGroupsByTags(
  domainGroups: DomainGroup[],
  selectedTags: string[]
): DomainGroup[] {
  const activeDomainGroups = domainGroups.filter((g) => g.active);
  const allGroupsList = [FAVORITE_GROUP, ...activeDomainGroups, UNKNOWN_GROUP];

  if (selectedTags.includes("All")) {
    return allGroupsList;
  }

  const filteredStandard = activeDomainGroups.filter(
    (g) => g.tags && g.tags.some((t) => selectedTags.includes(t))
  );
  return [FAVORITE_GROUP, ...filteredStandard, UNKNOWN_GROUP];
}
