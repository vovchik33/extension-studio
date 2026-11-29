export const DEFAULT_SYNC_CODE = "my-cloud-groups";
export const DEFAULT_GROUPS_ENABLED = true;
export const SYNC_URL =
  (import.meta.env.VITE_SYNC_URL as string | undefined)?.replace(/\/$/, "") ??
  "";

import { uiCatalog } from "./ui-catalog.ts";
import { normalizeUiPreferences as normalizeShared } from "@extensions/core";
export { defaultUiPreferences, type UiPreferences } from "@extensions/core";
export const { themes, languageLabels, languageOptions } = uiCatalog;
export const normalizeUiPreferences = (value: unknown) =>
  normalizeShared(value, uiCatalog);
