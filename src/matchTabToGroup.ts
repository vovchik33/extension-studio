import type { DomainGroup } from "./types";
import { normalizeTag } from "./utils/tags";

export interface TabMatchOptions {
  tagMatchEnabled?: boolean;
}

export function tabMatchesGroup(
  tabUrl: string,
  tabTitle: string,
  group: DomainGroup,
  options: TabMatchOptions = {}
): boolean {
  const { tagMatchEnabled = true } = options;
  const host = new URL(tabUrl).hostname.toLowerCase();
  const title = tabTitle.toLowerCase();

  const domainMatch = group.domains.some((d) => {
    const cleanD = d.trim().toLowerCase();
    if (cleanD.startsWith("*.")) {
      const suffix = cleanD.substring(2);
      return host.endsWith(suffix) || host === suffix;
    }
    return host.includes(cleanD) || cleanD.includes(host);
  });

  if (!tagMatchEnabled) {
    return domainMatch;
  }

  const tagMatch =
    group.tags &&
    group.tags.some((tag) => {
      const cleanTag = normalizeTag(tag);
      return cleanTag && (title.includes(cleanTag) || host.includes(cleanTag));
    });

  return domainMatch || tagMatch;
}
