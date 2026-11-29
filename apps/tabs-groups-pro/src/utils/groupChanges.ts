import { DEFAULT_GROUPS } from "../data/defaultGroups";
import type { DomainGroup } from "../types";

interface ListChanges {
  added?: string[];
  removed?: string[];
}

interface PresetChanges {
  name?: string;
  color?: string | null;
  active?: boolean;
  domains?: ListChanges;
  tags?: ListChanges;
  customDomains?: string[];
  customTags?: string[];
}

export interface StoredDomainGroups {
  version: 1;
  added: DomainGroup[];
  changed: Record<string, PresetChanges>;
  removed: string[];
}

// These presets existed before compact storage. Missing older presets are deletions;
// presets introduced with this migration must still appear for existing users.
const LEGACY_PRESET_IDS = new Set([
  "group-ai", "group-design", "group-dev", "group-cloud", "group-finance",
  "group-google", "group-media", "group-productivity", "group-travel",
]);

function copyGroup(group: DomainGroup): DomainGroup {
  return {
    ...group,
    domains: [...group.domains],
    tags: [...group.tags],
    ...(group.customDomains !== undefined && { customDomains: [...group.customDomains] }),
    ...(group.customTags !== undefined && { customTags: [...group.customTags] }),
  };
}

function listChanges(current: string[], defaults: string[]): ListChanges | undefined {
  const added = current.filter((value) => !defaults.includes(value));
  const removed = defaults.filter((value) => !current.includes(value));
  if (!added.length && !removed.length) return undefined;
  return {
    ...(added.length && { added }),
    ...(removed.length && { removed }),
  };
}

function applyListChanges(defaults: string[], changes?: ListChanges): string[] {
  return [...new Set([
    ...defaults.filter((value) => !changes?.removed?.includes(value)),
    ...(changes?.added ?? []),
  ])];
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isGroup(value: unknown): value is DomainGroup {
  return isObject(value) && typeof value.id === "string" && typeof value.name === "string" &&
    typeof value.active === "boolean" && isStringList(value.domains) && isStringList(value.tags) &&
    (value.color === undefined || typeof value.color === "string") &&
    (value.customDomains === undefined || isStringList(value.customDomains)) &&
    (value.customTags === undefined || isStringList(value.customTags));
}

function isListChanges(value: unknown): boolean {
  return value === undefined || (isObject(value) &&
    (value.added === undefined || isStringList(value.added)) &&
    (value.removed === undefined || isStringList(value.removed)));
}

function isPresetChanges(value: unknown): value is PresetChanges {
  return isObject(value) &&
    (value.name === undefined || typeof value.name === "string") &&
    (value.color === undefined || value.color === null || typeof value.color === "string") &&
    (value.active === undefined || typeof value.active === "boolean") &&
    isListChanges(value.domains) && isListChanges(value.tags) &&
    (value.customDomains === undefined || isStringList(value.customDomains)) &&
    (value.customTags === undefined || isStringList(value.customTags));
}

/** Persist only user changes; shipped preset domains and tags stay in the bundle. */
export function encodeDomainGroups(groups: DomainGroup[]): StoredDomainGroups {
  if (!Array.isArray(groups) || !groups.every(isGroup) ||
    new Set(groups.map((group) => group.id)).size !== groups.length) {
    throw new Error("Invalid domain groups");
  }
  const currentById = new Map(groups.map((group) => [group.id, group]));
  const presetIds = new Set(DEFAULT_GROUPS.map((group) => group.id));
  const result: StoredDomainGroups = { version: 1, added: [], changed: {}, removed: [] };
  for (const preset of DEFAULT_GROUPS) {
    const group = currentById.get(preset.id);
    if (!group) {
      result.removed.push(preset.id);
      continue;
    }
    const changes: PresetChanges = {};
    if (group.name !== preset.name) changes.name = group.name;
    if (group.color !== preset.color) changes.color = group.color ?? null;
    if (group.active !== preset.active) changes.active = group.active;
    const domains = listChanges(group.domains, preset.domains);
    const tags = listChanges(group.tags, preset.tags);
    if (domains) changes.domains = domains;
    if (tags) changes.tags = tags;
    if (group.customDomains !== undefined) changes.customDomains = [...group.customDomains];
    if (group.customTags !== undefined) changes.customTags = [...group.customTags];
    if (Object.keys(changes).length) {
      Object.defineProperty(result.changed, preset.id, {
        value: changes, enumerable: true, configurable: true, writable: true,
      });
    }
  }
  result.added = groups.filter((group) => !presetIds.has(group.id)).map(copyGroup);
  return result;
}

/** Resolve current defaults plus changes, including older full-array storage. */
export function decodeDomainGroups(value: unknown): DomainGroup[] {
  if (value === undefined || value === null) return DEFAULT_GROUPS.map(copyGroup);
  if (Array.isArray(value)) {
    // Early backups allowed omitted tags; preserve their meaning as an empty list.
    const legacy = value.map((group) => isObject(group) ? { ...group, tags: group.tags ?? [] } : group);
    if (!legacy.every(isGroup)) throw new Error("Invalid legacy domain groups");
    if (!legacy.length) return [];
    const ids = new Set(legacy.map((group) => group.id));
    return [
      ...legacy.map(copyGroup),
      ...DEFAULT_GROUPS.filter((group) => !LEGACY_PRESET_IDS.has(group.id) && !ids.has(group.id)).map(copyGroup),
    ];
  }
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.added) ||
    !value.added.every(isGroup) || !isStringList(value.removed) || !isObject(value.changed) ||
    !Object.values(value.changed).every(isPresetChanges)) {
    throw new Error("Invalid stored domain group changes");
  }
  const removed = new Set(value.removed);
  const changed = value.changed;
  const addedIds = new Set(value.added.map((group) => group.id));
  if (addedIds.size !== value.added.length) throw new Error("Duplicate custom group IDs");
  const presets = DEFAULT_GROUPS.filter((group) => !removed.has(group.id) && !addedIds.has(group.id)).map((preset) => {
    const patch = Object.hasOwn(changed, preset.id) ? changed[preset.id] as PresetChanges : {};
    const group = copyGroup(preset);
    if (patch.name !== undefined) group.name = patch.name;
    if (patch.active !== undefined) group.active = patch.active;
    if (patch.color !== undefined) group.color = patch.color ?? undefined;
    group.domains = applyListChanges(preset.domains, patch.domains);
    group.tags = applyListChanges(preset.tags, patch.tags);
    if (patch.customDomains !== undefined) group.customDomains = [...patch.customDomains];
    if (patch.customTags !== undefined) group.customTags = [...patch.customTags];
    return group;
  });
  return [...presets, ...value.added.filter((group) => !removed.has(group.id)).map(copyGroup)];
}
