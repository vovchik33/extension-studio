import type { Card, Preferences, Topic } from "../types";
export function makeDeckForLevel(p: Preferences, catalog: Topic[]): Card[] {
  return p.topics.flatMap((id) => {
    const topic = catalog.find((t) => t.id === id && t.level === p.level);
    if (!topic) return [];
    return Object.entries(topic.words[p.targetLanguage] ?? {}).flatMap(
      ([word, target]) => {
        const native = topic.words[p.nativeLanguage]?.[word];
        if (!native) return [];
        return [
          {
            id: p.level === "A1" ? `${id}:${word}` : `${p.level}:${id}:${word}`,
            topic: topic.label,
            target,
            native,
            examples: Object.entries(
              topic.examples[p.targetLanguage]?.[word] ?? {},
            ).flatMap(([example, text]) => {
              const translation =
                topic.examples[p.nativeLanguage]?.[word]?.[example];
              return translation
                ? [{ id: example, target: text, native: translation }]
                : [];
            }),
          },
        ];
      },
    );
  });
}
