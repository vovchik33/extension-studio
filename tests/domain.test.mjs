import test from "node:test";
import assert from "node:assert/strict";
import {
  recallDelay,
  nextIndex,
  nextTopicIndex,
  newerRecord,
  progressKey,
  positionKey,
} from "../src/utils/learning.ts";
import {
  validateTopic,
  validateDirectory,
  validateLevels,
} from "../scripts/validate-data.mjs";
test("reading and recall timing gives short cards at least nine seconds", () => {
  assert.equal(recallDelay("Hello. Nice to meet you.", 150, 3), 9000);
  assert.equal(recallDelay(Array(50).fill("word").join(" "), 150, 3), 23000);
  assert.equal(recallDelay("Hi", 150, 5), 11000);
});
test("navigation wraps in both directions", () => {
  assert.equal(nextIndex(0, -1, 8), 7);
  assert.equal(nextIndex(7, 1, 8), 0);
  assert.equal(nextIndex(0, 1, 0), 0);
});
test("latest attempt wins while progress stays separate by target language", () => {
  const old = { updatedAt: 1, outcome: "needed-help" };
  const recent = { updatedAt: 2, outcome: "practiced" };
  assert.equal(newerRecord(old, recent), recent);
  assert.equal(newerRecord(recent, old), recent);
  assert.notEqual(
    progressKey("en", "hotel", "room"),
    progressKey("es", "hotel", "room"),
  );
});
test("bundled data has matching translation keys", async () => {
  assert.equal(
    await validateDirectory(
      new URL("../src/data/levels/A1/topics", import.meta.url),
    ),
    12,
  );
});
test("data validation catches missing word translations and unmatched example keys", () => {
  const word = { text: "hello" };
  assert.throws(
    () =>
      validateTopic(
        "greetings",
        { en: { hello: word }, bg: {} },
        { en: { hello: { one: "Hello" } }, bg: {} },
      ),
    /word IDs/,
  );
  assert.throws(
    () =>
      validateTopic(
        "greetings",
        { en: { hello: word }, bg: { hello: word } },
        { en: { hello: { one: "Hello" } }, bg: { hello: { two: "Здравей" } } },
      ),
    /example IDs/,
  );
});

test("all six level folders validate, including empty future levels", async () => {
  assert.equal(
    await validateLevels(new URL("../src/data/levels", import.meta.url)),
    12,
  );
});
test("level progress and positions are isolated while A1 retains saved keys", () => {
  assert.equal(
    progressKey("en", "hotel", "room", "A1"),
    "progress:en:hotel:room",
  );
  assert.notEqual(
    progressKey("en", "hotel", "room", "A1"),
    progressKey("en", "hotel", "room", "B1"),
  );
  assert.equal(positionKey("uk", "en", "A1"), "position:uk:en");
  assert.notEqual(positionKey("uk", "en", "A1"), positionKey("uk", "en", "A2"));
});

test("deck selects the topic content from the chosen level only", async () => {
  const { makeDeckForLevel } = await import("../src/data/deck.ts");
  const topic = (level, text) => ({
    level,
    id: "hotel",
    label: "Hotel",
    words: { en: { room: { text } }, uk: { room: { text: "Номер" } } },
    examples: { en: { room: { one: text } }, uk: { room: { one: "Номер" } } },
  });
  const catalog = [topic("A1", "Room"), topic("B1", "Suite")];
  const preferences = {
    targetLanguage: "en",
    nativeLanguage: "uk",
    topics: ["hotel"],
    level: "B1",
  };
  const deck = makeDeckForLevel(preferences, catalog);
  assert.equal(deck.length, 1);
  assert.equal(deck[0].target.text, "Suite");
  assert.equal(deck[0].id, "B1:hotel:room");
  assert.equal(
    makeDeckForLevel({ ...preferences, level: "A1" }, catalog)[0].id,
    "hotel:room",
  );
  assert.deepEqual(
    makeDeckForLevel({ ...preferences, level: "C2" }, catalog),
    [],
  );
});

test("topic navigation jumps to the next topic's first card and wraps in selected order", () => {
  const cards = [
    "hotel:room",
    "hotel:key",
    "greetings:hello",
    "greetings:goodbye",
    "home:door",
  ].map((id) => ({ id }));
  assert.equal(nextTopicIndex(cards, 1), 2);
  assert.equal(nextTopicIndex(cards, 3), 4);
  assert.equal(nextTopicIndex(cards, 4), 0);
  assert.equal(
    nextTopicIndex([{ id: "B1:hotel:room" }, { id: "B1:home:door" }], 0),
    1,
  );
  assert.equal(nextTopicIndex(cards.slice(0, 2), 1), 0);
  assert.equal(nextTopicIndex([], 0), 0);
});
