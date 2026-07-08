import { useEffect } from "react";
import type { StorageArea } from "../utils/storage";

export function useStorageSync(
  keys: string[],
  onChange: () => void,
  area: StorageArea = "sync"
): void {
  const keysKey = keys.join("\0");

  useEffect(() => {
    const watchedKeys = keysKey.split("\0");
    const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      areaName
    ) => {
      if (areaName !== area) return;
      if (watchedKeys.some((key) => key in changes)) {
        onChange();
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [area, keysKey, onChange]);
}
