import { useEffect, useState, useRef } from "react";
import {
  defaultUiPreferences,
  normalizeUiPreferences,
  type UiPreferences,
} from "@extensions/core";
import { translate } from "../data/system";
export function useUi() {
  const [preferences, setPreferences] = useState(defaultUiPreferences),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    const load = () => {
      void chrome.storage.sync
        .get("uiPreferences")
        .then((data) => {
          if (active) {
            setPreferences(normalizeUiPreferences(data.uiPreferences));
            setReady(true);
            setError(false);
          }
        })
        .catch(() => {
          if (active) {
            setError(true);
            setReady(true);
          }
        });
    };
    const changed = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (area === "sync" && changes.uiPreferences) load();
    };
    chrome.storage.onChanged.addListener(changed);
    load();
    return () => {
      active = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
    document.documentElement.lang = preferences.language;
    document.title = translate(preferences.language)("app.name");
  }, [preferences]);
  function save(patch: Partial<UiPreferences>) {
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        const current = await chrome.storage.sync.get("uiPreferences");
        const next = normalizeUiPreferences({
          ...normalizeUiPreferences(current.uiPreferences),
          ...patch,
        });
        await chrome.storage.sync.set({ uiPreferences: next });
        setPreferences(next);
        setError(false);
      });
    queue.current = operation;
    void operation.catch(() => setError(true));
  }
  return {
    preferences,
    ready,
    error,
    save,
    t: translate(preferences.language),
  };
}
