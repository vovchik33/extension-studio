import { DEFAULT_GROUPS } from "../data/defaultGroups";
import type { DomainGroup } from "../types";
import { normalizeTag, normalizeTags } from "./tags";

const presetGroupById = new Map(DEFAULT_GROUPS.map((group) => [group.id, group]));

export function cloneDefaultGroups(): DomainGroup[] {
  return DEFAULT_GROUPS.map((group) => ({
    id: group.id,
    name: group.name,
    domains: [...group.domains],
    tags: [...group.tags],
    active: group.active,
    color: group.color,
  }));
}

export interface GroupFieldUpdates {
  name: string;
  domains: string[];
  tags: string[];
  color?: string;
  active: boolean;
}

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

export function getUserAddedTags(group: DomainGroup): string[] {
  const preset = presetGroupById.get(group.id);
  if (!preset) {
    return normalizeTags(group.tags ?? []);
  }

  const presetTags = new Set((preset.tags ?? []).map(normalizeTag));
  return normalizeTags((group.tags ?? []).filter((tag) => !presetTags.has(normalizeTag(tag))));
}

/** Domains/tags shown in options and used for matching when defaults are toggled. */
export function getVisibleGroupFields(
  group: DomainGroup,
  defaultGroupsEnabled: boolean
): { domains: string[]; tags: string[] } {
  if (!isPresetGroupId(group.id) || defaultGroupsEnabled) {
    return {
      domains: group.domains,
      tags: normalizeTags(group.tags ?? []),
    };
  }

  return {
    domains: group.customDomains ?? getUserAddedDomains(group),
    tags: normalizeTags(group.customTags ?? getUserAddedTags(group)),
  };
}

export function getEditableGroupFields(
  group: DomainGroup,
  defaultGroupsEnabled: boolean
): { domains: string[]; tags: string[] } {
  return getVisibleGroupFields(group, defaultGroupsEnabled);
}

export function applyGroupFormChanges(
  existingGroup: DomainGroup,
  fields: GroupFieldUpdates,
  defaultGroupsEnabled: boolean
): DomainGroup {
  const normalizedTags = normalizeTags(fields.tags);

  if (!isPresetGroupId(existingGroup.id) || defaultGroupsEnabled) {
    return { ...existingGroup, ...fields, tags: normalizedTags };
  }

  const preset = presetGroupById.get(existingGroup.id);
  if (!preset) {
    return { ...existingGroup, ...fields, tags: normalizedTags };
  }

  const customDomains = fields.domains;
  const customTags = normalizedTags;
  const presetDomainSet = new Set(preset.domains.map(normalizeDomain));
  const presetTagSet = new Set((preset.tags ?? []).map(normalizeTag));

  const mergedDomains = [
    ...preset.domains,
    ...customDomains.filter((domain) => !presetDomainSet.has(normalizeDomain(domain))),
  ];
  const mergedTags = normalizeTags([
    ...(preset.tags ?? []),
    ...customTags.filter((tag) => !presetTagSet.has(normalizeTag(tag))),
  ]);

  return {
    ...existingGroup,
    name: fields.name,
    color: fields.color,
    active: fields.active,
    domains: mergedDomains,
    tags: mergedTags,
    customDomains,
    customTags,
  };
}

export function getEffectiveDomainGroups(
  groups: DomainGroup[],
  defaultGroupsEnabled: boolean
): DomainGroup[] {
  if (defaultGroupsEnabled) {
    return groups.map((group) => ({
      ...group,
      tags: normalizeTags(group.tags ?? []),
    }));
  }

  return groups.flatMap((group) => {
    if (!isPresetGroupId(group.id)) {
      return [{ ...group, tags: normalizeTags(group.tags ?? []) }];
    }

    const { domains, tags } = getVisibleGroupFields(group, false);
    if (domains.length === 0 && tags.length === 0) {
      return [];
    }

    return [{ ...group, domains, tags }];
  });
}

export function hasPresetCustomizations(group: DomainGroup): boolean {
  if (!isPresetGroupId(group.id)) {
    return true;
  }

  const { domains, tags } = getVisibleGroupFields(group, false);
  return domains.length > 0 || tags.length > 0;
}

/** Groups shown in options when default groups may be disabled. */
export function getOptionsVisibleGroups(
  groups: DomainGroup[],
  defaultGroupsEnabled: boolean
): DomainGroup[] {
  if (defaultGroupsEnabled) {
    return groups;
  }

  return groups.filter((group) => hasPresetCustomizations(group));
}

function flattenGroupForBackup(group: DomainGroup, fallback?: DomainGroup): DomainGroup {
  return {
    id: group.id,
    name: group.name,
    domains: [...(group.domains.length > 0 ? group.domains : (fallback?.domains ?? []))],
    tags: normalizeTags(group.tags.length > 0 ? group.tags : (fallback?.tags ?? [])),
    active: group.active,
    color: group.color,
  };
}

/** Full self-contained groups for backup — defaults included with merged domains/tags. */
export function exportGroupsForBackup(groups: DomainGroup[]): DomainGroup[] {
  const storageById = new Map(groups.map((group) => [group.id, group]));
  const exported: DomainGroup[] = [];
  const exportedIds = new Set<string>();

  for (const preset of DEFAULT_GROUPS) {
    const stored = storageById.get(preset.id);
    exported.push(flattenGroupForBackup(stored ?? preset, preset));
    exportedIds.add(preset.id);
  }

  for (const group of groups) {
    if (exportedIds.has(group.id)) continue;
    exported.push(flattenGroupForBackup(group));
    exportedIds.add(group.id);
  }

  return exported;
}
