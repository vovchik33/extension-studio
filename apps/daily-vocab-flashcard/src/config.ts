import { themes as sharedThemes, normalizeLanguage, languageOptions as uiLanguageOptions } from "@extensions/core";
export { uiLanguageOptions };
import type { Level, Preferences, Theme, VoicePreferences } from "./types";
export const languageLabels: Record<string, string> = {
  de: "Deutsch",
  en: "English",
  bg: "Български",
  es: "Español",
  pl: "Polski",
  ro: "Română",
  uk: "Українська",
};
export const languageOptions = Object.entries(languageLabels).sort(([, a], [, b]) =>
  a.localeCompare(b, "en"),
);
export const locales: Record<string, string> = {
  en: "en-US",
  bg: "bg-BG",
  es: "es-ES",
  uk: "uk-UA",
  de: "de-DE",
  pl: "pl-PL",
  ro: "ro-RO",
};
export const levels: Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
export const themes: Theme[] = sharedThemes.filter(theme=>theme!=="system");
export const defaultPreferences: Preferences = {
  level: "A1",
  theme: "system",
  uiLanguage: "en",
  nativeLanguage: "bg",
  targetLanguage: "en",
  topics: ["greetings", "hotel"],
  translation: false,
  transcription: false,
  examples: false,
  learning: false,
  autoplay: false,
  exampleDelay: 2,
  readingSpeed: 150,
  recallSeconds: 3,
};
export const defaultVoices: VoicePreferences = {
  nativeVoice: "",
  targetVoice: "",
  rate: 0.9,
  localOnly: true,
};

export function normalizeUiLanguage(value: unknown): Preferences["uiLanguage"] {
  return normalizeLanguage(value);
}
