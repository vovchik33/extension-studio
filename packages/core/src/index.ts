import { themes, languageLabels } from "./registry.ts";
export { themes, languageLabels };
export type ThemeId = (typeof themes)[number];
export type UiLanguage = keyof typeof languageLabels;
export const languageOptions = Object.entries(languageLabels).sort(
  ([, a], [, b]) => a.localeCompare(b, "en"),
);
export const defaultUiPreferences = {
  theme: "system" as ThemeId,
  language: "en" as UiLanguage,
};
export interface UiPreferences {
  theme: ThemeId;
  language: UiLanguage;
}
export function normalizeLanguage(value: unknown): UiLanguage {
  return typeof value === "string" && Object.hasOwn(languageLabels, value)
    ? (value as UiLanguage)
    : "en";
}
export function normalizeUiPreferences(
  value: unknown,
  scope: {
    themes: readonly ThemeId[];
    languageLabels: Partial<Record<UiLanguage, string>>;
  } = { themes, languageLabels },
): UiPreferences {
  const p =
    value && typeof value === "object" ? (value as Partial<UiPreferences>) : {};
  return {
    theme: scope.themes.includes(p.theme!) ? p.theme! : "system",
    language:
      typeof p.language === "string" &&
      Object.hasOwn(scope.languageLabels, p.language)
        ? (p.language as UiLanguage)
        : "en",
  };
}
export type Messages = Record<string, string>;
export type Translator = (
  key: string,
  values?: Record<string, string | number>,
  fallback?: string,
) => string;
export function createTranslator(
  language: string,
  dictionaries: Record<string, Messages>,
  legacyMessages = false,
): Translator {
  const english = dictionaries.en ?? {};
  const messages = Object.hasOwn(dictionaries, language)
    ? dictionaries[language]
    : english;
  return (key, values = {}, fallback = key) => {
    const resolved =
      legacyMessages && !Object.hasOwn(english, key)
        ? (Object.keys(english).find((k) => english[k] === key) ?? key)
        : key;
    const text =
      (Object.hasOwn(messages, resolved) ? messages[resolved] : undefined) ??
      (Object.hasOwn(english, resolved) ? english[resolved] : undefined) ??
      fallback;
    return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      values[name] === undefined ? placeholder : String(values[name]),
    );
  };
}

export function createUiCatalog(state: {
  themes: readonly string[];
  languages: readonly string[];
  disabledThemes: readonly string[];
  disabledLanguages: readonly string[];
}) {
  const activeThemes = state.themes.filter(
    (id) =>
      themes.includes(id as ThemeId) && !state.disabledThemes.includes(id),
  ) as ThemeId[];
  const activeLanguages = state.languages.filter(
    (id) =>
      Object.hasOwn(languageLabels, id) &&
      !state.disabledLanguages.includes(id),
  ) as UiLanguage[];
  const labels = Object.fromEntries(
    activeLanguages.map((id) => [id, languageLabels[id]]),
  ) as Partial<Record<UiLanguage, string>>;
  return {
    themes: activeThemes,
    languageLabels: labels,
    languageOptions: activeLanguages
      .map((id) => [id, languageLabels[id]] as [UiLanguage, string])
      .sort(([, a], [, b]) => a.localeCompare(b, "en")),
  };
}
