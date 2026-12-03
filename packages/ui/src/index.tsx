import type { SelectHTMLAttributes } from "react";
import {
  themes,
  languageOptions,
  type ThemeId,
  type UiLanguage,
} from "@extensions/core";
type Props<T extends string> = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "value" | "onChange"
> & { value: T; onValueChange: (value: T) => void };
export function ThemeSelect({
  value,
  onValueChange,
  labelForTheme,
  includeSystem = true,
  availableThemes = themes,
  ...props
}: Props<ThemeId> & {
  labelForTheme: (theme: ThemeId) => string;
  includeSystem?: boolean;
  availableThemes?: readonly ThemeId[];
}) {
  return (
    <select
      {...props}
      value={value}
      onChange={(e) => onValueChange(e.target.value as ThemeId)}
    >
      {availableThemes
        .filter((t) => includeSystem || t !== "system")
        .map((theme) => (
          <option key={theme} value={theme}>
            {labelForTheme(theme)}
          </option>
        ))}
    </select>
  );
}
export function LanguageSelect({
  availableLanguages = languageOptions,
  value,
  onValueChange,
  ...props
}: Props<UiLanguage> & {
  availableLanguages?: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <select
      {...props}
      value={value}
      onChange={(e) => onValueChange(e.target.value as UiLanguage)}
    >
      {availableLanguages.map(([code, label]) => (
        <option key={code} value={code}>
          {label}
        </option>
      ))}
    </select>
  );
}

export { RelatedProjects } from "./RelatedProjects";
