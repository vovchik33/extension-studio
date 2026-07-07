export const DEFAULT_SYNC_CODE = "my-cloud-groups";
export const DEFAULT_AUTO_GROUP_ENABLED = true;
export const DEFAULT_TAG_MATCH_ENABLED = true;
export const DEFAULT_GROUPS_ENABLED = true;
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL as string | undefined)?.replace(/\/$/, "") ?? "";
