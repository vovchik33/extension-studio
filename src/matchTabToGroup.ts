import type { DomainGroup } from "./types";

const NEW_TAB_URL_PREFIXES = [
  "about:blank",
  "about:newtab",
  "chrome://newtab",
  "chrome://new-tab",
];

function normalizeDomainPattern(domain: string): string {
  const trimmed = domain.trim().toLowerCase();
  if (!trimmed) return "";

  if (trimmed.startsWith("*.")) {
    return trimmed;
  }

  try {
    if (trimmed.includes("://") || trimmed.startsWith("//")) {
      const withScheme = trimmed.includes("://") ? trimmed : `https:${trimmed}`;
      return new URL(withScheme).hostname;
    }

    if (trimmed.includes("/")) {
      return new URL(`https://${trimmed}`).hostname;
    }
  } catch {
    // keep trimmed value for substring matching
  }

  return trimmed;
}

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

function hostMatchesDomain(host: string, domainPattern: string): boolean {
  const cleanD = normalizeDomainPattern(domainPattern);
  if (!cleanD) return false;

  if (cleanD.startsWith("*.")) {
    const suffix = cleanD.substring(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }

  return host === cleanD || host.endsWith(`.${cleanD}`);
}

function urlMatchesDomainPattern(tabUrl: string, domainPattern: string): boolean {
  const cleanD = normalizeDomainPattern(domainPattern);
  if (!cleanD) return false;
  return tabUrl.toLowerCase().includes(cleanD);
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

  const domainMatch = group.domains.some(
    (d) => hostMatchesDomain(host, d) || urlMatchesDomainPattern(lowerUrl, d)
  );

  return domainMatch;
}
