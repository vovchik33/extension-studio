import { useCallback, useEffect, useRef, useState } from "react";
import { defaultUiPreferences, normalizeUiPreferences, type UiPreferences } from "../config";
import { getStorageData, setStorageData } from "../utils/storage";
import { useStorageSync } from "./useStorageSync";
import { translate } from "../data/system";
export function useUi(page: "popup" | "options") {
 const [preferences, setPreferences] = useState(defaultUiPreferences);
 const [ready, setReady] = useState(false);
 const [preferenceError, setPreferenceError] = useState(false);
 const load = useCallback(() => { void getStorageData("uiPreferences", defaultUiPreferences).then(value => {setPreferences(normalizeUiPreferences(value)); setReady(true);}).catch(() => {setReady(true);setPreferenceError(true);}); }, []);
 useEffect(load, [load]); useStorageSync(["uiPreferences"], load);
 const t = translate(preferences.language);
 useEffect(() => {document.documentElement.dataset.theme = preferences.theme; document.documentElement.lang = preferences.language; document.title = page === "options" ? t("Settings") + " — Tabs Groups Pro" : "Tabs Groups Pro";}, [preferences, page]);
 const queue = useRef(Promise.resolve());
 function savePreferences(patch: Partial<UiPreferences>) {
 const operation = queue.current.catch(() => {}).then(async () => { const current = normalizeUiPreferences(await getStorageData("uiPreferences", defaultUiPreferences)); const next = normalizeUiPreferences({...current, ...patch}); await setStorageData("uiPreferences", next);setPreferences(next);setPreferenceError(false);});
 queue.current = operation; void operation.catch(() => setPreferenceError(true));
 }
 return {preferences, ready, savePreferences, t, preferenceError};
}
