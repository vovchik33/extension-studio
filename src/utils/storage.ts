import type { DomainGroup, FavoriteTab } from "../types";
import { decodeDomainGroups, encodeDomainGroups } from "./groupChanges";

export type StorageArea = "sync" | "local";

const FAVORITE_TABS_KEY = "favorite_tabs";

function getStorageArea(area: StorageArea) {
  return area === "local" ? chrome.storage.local : chrome.storage.sync;
}

function readStorageData<T>(
  key: string,
  defaultValue: T,
  area: StorageArea = "sync"
): Promise<T> {
  return new Promise((resolve, reject) => {
    getStorageArea(area).get({ [key]: defaultValue }, (result) => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve(result[key] as T);
    });
  });
}

function writeStorageData<T>(
  key: string,
  value: T,
  area: StorageArea = "sync"
): Promise<void> {
  return new Promise((resolve, reject) => {
    getStorageArea(area).set({ [key]: value }, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve();
    });
  });
}

/** All callers continue to work with complete groups; only changes cross storage. */
export async function getStorageData<T>(
  key: string,
  defaultValue: T,
  area: StorageArea = "sync"
): Promise<T> {
  if (key === "domainGroups" && area === "sync") {
    const value = await readStorageData<unknown>(key, null, area);
    return decodeDomainGroups(value) as T;
  }
  return readStorageData(key, defaultValue, area);
}

export async function setStorageData<T>(
  key: string,
  value: T,
  area: StorageArea = "sync"
): Promise<void> {
  const stored = key === "domainGroups" && area === "sync"
    ? encodeDomainGroups(value as DomainGroup[])
    : value;
  await writeStorageData(key, stored, area);
}

/** Replace legacy snapshots only after a successful write; never reseed deletions. */
export async function migrateDomainGroups(): Promise<void> {
  const value = await readStorageData<unknown>("domainGroups", null, "sync");
  const groups = decodeDomainGroups(value);
  if (value === null || value === undefined || Array.isArray(value)) {
    await setStorageData("domainGroups", groups);
  }
}

function removeStorageKey(key: string, area: StorageArea): Promise<void> {
  return new Promise((resolve, reject) => {
    getStorageArea(area).remove(key, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve();
    });
  });
}

export async function getFavoriteTabs(): Promise<FavoriteTab[]> {
  const syncedFavorites = await getStorageData<FavoriteTab[]>(FAVORITE_TABS_KEY, [], "sync");
  if (syncedFavorites.length > 0) {
    return syncedFavorites;
  }

  const localFavorites = await getStorageData<FavoriteTab[]>(FAVORITE_TABS_KEY, [], "local");
  if (localFavorites.length === 0) {
    return [];
  }

  await setStorageData(FAVORITE_TABS_KEY, localFavorites, "sync");
  await removeStorageKey(FAVORITE_TABS_KEY, "local");

  return localFavorites;
}

export async function setFavoriteTabs(favorites: FavoriteTab[]): Promise<void> {
  await setStorageData(FAVORITE_TABS_KEY, favorites, "sync");
  await removeStorageKey(FAVORITE_TABS_KEY, "local");
}
