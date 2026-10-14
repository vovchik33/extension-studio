import { useCallback, useEffect, useRef, useState } from "react";
import {
  defaultPreferences,
  defaultVoices,
  normalizeUiLanguage,
} from "../config";
import type { Preferences, VoicePreferences } from "../types";
import { getStorageData, setStorageData } from "../utils/storage";
import { useStorageSync } from "./useStorageSync";
export function usePreferences() {
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences);
  const [voices, setVoices] = useState<VoicePreferences>(defaultVoices);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    Promise.all([
      getStorageData("preferences", defaultPreferences),
      getStorageData("voicePreferences", defaultVoices, "local"),
    ])
      .then(([p, v]) => {
        setPreferences({
          ...defaultPreferences,
          ...p,
          uiLanguage: normalizeUiLanguage(p.uiLanguage),
        });
        setVoices({ ...defaultVoices, ...v });
        setReady(true);
      })
      .catch(() =>
        setError(
          "Could not load preferences. Reopen the extension to try again.",
        ),
      );
  }, []);
  useEffect(load, [load]);
  useStorageSync(["preferences"], load);
  useStorageSync(["voicePreferences"], load, "local");
  const preferenceWrites = useRef(Promise.resolve());
  const voiceWrites = useRef(Promise.resolve());
  function savePreferences(p: Partial<Preferences>) {
    const write = preferenceWrites.current
      .catch(() => {})
      .then(async () => {
        const current = await getStorageData("preferences", defaultPreferences);
        const updated = { ...defaultPreferences, ...current, ...p };
        updated.uiLanguage = normalizeUiLanguage(updated.uiLanguage);
        await setStorageData("preferences", updated);
        setPreferences(updated);
      });
    preferenceWrites.current = write;
    return write;
  }
  function saveVoices(v: Partial<VoicePreferences>) {
    const write = voiceWrites.current
      .catch(() => {})
      .then(async () => {
        const current = await getStorageData(
          "voicePreferences",
          defaultVoices,
          "local",
        );
        const updated = { ...defaultVoices, ...current, ...v };
        await setStorageData("voicePreferences", updated, "local");
        setVoices(updated);
      });
    voiceWrites.current = write;
    return write;
  }
  return { preferences, voices, ready, error, savePreferences, saveVoices };
}
