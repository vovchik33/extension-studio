import type { Card } from "../types";
export function quizChoices(
  card: Card,
  cards: readonly Card[],
  random = Math.random,
): string[] {
  const topic = (id: string) => id.split(":").slice(0, -1).join(":");
  const normalize = (text: string) =>
    text.trim().normalize("NFKC").toLocaleLowerCase();
  const seen = new Set([normalize(card.native.text)]);
  const distractors: string[] = [];
  for (const candidate of cards) {
    const text = candidate.native.text;
    if (topic(candidate.id) !== topic(card.id) || seen.has(normalize(text)))
      continue;
    seen.add(normalize(text));
    distractors.push(text);
  }
  function shuffle(items: string[]) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  return shuffle([card.native.text, ...shuffle(distractors).slice(0, 3)]);
}
