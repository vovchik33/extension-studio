import type { FavoriteTab } from "../types";

export type StorageArea = "sync" | "local";

const FAVORITE_TABS_KEY = "favorite_tabs";

function getStorageArea(area: StorageArea) {
  return area === "local" ? chrome.storage.local : chrome.storage.sync;
}

export function getStorageData<T>(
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

export function setStorageData<T>(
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
