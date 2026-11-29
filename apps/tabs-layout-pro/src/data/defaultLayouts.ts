import type { LayoutSettings, WindowLayout } from "../types";
import defaultLayouts from "./defaultLayouts.json";

export const DEFAULT_LAYOUTS: WindowLayout[] = defaultLayouts;

export const DEFAULT_LAYOUT_SETTINGS: LayoutSettings = {
  selectedLayoutId: "two-columns",
  layouts: DEFAULT_LAYOUTS,
  applyGap: false,
  gap: 0,
  applyMargins: false,
  margins: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
};

export function createDefaultLayoutSettings(): LayoutSettings {
  return structuredClone(DEFAULT_LAYOUT_SETTINGS);
}

// Only the untouched original collection is upgraded. Once migrated, deletions stay deleted.
const LEGACY_LAYOUT_IDS = [
  "two-columns",
  "two-rows",
  "three-columns",
  "quadrants",
];
export const LEGACY_DEFAULT_LAYOUTS = LEGACY_LAYOUT_IDS.map(
  (id) => DEFAULT_LAYOUTS.find((layout) => layout.id === id)!,
);
export function upgradeLegacyDefaultLayouts(
  settings: LayoutSettings,
): LayoutSettings {
  return JSON.stringify(settings.layouts) ===
    JSON.stringify(LEGACY_DEFAULT_LAYOUTS)
    ? { ...settings, layouts: structuredClone(DEFAULT_LAYOUTS) }
    : settings;
}
