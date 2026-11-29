import type { DomainGroup } from "./types";

const NEW_TAB_URL_PREFIXES = [
  "about:blank",
  "about:newtab",
  "chrome://newtab",
  "chrome://new-tab",
];

function isNewTabDomainPattern(domain: string): boolean {
  const d = domain.trim().toLowerCase();
  return (
    d.includes("newtab") ||
    d.includes("new-tab") ||
    d === "blank" ||
    d.includes("empty")
  );
}

export function groupHasNewTabDomain(group: DomainGroup): boolean {
  return group.domains.some(isNewTabDomainPattern);
}

export function isEmptyOrNewTabUrl(url: string | undefined): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  return NEW_TAB_URL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/** Patterns like google.com/travel — match URL path, not the host alone. */
function isPathDomainPattern(domain: string): boolean {
  const trimmed = domain.trim().toLowerCase();
  if (!trimmed) return false;

  if (trimmed.includes("://") || trimmed.startsWith("//")) {
    try {
      const withScheme = trimmed.includes("://") ? trimmed : `https:${trimmed}`;
      return new URL(withScheme).pathname.replace(/\/$/, "").length > 0;
    } catch {
      return false;
    }
  }

  const slashIndex = trimmed.indexOf("/");
  return slashIndex > 0 && slashIndex < trimmed.length - 1;
}

function normalizeHostPattern(domain: string): string {
  const trimmed = domain.trim().toLowerCase();
  if (!trimmed) return "";

  if (trimmed.startsWith("*.")) {
    return trimmed;
  }

  if (isPathDomainPattern(trimmed)) {
    return "";
  }

  try {
    if (trimmed.includes("://") || trimmed.startsWith("//")) {
      const withScheme = trimmed.includes("://") ? trimmed : `https:${trimmed}`;
      return new URL(withScheme).hostname;
    }
  } catch {
    // keep trimmed value
  }

  return trimmed;
}

function hostMatchesDomain(host: string, domainPattern: string): boolean {
  const cleanHost = normalizeHostPattern(domainPattern);
  if (!cleanHost) return false;

  if (cleanHost.startsWith("*.")) {
    const suffix = cleanHost.substring(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }

  const normalizedHost = host.startsWith("www.") ? host.substring(4) : host;
  const normalizedPattern = cleanHost.startsWith("www.")
    ? cleanHost.substring(4)
    : cleanHost;

  return normalizedHost === normalizedPattern;
}

function urlMatchesPathPattern(tabUrl: string, domainPattern: string): boolean {
  const pattern = domainPattern.trim().toLowerCase();
  if (!pattern) return false;
  return tabUrl.toLowerCase().includes(pattern);
}

export function tabMatchesGroup(
  tabUrl: string,
  tabTitle: string,
  group: DomainGroup
): boolean {
  if (groupHasNewTabDomain(group) && isEmptyOrNewTabUrl(tabUrl)) {
    return true;
  }

  if (!tabUrl) {
    return false;
  }

  const lowerUrl = tabUrl.toLowerCase();
  const host = new URL(tabUrl).hostname.toLowerCase();

  return group.domains.some((d) => {
    if (isPathDomainPattern(d)) {
      return urlMatchesPathPattern(lowerUrl, d);
    }
    return hostMatchesDomain(host, d);
  });
}
