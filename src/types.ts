export interface DomainGroup {
  id: string;
  name: string;
  domains: string[];
  tags: string[];
  active: boolean;
  color?: string;
  /** User overrides when default groups are disabled (preset groups only). */
  customDomains?: string[];
  customTags?: string[];
}

export interface FavoriteTab {
  url: string;
  title: string;
  domain: string;
  favIconUrl: string;
  groupId: string | null;
}

export interface DisplayTab {
  id: number | string;
  title: string;
  url: string;
  favIconUrl?: string;
  active?: boolean;
  isFavorite?: boolean;
  isOpen: boolean;
  windowId?: number;
}

export interface ExtensionUpdateNotice {
  previousVersion: string;
  currentVersion: string;
}

export interface GroupFormState {
  editId: string;
  name: string;
  domains: string;
  tags: string;
  color: string;
  active: boolean;
}
