import type { DomainGroup } from "./types";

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

function hostMatchesDomain(host: string, domainPattern: string): boolean {
  const cleanD = normalizeDomainPattern(domainPattern);
  if (!cleanD) return false;

  if (cleanD.startsWith("*.")) {
    const suffix = cleanD.substring(2);
    return host === suffix || host.endsWith(`.${suffix}`);
  }

  return host === cleanD || host.endsWith(`.${cleanD}`) || host.includes(cleanD) || cleanD.includes(host);
}

export function tabMatchesGroup(
  tabUrl: string,
  tabTitle: string,
  group: DomainGroup
): boolean {
  const host = new URL(tabUrl).hostname.toLowerCase();

  const domainMatch = group.domains.some((d) => hostMatchesDomain(host, d));

  return domainMatch;
}
