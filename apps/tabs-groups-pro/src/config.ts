export const DEFAULT_SYNC_CODE = "my-cloud-groups";
export const DEFAULT_GROUPS_ENABLED = true;
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export { themes, languageLabels, languageOptions, defaultUiPreferences, normalizeUiPreferences, type UiPreferences } from "@extensions/core";
