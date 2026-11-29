import type { Preferences } from "../types";
import { makeDeckForLevel } from "./deck";
import { readCatalog } from "./groups";

const files = import.meta.glob(
  [
    "./levels/*/topics/*/{words,examples}/*.json",
    "./lang/*/*/topics/*/{words,examples}/*.json",
  ],
  { eager: true, import: "default" },
) as Record<string, unknown>;

export const catalog = readCatalog(files);
export const languages = [...new Set(catalog.flatMap((topic) => Object.keys(topic.words)))];

export function makeDeck(preferences: Preferences) {
  return makeDeckForLevel(preferences, catalog);
}
