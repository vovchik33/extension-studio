import type { VoicePreferences } from "../types";
export interface SpeechVoice {
  id: string;
  name: string;
  lang: string;
  local: boolean;
  extensionId?: string;
}
function normalizedLanguage(language: string): string {
  return language.toLowerCase().replaceAll("_", "-");
}
export function normalizeVoices(voices: chrome.tts.TtsVoice[]): SpeechVoice[] {
  return voices.flatMap((v) =>
    !v.voiceName || !v.lang
      ? []
      : [
          {
            id: JSON.stringify([
              v.voiceName,
              normalizedLanguage(v.lang),
              v.extensionId || "",
              Boolean(v.remote),
            ]),
            name: v.voiceName,
            lang: v.lang.replaceAll("_", "-"),
            local: !v.remote,
            extensionId: v.extensionId,
          },
        ],
  );
}
export async function getSpeechVoices(): Promise<SpeechVoice[]> {
  if (!chrome.tts?.getVoices)
    throw new Error(
      "Reload the extension to enable its text-to-speech permission.",
    );
  return normalizeVoices(await chrome.tts.getVoices());
}
export function voiceMatches(voice: SpeechVoice, selection: string): boolean {
  // Existing installations stored Web Speech voice names; accept these when unambiguous.
  return voice.id === selection || voice.name === selection;
}
export function availableVoices(
  language: string,
  localOnly: boolean,
  voices: SpeechVoice[],
): SpeechVoice[] {
  const base = normalizedLanguage(language).split("-")[0];
  return voices.filter(
    (v) =>
      normalizedLanguage(v.lang).split("-")[0] === base &&
      (!localOnly || v.local),
  );
}
export function pickVoice(
  language: string,
  preferences: VoicePreferences,
  role: "native" | "target",
  catalog: SpeechVoice[],
): SpeechVoice | undefined {
  const voices = availableVoices(language, preferences.localOnly, catalog);
  const wanted =
    role === "native" ? preferences.nativeVoice : preferences.targetVoice;
  const candidates = wanted
    ? voices.filter((v) => voiceMatches(v, wanted))
    : voices;
  const locale = normalizedLanguage(language);
  return (
    candidates.find((v) => normalizedLanguage(v.lang) === locale) ||
    candidates[0]
  );
}
export function playbackOptions(
  voice: SpeechVoice,
  rate: number,
): chrome.tts.SpeakOptions {
  return {
    voiceName: voice.name,
    lang: voice.lang,
    extensionId: voice.extensionId,
    rate,
    enqueue: false,
    requiredEventTypes: ["end"],
  };
}
