import { useCallback, useEffect, useRef, useState } from "react";
import {
  defaultUiPreferences,
  normalizeUiPreferences,
  type UiPreferences,
} from "../config";
import { getStorageData, setStorageData } from "../utils/storage";
import { useStorageSync } from "./useStorageSync";
import { translate } from "../data/system";
import { errorInfo, type ErrorInfo } from "../utils/errors";
const KEYS = ["uiPreferences"];
export function useUi(page: "popup" | "options") {
  const [preferences, setPreferences] = useState(defaultUiPreferences);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<{
    key: string;
    values?: Record<string, string | number>;
    applyError?: ErrorInfo;
  }>({ key: page === "popup" ? "status.chooseLayout" : "status.synced" });
  const t = translate(preferences.language);
  const fail = useCallback((error: unknown) => {
    const info = errorInfo(error);
    setNotice({ key: `error.${info.code}`, values: info.params });
  }, []);
  const load = useCallback(() => {
    void getStorageData("uiPreferences", defaultUiPreferences)
      .then((value) => {
        setPreferences(normalizeUiPreferences(value));
        setReady(true);
      })
      .catch((error) => {
        setReady(true);
        fail(error);
      });
  }, [fail]);
  useEffect(load, [load]);
  useStorageSync(KEYS, load);
  useEffect(() => {
    document.documentElement.dataset.theme = preferences.theme;
    document.documentElement.lang = preferences.language;
    document.title = t(page === "options" ? "options.heading" : "app.name");
  }, [preferences.theme, preferences.language, page]);
  const queue = useRef(Promise.resolve());
  function savePreferences(patch: Partial<UiPreferences>) {
    const operation = queue.current
      .catch(() => {})
      .then(async () => {
        const current = normalizeUiPreferences(
          await getStorageData("uiPreferences", defaultUiPreferences),
        );
        const next = normalizeUiPreferences({ ...current, ...patch });
        await setStorageData("uiPreferences", next);
        setPreferences(next);
      });
    queue.current = operation;
    void operation.catch(fail);
  }
  return {
    preferences,
    ready,
    savePreferences,
    t,
    status: t(
      notice.key,
      notice.applyError
        ? {
            ...notice.values,
            reason: t(
              `error.${notice.applyError.code}`,
              notice.applyError.params,
            ),
          }
        : notice.values,
    ),
    failAfterSave: (applyError: ErrorInfo) =>
      setNotice({ key: "status.savedApplyFailed", applyError }),
    setStatus: (key: string, values?: Record<string, string | number>) =>
      setNotice({ key, values }),
    fail,
  };
}
