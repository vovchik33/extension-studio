export const DEFAULT_SYNC_CODE = "my-cloud-groups";
export const DEFAULT_GROUPS_ENABLED = true;
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export const themes = [
  "system",
  "light",
  "dark",
  "dark-grass",
  "sage",
  "ocean",
  "lavender",
] as const;
export const languageLabels = {
  de: "Deutsch",
  en: "English",
  uk: "Українська",
  bg: "Български",
  es: "Español",
  pl: "Polski",
  ro: "Română",
};
export const languageOptions = Object.entries(languageLabels).sort(([, a], [, b]) =>
  a.localeCompare(b, "en"),
);
export interface UiPreferences {
  theme: (typeof themes)[number];
  language: keyof typeof languageLabels;
}
export const defaultUiPreferences: UiPreferences = {
  theme: "system",
  language: "en",
};
export function normalizeUiPreferences(value: unknown): UiPreferences {
  const p =
    value && typeof value === "object" ? (value as Partial<UiPreferences>) : {};
  return {
    theme: themes.includes(p.theme!) ? p.theme! : "system",
    language:
      p.language && Object.hasOwn(languageLabels, p.language)
        ? p.language
        : "en",
  };
}
