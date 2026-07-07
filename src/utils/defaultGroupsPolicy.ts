import { DEFAULT_GROUPS } from "../data/defaultGroups";
import type { DomainGroup } from "../types";

const presetGroupById = new Map(DEFAULT_GROUPS.map((group) => [group.id, group]));

export function isPresetGroupId(groupId: string): boolean {
  return presetGroupById.has(groupId);
}

function normalizeDomain(domain: string): string {
  return domain.trim().toLowerCase();
}

export function getUserAddedDomains(group: DomainGroup): string[] {
  const preset = presetGroupById.get(group.id);
  if (!preset) {
    return group.domains;
  }

  const presetDomains = new Set(preset.domains.map(normalizeDomain));
  return group.domains.filter((domain) => !presetDomains.has(normalizeDomain(domain)));
}

export function getEffectiveDomainGroups(
  groups: DomainGroup[],
  defaultGroupsEnabled: boolean
): DomainGroup[] {
  if (defaultGroupsEnabled) {
    return groups;
  }

  return groups.flatMap((group) => {
    if (!isPresetGroupId(group.id)) {
      return [group];
    }

    const userDomains = getUserAddedDomains(group);
    if (userDomains.length === 0) {
      return [];
    }

    return [{ ...group, domains: userDomains, tags: [] }];
  });
}
