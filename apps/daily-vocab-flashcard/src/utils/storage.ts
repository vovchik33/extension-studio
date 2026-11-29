export type StorageArea = "sync" | "local";
export async function getStorageData<T>(
  key: string,
  defaultValue: T,
  area: StorageArea = "sync",
): Promise<T> {
  const result = await chrome.storage[area].get({ [key]: defaultValue });
  return result[key] as T;
}
export async function setStorageData<T>(
  key: string,
  value: T,
  area: StorageArea = "sync",
): Promise<void> {
  await chrome.storage[area].set({ [key]: value });
}
