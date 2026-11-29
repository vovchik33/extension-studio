import test from "node:test";
import assert from "node:assert/strict";
import {
  availableVoices,
  pickVoice,
  normalizeVoices,
  playbackOptions,
  getSpeechVoices,
} from "../src/utils/speech.ts";
const catalog = normalizeVoices([
  { voiceName: "Lesya", lang: "uk-UA", remote: false },
  { voiceName: "Daniel", lang: "en-GB", remote: false },
  { voiceName: "Samantha", lang: "en-US", remote: false },
  { voiceName: "Cloud", lang: "en-US", remote: true, extensionId: "provider" },
]);
const [uk, british, american, online] = catalog;
const preferences = {
  nativeVoice: uk.id,
  targetVoice: british.id,
  localOnly: true,
  rate: 1,
};
test("target and native voices are selected independently from the playback engine's list", () => {
  assert.equal(pickVoice("en-US", preferences, "target", catalog), british);
  assert.equal(pickVoice("uk-UA", preferences, "native", catalog), uk);
  assert.deepEqual(availableVoices("en", true, catalog), [british, american]);
});
test("automatic selection prefers the requested locale and supports old saved names", () => {
  assert.equal(
    pickVoice("en-US", { ...preferences, targetVoice: "" }, "target", catalog),
    american,
  );
  assert.equal(
    pickVoice(
      "uk-UA",
      { ...preferences, targetVoice: "Lesya" },
      "target",
      catalog,
    ),
    uk,
  );
});
test("missing, wrong-language, and disabled online choices never silently substitute", () => {
  for (const targetVoice of ["missing", uk.id, online.id])
    assert.equal(
      pickVoice("en-US", { ...preferences, targetVoice }, "target", catalog),
      undefined,
    );
  assert.equal(
    pickVoice(
      "en-US",
      { ...preferences, targetVoice: online.id, localOnly: false },
      "target",
      catalog,
    ),
    online,
  );
});
test("playback explicitly requests the chosen name, language, provider, and rate", () => {
  assert.deepEqual(playbackOptions(uk, 0.9), {
    voiceName: "Lesya",
    lang: "uk-UA",
    extensionId: undefined,
    rate: 0.9,
    enqueue: false,
    requiredEventTypes: ["end"],
  });
  assert.equal(playbackOptions(online, 1).extensionId, "provider");
});
test("voice identity distinguishes the same name in different regions and engines", () => {
  const list = normalizeVoices([
    { voiceName: "Shared", lang: "en-US" },
    { voiceName: "Shared", lang: "en-GB" },
    {
      voiceName: "Shared",
      lang: "en-US",
      extensionId: "provider",
      remote: true,
    },
  ]);
  assert.equal(new Set(list.map((v) => v.id)).size, 3);
  assert.equal(
    pickVoice(
      "en-US",
      { ...preferences, targetVoice: list[1].id },
      "target",
      list,
    ),
    list[1],
  );
});
test("voice inventory is loaded from chrome.tts rather than Web Speech", async () => {
  globalThis.chrome = {
    tts: { getVoices: async () => [{ voiceName: "Lesya", lang: "uk-UA" }] },
  };
  assert.equal((await getSpeechVoices())[0].name, "Lesya");
  delete globalThis.chrome;
});
