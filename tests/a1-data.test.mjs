import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { makeDeckForLevel } from "../src/data/deck.ts";
import { validateTopic } from "../scripts/validate-data.mjs";
const languages = ["en", "bg", "es", "uk"];
const root = new URL("../src/data/levels/A1/topics/", import.meta.url);
const topics = [];
const topicDirectories = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
for (const id of topicDirectories) {
  const topic = { id, label: id, level: "A1", words: {}, examples: {} };
  for (const kind of ["words", "examples"])
    for (const language of languages)
      topic[kind][language] = JSON.parse(
        await readFile(new URL(`${id}/${kind}/${language}.json`, root), "utf8"),
      );
  topics.push(topic);
}
test("A1 contains all twelve topics with thirty words and two distinct examples in every language", () => {
  assert.deepEqual(
    topics.map((t) => t.id),
    [
      "daily_routine",
      "family",
      "feelings_needs",
      "food_drinks",
      "greetings",
      "home",
      "hotel",
      "numbers_time",
      "places_directions",
      "shopping",
      "travel_transport",
      "weather_seasons",
    ],
  );
  for (const topic of topics)
    validateTopic(topic.id, topic.words, topic.examples, {
      words: 30,
      examples: 2,
    });
});
test("all twelve language pairs produce 360 cards and 720 translated examples", () => {
  for (const targetLanguage of languages)
    for (const nativeLanguage of languages) {
      if (nativeLanguage === targetLanguage) continue;
      const deck = makeDeckForLevel(
        {
          level: "A1",
          topics: topics.map((t) => t.id),
          nativeLanguage,
          targetLanguage,
        },
        topics,
      );
      assert.equal(deck.length, 360);
      assert.equal(new Set(deck.map((c) => c.id)).size, 360);
      assert.equal(
        deck.reduce((sum, c) => sum + c.examples.length, 0),
        720,
      );
      assert.ok(deck.some((c) => c.id === "greetings:hello"));
      assert.ok(deck.some((c) => c.id === "hotel:reservation"));
    }
});
test("A1 count validation rejects incomplete topics", () => {
  const topic = topics[0];
  assert.throws(
    () =>
      validateTopic(topic.id, topic.words, topic.examples, {
        words: 31,
        examples: 2,
      }),
    /expected 31 words/,
  );
  assert.throws(
    () =>
      validateTopic(topic.id, topic.words, topic.examples, {
        words: 30,
        examples: 3,
      }),
    /expected 3 examples/,
  );
});

test("every A1 word has a bundled IPA transcription in all four languages", () => {
  for (const topic of topics)
    for (const language of languages)
      for (const [id, word] of Object.entries(topic.words[language])) {
        assert.match(word.transcription, /^\/[^/]+\/$/u, `${topic.id}/${language}/${id}`);
        assert.doesNotMatch(word.transcription, /[\u0400-\u04ff]/u);
      }
});
