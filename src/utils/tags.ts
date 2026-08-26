export function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase();
}

export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const tag of tags) {
    const normalized = normalizeTag(tag);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

export function tagsEqual(tagA: string, tagB: string): boolean {
  return normalizeTag(tagA) === normalizeTag(tagB);
}

export function isAllTagsSelected(selectedTags: string[]): boolean {
  return (
    selectedTags.length === 0 ||
    selectedTags.some((tag) => normalizeTag(tag) === "all")
  );
}

export function getFilterTags(selectedTags: string[]): string[] {
  return normalizeTags(selectedTags.filter((tag) => normalizeTag(tag) !== "all"));
}

export function normalizeSelectedTags(selectedTags: string[]): string[] {
  const tags = normalizeTags(selectedTags);

  if (tags.length === 0 || tags.includes("all")) {
    return ["all"];
  }

  return tags;
}

export function hasActiveTagFilter(selectedTags: string[]): boolean {
  return !isAllTagsSelected(selectedTags);
}

export function tagExistsInList(tag: string, list: string[]): boolean {
  const normalized = normalizeTag(tag);
  return list.some((item) => normalizeTag(item) === normalized);
}

export function tagInList(tag: string, list: string[]): boolean {
  return tagExistsInList(tag, list);
}

export function parseCommaSeparatedTags(value: string): string[] {
  return normalizeTags(
    value
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
  );
}

export function formatCommaSeparatedTags(tags: string[]): string {
  return normalizeTags(tags).join(", ");
}

export function toggleTagInList(tags: string[], tag: string): string[] {
  const normalizedTag = normalizeTag(tag);
  if (!normalizedTag) return tags;

  if (tagInList(tag, tags)) {
    return tags.filter((t) => normalizeTag(t) !== normalizedTag);
  }

  return [...tags, normalizedTag];
}
