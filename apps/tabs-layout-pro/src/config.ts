import { uiCatalog } from "./ui-catalog.ts";
import { normalizeUiPreferences as normalizeShared } from "@extensions/core";
export { defaultUiPreferences, type UiPreferences } from "@extensions/core";
export const { themes, languageLabels, languageOptions } = uiCatalog;
export const normalizeUiPreferences = (value: unknown) =>
  normalizeShared(value, uiCatalog);
