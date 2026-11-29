import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
export function validateTopic(topic, words, examples, expected = {}) {
  const languages = Object.keys(words);
  if (languages.length < 2)
    throw Error(`${topic}: at least two languages required`);
  if (expected.targetLanguage && !words[expected.targetLanguage])
    throw Error(`${topic}: missing target language ${expected.targetLanguage}`);
  const ids = Object.keys(words[languages[0]]).sort();
  if (ids.some((id) => id.includes(":")))
    throw Error(`${topic}: word IDs must not contain colons`);
  if (!ids.length) throw Error(`${topic}: no words`);
  if (expected.words !== undefined && ids.length !== expected.words)
    throw Error(
      `${topic}: expected ${expected.words} words, found ${ids.length}`,
    );
  for (const lang of languages) {
    if (JSON.stringify(Object.keys(words[lang]).sort()) !== JSON.stringify(ids))
      throw Error(`${topic}/${lang}: word IDs do not match`);
    if (
      !examples[lang] ||
      JSON.stringify(Object.keys(examples[lang]).sort()) !== JSON.stringify(ids)
    )
      throw Error(`${topic}/${lang}: example word IDs do not match`);
    for (const id of ids) {
      const word = words[lang][id];
      if (!word || typeof word.text !== "string" || !word.text.trim())
        throw Error(`${topic}/${lang}/${id}: missing word text`);
      if (
        word.transcription !== undefined &&
        (typeof word.transcription !== "string" || !word.transcription.trim())
      )
        throw Error(`${topic}/${lang}/${id}: invalid transcription`);
      if (word.cue !== undefined && typeof word.cue !== "string")
        throw Error(`${topic}/${lang}/${id}: invalid visual cue`);
      const expectedIds = Object.keys(examples[languages[0]][id]).sort();
      const actual = Object.keys(examples[lang][id]).sort();
      if (
        expected.examples !== undefined &&
        actual.length !== expected.examples
      )
        throw Error(
          `${topic}/${lang}/${id}: expected ${expected.examples} examples, found ${actual.length}`,
        );
      if (new Set(Object.values(examples[lang][id])).size !== actual.length)
        throw Error(`${topic}/${lang}/${id}: duplicate examples`);
      if (!actual.length || JSON.stringify(expectedIds) !== JSON.stringify(actual))
        throw Error(`${topic}/${lang}/${id}: example IDs do not match`);
      for (const text of Object.values(examples[lang][id]))
        if (typeof text !== "string" || !text.trim())
          throw Error(`${topic}/${lang}/${id}: empty example`);
    }
  }
  if (
    JSON.stringify(Object.keys(examples).sort()) !==
    JSON.stringify(languages.sort())
  )
    throw Error(`${topic}: language files do not match`);
}
export async function validateDirectory(
  root,
  allowEmpty = false,
  expected = {},
) {
  if (root instanceof URL) root = fileURLToPath(root);
  let total = 0;
  for (const topic of await readdir(root, { withFileTypes: true })) {
    if (!topic.isDirectory()) continue;
    if (topic.name.includes(":")) throw Error(`${topic.name}: topic IDs must not contain colons`);
    const content = { words: {}, examples: {} };
    for (const kind of ["words", "examples"])
      for (const file of await readdir(path.join(root, topic.name, kind))) {
        if (!file.endsWith(".json")) continue;
        content[kind][file.slice(0, -5)] = JSON.parse(
          await readFile(path.join(root, topic.name, kind, file), "utf8"),
        );
      }
    validateTopic(topic.name, content.words, content.examples, expected);
    total++;
  }
  if (!total && !allowEmpty) throw Error("No topics found");
  return total;
}
export async function validateLevels(root) {
  if (root instanceof URL) root = fileURLToPath(root);
  let total = 0;
  const expected = ["A1", "A2", "B1", "B2", "C1", "C2"];
  for (const level of await readdir(root, { withFileTypes: true })) {
    if (level.isDirectory() && !expected.includes(level.name))
      throw Error(`Unknown level: ${level.name}`);
  }
  for (const level of expected)
    total += await validateDirectory(
      path.join(root, level, "topics"),
      true,
      level === "A1" || level === "A2" ? { words: 30, examples: 2 } : {},
    );
  if (!total) throw Error("No vocabulary found across levels");
  return total;
}
export async function validateLanguageGroups(root) {
  if (root instanceof URL) root = fileURLToPath(root);
  let languages;
  try {
    languages = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return 0;
    throw error;
  }
  let total = 0;
  for (const language of languages) {
    if (!language.isDirectory()) continue;
    if (language.name.includes(":")) throw Error("Language IDs must not contain colons");
    const directory = path.join(root, language.name);
    for (const group of await readdir(directory, { withFileTypes: true })) {
      if (!group.isDirectory()) continue;
      if (group.name.includes(":")) throw Error("Group IDs must not contain colons");
      total += await validateDirectory(
        path.join(directory, group.name, "topics"),
        true,
        { targetLanguage: language.name },
      );
    }
  }
  return total;
}
export async function validateSystem(root) {
  if (root instanceof URL) root = fileURLToPath(root);
  const dictionaries = {};
  for (const file of await readdir(root)) {
    if (file.endsWith(".json"))
      dictionaries[file.slice(0, -5)] = JSON.parse(
        await readFile(path.join(root, file), "utf8"),
      );
  }
  if (!dictionaries.en) throw Error("English UI dictionary is required");
  const keys = Object.keys(dictionaries.en).sort();
  const placeholders = (text) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const [language, messages] of Object.entries(dictionaries)) {
    if (JSON.stringify(Object.keys(messages).sort()) !== JSON.stringify(keys))
      throw Error(`${language}: UI translation keys do not match`);
    for (const key of keys) {
      if (typeof messages[key] !== "string" || !messages[key].trim())
        throw Error(`${language}/${key}: empty UI translation`);
      if (
        JSON.stringify(placeholders(messages[key])) !==
        JSON.stringify(placeholders(dictionaries.en[key]))
      )
        throw Error(`${language}/${key}: UI placeholders do not match`);
    }
  }
  return Object.keys(dictionaries).length;
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
) {
  const count = await validateLevels(
    fileURLToPath(new URL("../src/data/levels/", import.meta.url)),
  );
  const groupCount = await validateLanguageGroups(
    new URL("../src/data/lang/", import.meta.url),
  );
  const languages = await validateSystem(
    new URL("../src/data/system/", import.meta.url),
  );
  console.log(
    `Validated ${count + groupCount} topics and ${languages} UI dictionaries: matching IDs, keys and placeholders.`,
  );
}
