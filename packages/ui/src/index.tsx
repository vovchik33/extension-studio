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
  ...props
}: Props<ThemeId> & {
  labelForTheme: (theme: ThemeId) => string;
  includeSystem?: boolean;
}) {
  return (
    <select
      {...props}
      value={value}
      onChange={(e) => onValueChange(e.target.value as ThemeId)}
    >
      {themes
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
  value,
  onValueChange,
  ...props
}: Props<UiLanguage>) {
  return (
    <select
      {...props}
      value={value}
      onChange={(e) => onValueChange(e.target.value as UiLanguage)}
    >
      {languageOptions.map(([code, label]) => (
        <option key={code} value={code}>
          {label}
        </option>
      ))}
    </select>
  );
}
