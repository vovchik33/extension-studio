import uiConfig from "../src/ui.config.json" with {type:"json"};
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { makeDeckForLevel } from "../src/data/deck.ts";
import { validateTopic } from "../scripts/validate-data.mjs";

const root = new URL("../src/data/levels/A2/topics/", import.meta.url);
const languages = ["bg", "de", "en", "es", "pl", "ro", "uk"];
const topicEntries = await readdir(root, { withFileTypes: true });
const topics = [];
for (const { name: id } of topicEntries.filter((entry) => entry.isDirectory())) {
  const topic = { id, label: id, level: "A2", words: {}, examples: {} };
  for (const kind of ["words", "examples"]) {
    const dir = new URL(`${id}/${kind}/`, root);
    const files = (await readdir(dir)).filter((file) => file.endsWith(".json"));
    for (const file of files) {
      topic[kind][file.slice(0, -5)] = JSON.parse(
        await readFile(new URL(file, dir), "utf8"),
      );
    }
  }
  topics.push(topic);
}

test("A2 contains fifteen fully translated topics with IPA and two examples per entry", async () => {
  assert.equal(topics.length, 15);
  for (const language of uiConfig.languages) {
    const dictionary = JSON.parse(
      await readFile(new URL(`../src/data/system/${language}.json`, import.meta.url), "utf8"),
    );
    for (const topic of topics) assert.ok(dictionary[`topics.${topic.id}`]);
  }
  for (const topic of topics) {
    assert.deepEqual(Object.keys(topic.words).sort(), languages);
    validateTopic(topic.id, topic.words, topic.examples, { words: 30, examples: 2 });
    for (const language of languages) {
      for (const [id, word] of Object.entries(topic.words[language])) {
        assert.match(word.transcription, /^\/[^/\u0400-\u04ff]+\/$/u, `${topic.id}/${language}/${id}`);
      }
    }
  }
});

test("each of the 42 A2 language pairs produces 450 complete cards", () => {
  for (const nativeLanguage of languages) {
    for (const targetLanguage of languages) {
      if (targetLanguage === nativeLanguage) continue;
      const deck = makeDeckForLevel(
        { level: "A2", topics: topics.map((topic) => topic.id), nativeLanguage, targetLanguage },
        topics,
      );
      assert.equal(deck.length, 450);
      assert.equal(new Set(deck.map((card) => card.id)).size, 450);
      assert.ok(deck.every((card) => card.id.startsWith("A2:") && card.examples.length === 2));
    }
  }
});
