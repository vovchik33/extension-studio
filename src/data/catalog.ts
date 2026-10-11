import type { Examples, Level, Preferences, Topic, Word } from "../types";
import { makeDeckForLevel } from "./deck";
const files = import.meta.glob("./levels/*/topics/*/{words,examples}/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;
const topics: Record<string, Topic> = {};
for (const [path, value] of Object.entries(files)) {
  const match = path.match(
    /levels\/([^/]+)\/topics\/([^/]+)\/(words|examples)\/([^/]+)\.json$/,
  );
  if (!match) continue;
  const [, level, id, kind, language] = match;
  const topic = (topics[`${level}:${id}`] ??= {
    id,
    level: level as Level,
    label: id[0].toUpperCase() + id.slice(1),
    words: {},
    examples: {},
  });
  if (kind === "words") topic.words[language] = value as Record<string, Word>;
  else topic.examples[language] = value as Examples;
}
export const catalog = Object.values(topics).sort(
  (a, b) => a.level.localeCompare(b.level) || a.id.localeCompare(b.id),
);
export const languages = [
  ...new Set(catalog.flatMap((t) => Object.keys(t.words))),
].sort();
export function makeDeck(p: Preferences) {
  return makeDeckForLevel(p, catalog);
}
