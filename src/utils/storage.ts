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
  return new Promise((resolve) => {
    getStorageArea(area).get({ [key]: defaultValue }, (result) => {
      resolve(result[key] as T);
    });
  });
}

export function setStorageData<T>(
  key: string,
  value: T,
  area: StorageArea = "sync"
): Promise<void> {
  return new Promise((resolve) => {
    getStorageArea(area).set({ [key]: value }, () => {
      resolve();
    });
  });
}

export async function getFavoriteTabs(): Promise<FavoriteTab[]> {
  const localFavorites = await getStorageData<FavoriteTab[]>(FAVORITE_TABS_KEY, [], "local");
  if (localFavorites.length > 0) {
    return localFavorites;
  }

  const syncedFavorites = await getStorageData<FavoriteTab[]>(FAVORITE_TABS_KEY, [], "sync");
  if (syncedFavorites.length === 0) {
    return [];
  }

  await setStorageData(FAVORITE_TABS_KEY, syncedFavorites, "local");
  await new Promise<void>((resolve) => {
    chrome.storage.sync.remove(FAVORITE_TABS_KEY, () => resolve());
  });

  return syncedFavorites;
}

export function setFavoriteTabs(favorites: FavoriteTab[]): Promise<void> {
  return setStorageData(FAVORITE_TABS_KEY, favorites, "local");
}
