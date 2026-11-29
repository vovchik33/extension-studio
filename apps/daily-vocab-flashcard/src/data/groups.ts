import type {
  Examples,
  LearningGroupId,
  Level,
  Preferences,
  Topic,
  Word,
} from "../types";

export function readCatalog(files: Record<string, unknown>): Topic[] {
  const topics: Record<string, Topic> = {};
  for (const [path, value] of Object.entries(files)) {
    const match = path.match(
      /^\.\/(?:levels\/([A-C][12])|lang\/([^/:]+)\/([^/:]+))\/topics\/([^/:]+)\/(words|examples)\/([^/]+)\.json$/,
    );
    if (!match) continue;
    const [, sharedLevel, owner, group, id, kind, language] = match;
    const level: LearningGroupId = sharedLevel
      ? (sharedLevel as Level)
      : `lang:${owner}:${group}`;
    const topic = (topics[`${level}:${id}`] ??= {
      id,
      level,
      targetLanguage: owner,
      label: readableName(id),
      words: {},
      examples: {},
    });
    if (kind === "words") topic.words[language] = value as Record<string, Word>;
    else topic.examples[language] = value as Examples;
  }
  return Object.values(topics).sort(
    (a, b) => a.level.localeCompare(b.level) || a.id.localeCompare(b.id),
  );
}

function readableName(id: string): string {
  const name = id.replace(/[_-]+/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function groupLabel(level: LearningGroupId) {
  if (!level.startsWith("lang:")) return { key: level, fallback: level };
  const [, language, group] = level.split(":");
  return { key: `groups.${language}.${group}`, fallback: readableName(group) };
}

export function topicLabelKey(level: LearningGroupId, topic: string): string {
  if (!level.startsWith("lang:")) return `topics.${topic}`;
  return `topics.${level.replaceAll(":", ".")}.${topic}`;
}

export function supportedTopics(
  selection: Pick<Preferences, "nativeLanguage" | "targetLanguage">,
  catalog: readonly Topic[],
): Topic[] {
  if (selection.nativeLanguage === selection.targetLanguage) return [];
  return catalog.filter(
    (topic) =>
      (!topic.targetLanguage || topic.targetLanguage === selection.targetLanguage) &&
      topic.words[selection.nativeLanguage] &&
      topic.words[selection.targetLanguage],
  );
}

export function availableGroups(
  selection: Pick<Preferences, "nativeLanguage" | "targetLanguage">,
  catalog: readonly Topic[],
): LearningGroupId[] {
  return [...new Set(supportedTopics(selection, catalog).map((topic) => topic.level))]
    .sort((a, b) => a.localeCompare(b));
}

export function normalizeLearningSelection(
  preferences: Preferences,
  catalog: readonly Topic[],
): Preferences {
  const groups = availableGroups(preferences, catalog);
  const level = groups.includes(preferences.level) ? preferences.level : groups[0];
  if (!level) {
    return preferences.topics.length ? { ...preferences, topics: [] } : preferences;
  }
  const available = supportedTopics(preferences, catalog)
    .filter((topic) => topic.level === level)
    .map((topic) => topic.id);
  let topics = preferences.topics.filter((id) => available.includes(id));
  if (level !== preferences.level || (preferences.topics.length && !topics.length)) {
    topics = available;
  }
  if (
    level === preferences.level &&
    topics.length === preferences.topics.length &&
    topics.every((id, index) => id === preferences.topics[index])
  ) {
    return preferences;
  }
  return { ...preferences, level, topics };
}
