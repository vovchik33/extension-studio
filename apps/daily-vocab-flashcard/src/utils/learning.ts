export function recallDelay(
  text: string,
  wordsPerMinute: number,
  recallSeconds: number,
): number {
  const count = text.trim().split(/\s+/u).filter(Boolean).length;
  return (
    (Math.max(6, (count / Math.max(60, wordsPerMinute)) * 60) + recallSeconds) *
    1000
  );
}
export function nextIndex(
  index: number,
  direction: number,
  count: number,
): number {
  return count ? (index + direction + count) % count : 0;
}
export function progressKey(
  target: string,
  topic: string,
  word: string,
  level: string = "A1",
): string {
  const prefix = level === "A1" ? "" : `${level}:`;
  return `progress:${target}:${prefix}${topic}:${word}`;
}
export function positionKey(
  native: string,
  target: string,
  level: string = "A1",
): string {
  return level === "A1"
    ? `position:${native}:${target}`
    : `position:${native}:${target}:${level}`;
}
export function newerRecord<T extends { updatedAt: number }>(
  existing: T | undefined,
  incoming: T,
): T {
  return !existing || incoming.updatedAt > existing.updatedAt
    ? incoming
    : existing;
}

export function nextTopicIndex(
  cards: readonly { id: string }[],
  index: number,
): number {
  if (!cards.length) return 0;
  const topic = (id: string) => id.split(":").slice(-2)[0];
  const first = new Map<string, number>();
  cards.forEach((card, i) => {
    if (!first.has(topic(card.id))) first.set(topic(card.id), i);
  });
  const topics = [...first.keys()];
  const current = topic(cards[index]?.id ?? cards[0].id);
  return first.get(topics[(topics.indexOf(current) + 1) % topics.length]) ?? 0;
}
