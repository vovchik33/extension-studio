import uiConfig from "../src/ui.config.json" with {type:"json"};
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  readCatalog,
  availableGroups,
  normalizeLearningSelection,
  supportedTopics,
  groupLabel,
  topicLabelKey,
} from "../src/data/groups.ts";
import { makeDeckForLevel } from "../src/data/deck.ts";
import { progressKey, positionKey, nextTopicIndex } from "../src/utils/learning.ts";
import { quizChoices } from "../src/utils/quiz.ts";
import { defaultPreferences } from "../src/config.ts";
import { validateLanguageGroups, validateTopic } from "../scripts/validate-data.mjs";

const group = "lang:en:phrasal_verbs";
const word = (text) => ({ text });
const fixture = (level, id, languages = ["en", "bg"], targetLanguage) => ({
  level, id, targetLanguage, label: id,
  words: Object.fromEntries(languages.map((lang) => [lang, { example: word(lang) }])),
  examples: Object.fromEntries(languages.map((lang) => [lang, { example: { one: lang } }])),
});
const catalog = [
  fixture("A1", "get"),
  fixture("A2", "get", ["en", "bg", "de"]),
  fixture(group, "get", ["en", "bg", "de"], "en"),
  fixture("lang:en:idioms", "get", ["en", "bg"], "en"),
  fixture("lang:de:verbs", "get", ["de", "en"], "de"),
];
const preferences = { ...defaultPreferences, level: group, topics: ["get"] };

test("catalog discovery isolates shared topic names across levels, owners and groups", () => {
  const content = {
    "./levels/A1/topics/get/words/en.json": { item: word("Shared") },
    "./levels/A1/topics/get/examples/en.json": { item: { one: "Shared example" } },
    "./lang/en/phrasal_verbs/topics/get/words/en.json": { item: word("Get up") },
    "./lang/en/phrasal_verbs/topics/get/examples/en.json": { item: { one: "Get up early." } },
    "./lang/de/phrasal_verbs/topics/get/words/de.json": { item: word("German") },
    "./lang/en/idioms/topics/get/words/en.json": { item: word("Idiom") },
  };
  const topics = readCatalog(content);
  assert.equal(topics.length, 4);
  assert.equal(topics.find((topic) => topic.level === group).words.en.item.text, "Get up");
  assert.equal(topics.find((topic) => topic.level === group).examples.en.item.one, "Get up early.");
  assert.equal(topics.find((topic) => topic.level === group).targetLanguage, "en");
  assert.equal(topics.find((topic) => topic.level === "lang:de:phrasal_verbs").targetLanguage, "de");
  assert.equal(topics.find((topic) => topic.level === "A1").targetLanguage, undefined);
  assert.equal(groupLabel(group).key, "groups.en.phrasal_verbs");
  assert.equal(groupLabel("lang:en:future_group").fallback, "Future group");
  assert.equal(topicLabelKey(group, "get"), "topics.lang.en.phrasal_verbs.get");
  assert.equal(topicLabelKey("A1", "get"), "topics.get");
});

test("group options depend on the target and available native translations", () => {
  assert.deepEqual(availableGroups(preferences, catalog), ["A1", "A2", "lang:en:idioms", group]);
  assert.deepEqual(availableGroups({ nativeLanguage: "de", targetLanguage: "en" }, catalog), ["A2", group]);
  assert.deepEqual(availableGroups({ nativeLanguage: "en", targetLanguage: "de" }, catalog), ["A2", "lang:de:verbs"]);
  assert.deepEqual(availableGroups({ nativeLanguage: "en", targetLanguage: "en" }, catalog), []);
  assert.deepEqual(availableGroups({ nativeLanguage: "fr", targetLanguage: "en" }, catalog), []);
  assert.ok(supportedTopics(preferences, catalog).every((topic) => topic.targetLanguage !== "de"));
});

test("normalization preserves available selections and intentional empty topic choices", () => {
  assert.equal(normalizeLearningSelection(preferences, catalog), preferences);
  const unchecked = { ...preferences, topics: [] };
  assert.equal(normalizeLearningSelection(unchecked, catalog), unchecked);
  const changedUi = { ...preferences, uiLanguage: "pl" };
  assert.equal(normalizeLearningSelection(changedUi, catalog), changedUi);
  const staleTopics = { ...preferences, topics: ["removed", "get"] };
  assert.deepEqual(normalizeLearningSelection(staleTopics, catalog).topics, ["get"]);
  assert.deepEqual(normalizeLearningSelection({ ...preferences, topics: ["removed"] }, catalog).topics, ["get"]);
});

test("language changes and stale synchronized selections fall back while retaining the language pair", () => {
  const changed = normalizeLearningSelection(
    { ...preferences, nativeLanguage: "bg", targetLanguage: "de" }, catalog,
  );
  assert.equal(changed.level, "A2");
  assert.equal(changed.nativeLanguage, "bg");
  assert.equal(changed.targetLanguage, "de");
  assert.deepEqual(changed.topics, ["get"]);
  const removedGroup = normalizeLearningSelection({ ...preferences, level: "lang:en:removed" }, catalog);
  assert.equal(removedGroup.level, "A1");
  const unsupported = normalizeLearningSelection({ ...preferences, nativeLanguage: "fr" }, catalog);
  assert.equal(unsupported.nativeLanguage, "fr");
  assert.equal(unsupported.targetLanguage, "en");
  assert.deepEqual(unsupported.topics, []);
  const onlyGroup = normalizeLearningSelection(
    { ...defaultPreferences, targetLanguage: "fr" },
    [fixture("lang:fr:verbs", "regular", ["fr", "bg"], "fr")],
  );
  assert.equal(onlyGroup.level, "lang:fr:verbs");
  assert.deepEqual(onlyGroup.topics, ["regular"]);
});

test("deck building enforces ownership even when preferences bypass normalization", () => {
  assert.equal(makeDeckForLevel(preferences, catalog)[0].id, `${group}:get:example`);
  assert.deepEqual(makeDeckForLevel({ ...preferences, nativeLanguage: "en", targetLanguage: "bg" }, catalog), []);
  assert.deepEqual(makeDeckForLevel({ ...preferences, nativeLanguage: "en", targetLanguage: "de" }, catalog), []);
  assert.deepEqual(makeDeckForLevel(preferences, [fixture(group, "get", ["en", "bg"], "de")]), []);
});

test("group keys isolate progress, positions and quiz choices while retaining CEFR keys", () => {
  const key = progressKey("en", "get", "get_up", group);
  assert.equal(key, "progress:en:lang:en:phrasal_verbs:get:get_up");
  assert.notEqual(key, progressKey("en", "get", "get_up", "A2"));
  assert.notEqual(key, progressKey("en", "get", "get_up", "lang:en:idioms"));
  assert.equal(progressKey("en", "get", "get_up"), "progress:en:get:get_up");
  assert.equal(positionKey("bg", "en", "A2"), "position:bg:en:A2");
  assert.equal(positionKey("bg", "en", group), "position:bg:en:lang:en:phrasal_verbs");
  const cards = [
    { id: `${group}:get:a`, native: word("A") },
    { id: `${group}:get:b`, native: word("B") },
    { id: `${group}:put:a`, native: word("Put") },
    { id: "lang:en:idioms:get:a", native: word("Idiom") },
    { id: "A2:get:a", native: word("Shared") },
  ];
  assert.deepEqual(new Set(quizChoices(cards[0], cards)), new Set(["A", "B"]));
  assert.equal(nextTopicIndex(cards.slice(0, 3), 0), 2);
  assert.equal(nextTopicIndex(cards.slice(0, 3), 2), 0);
});

test("generic group validation permits flexible sizes and requires its owning language", async () => {
  const temp = await mkdtemp(path.join(tmpdir(), "vocab-group-test-"));
  try {
    const topic = fixture(group, "one");
    for (const kind of ["words", "examples"]) {
      const dir = path.join(temp, "en", "custom", "topics", "one", kind);
      await mkdir(dir, { recursive: true });
      for (const lang of ["en", "bg"]) {
        await writeFile(path.join(dir, `${lang}.json`), JSON.stringify(topic[kind][lang]));
      }
    }
    assert.equal(await validateLanguageGroups(temp), 1);
    await rm(path.join(temp, "en", "custom", "topics", "one", "words", "en.json"));
    await assert.rejects(validateLanguageGroups(temp));
    assert.throws(
      () => validateTopic("missing_owner", { bg: topic.words.bg, de: topic.words.bg }, { bg: topic.examples.bg, de: topic.examples.bg }, { targetLanguage: "en" }),
      /missing target language en/,
    );
    assert.equal(await validateLanguageGroups(path.join(temp, "absent")), 0);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

const contentRoot = new URL("../src/data/lang/en/phrasal_verbs/topics/", import.meta.url);
const contentFiles = {};
for (const entry of await readdir(contentRoot, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  for (const kind of ["words", "examples"]) {
    const dir = new URL(`${entry.name}/${kind}/`, contentRoot);
    for (const file of await readdir(dir)) {
      if (!file.endsWith(".json")) continue;
      contentFiles[`./lang/en/phrasal_verbs/topics/${entry.name}/${kind}/${file}`] =
        JSON.parse(await readFile(new URL(file, dir), "utf8"));
    }
  }
}
const content = readCatalog(contentFiles);
const languages = ["bg", "de", "en", "es", "pl", "ro", "uk"];

test("phrasal verb group contains six topics with thirty complete entries in all seven languages", async () => {
  assert.deepEqual(content.map((topic) => topic.id), [
    "come", "get", "go", "look", "put", "take",
  ]);
  for (const topic of content) {
    assert.deepEqual(Object.keys(topic.words).sort(), languages);
    validateTopic(topic.id, topic.words, topic.examples, { words: 30, examples: 8, targetLanguage: "en" });
    assert.equal(new Set(Object.values(topic.words.en).map((item) => item.text)).size, 30);
    for (const lang of languages) {
      for (const [id, item] of Object.entries(topic.words[lang])) {
        assert.match(item.transcription, /^\/[^/\u0400-\u04ff]+\/$/u, `${topic.id}/${lang}/${id}`);
      }
    }
  }
  for (const lang of uiConfig.languages) {
    const dictionary = JSON.parse(await readFile(new URL(`../src/data/system/${lang}.json`, import.meta.url), "utf8"));
    assert.ok(dictionary[groupLabel(group).key]);
    for (const topic of content) assert.ok(dictionary[topicLabelKey(group, topic.id)]);
  }
});

test("all six native-language pairs produce 180 English cards and 1440 aligned examples", () => {
  for (const nativeLanguage of languages.filter((lang) => lang !== "en")) {
    const deck = makeDeckForLevel(
      { ...preferences, nativeLanguage, topics: content.map((topic) => topic.id) }, content,
    );
    assert.equal(deck.length, 180);
    assert.equal(new Set(deck.map((card) => card.id)).size, 180);
    assert.ok(deck.every((card) => card.examples.length === 8));
    for (const card of deck) {
      assert.deepEqual(card.examples.map((example) => example.id), [
        "one", "two", "three", "four", "five",
        "six", "seven", "eight",
      ]);
    }
    assert.equal(deck.reduce((count, card) => count + card.examples.length, 0), 1440);
  }
});
