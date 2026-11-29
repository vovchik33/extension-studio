const TAB_GROUP_COLORS: chrome.tabGroups.ColorEnum[] = [
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
];

export function mapHexToTabGroupColor(hex?: string): chrome.tabGroups.ColorEnum {
  if (!hex) return "grey";

  const normalized = hex.trim().toLowerCase();
  const knownColors: Record<string, chrome.tabGroups.ColorEnum> = {
    "#8b5cf6": "purple",
    "#ec4899": "pink",
    "#3b82f6": "blue",
    "#06b6d4": "cyan",
    "#10b981": "green",
    "#ef4444": "red",
    "#f50a0a": "red",
    "#14b8a6": "cyan",
    "#f59e0b": "orange",
    "#64748b": "grey",
    "#4f46e5": "purple",
  };

  if (knownColors[normalized]) {
    return knownColors[normalized];
  }

  const rgb = parseHexColor(normalized);
  if (!rgb) return "grey";

  return nearestTabGroupColor(rgb);
}

function parseHexColor(hex: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return null;

  const value = match[1];
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function nearestTabGroupColor(rgb: { r: number; g: number; b: number }): chrome.tabGroups.ColorEnum {
  const palette: Record<chrome.tabGroups.ColorEnum, { r: number; g: number; b: number }> = {
    grey: { r: 100, g: 116, b: 139 },
    blue: { r: 59, g: 130, b: 246 },
    red: { r: 239, g: 68, b: 68 },
    yellow: { r: 234, g: 179, b: 8 },
    green: { r: 16, g: 185, b: 129 },
    pink: { r: 236, g: 72, b: 153 },
    purple: { r: 139, g: 92, b: 246 },
    cyan: { r: 6, g: 182, b: 212 },
    orange: { r: 249, g: 115, b: 22 },
  };

  let bestColor: chrome.tabGroups.ColorEnum = "grey";
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const colorName of TAB_GROUP_COLORS) {
    const sample = palette[colorName];
    const distance =
      (rgb.r - sample.r) ** 2 + (rgb.g - sample.g) ** 2 + (rgb.b - sample.b) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      bestColor = colorName;
    }
  }

  return bestColor;
}
