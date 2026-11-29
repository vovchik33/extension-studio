import { useCallback, useEffect, useRef, useState } from "react";
import { translate } from "../data/system";
import { locales } from "../config";
import type { VoicePreferences } from "../types";
import { getSpeechVoices, pickVoice, playbackOptions } from "../utils/speech";
import type { SpeechVoice } from "../utils/speech";
export function useSpeech(preferences: VoicePreferences, uiLanguage = "en") {
  const t = translate(uiLanguage);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [voiceLabel, setVoiceLabel] = useState("");
  const [voices, setVoices] = useState<SpeechVoice[]>([]);
  const token = useRef(0);
  const active = useRef(false);
  const completion = useRef<((success: boolean) => void) | undefined>(
    undefined,
  );
  const stop = useCallback(() => {
    token.current++;
    completion.current?.(false);
    completion.current = undefined;
    if (active.current) chrome.tts.stop();
    active.current = false;
    setSpeaking(false);
  }, []);
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      getSpeechVoices()
        .then((list) => {
          if (mounted) setVoices(list);
        })
        .catch((err) => {
          if (mounted) setError(err.message);
        });
    };
    const voiceEvents = (
      chrome.tts as typeof chrome.tts & {
        onVoicesChanged?: chrome.events.Event<() => void>;
      }
    )?.onVoicesChanged;
    refresh();
    voiceEvents?.addListener(refresh);
    window.addEventListener("focus", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      voiceEvents?.removeListener(refresh);
      token.current++;
      completion.current?.(false);
      completion.current = undefined;
      if (active.current) chrome.tts.stop();
      active.current = false;
    };
  }, []);
  async function speak(
    text: string,
    language: string,
    role: "native" | "target",
  ): Promise<boolean> {
    stop();
    const request = token.current;
    const finished = new Promise<boolean>((resolve) => {
      completion.current = resolve;
    });
    const finish = (success: boolean) => {
      if (token.current !== request) return;
      active.current = false;
      setSpeaking(false);
      completion.current?.(success);
      completion.current = undefined;
    };
    setError("");
    setVoiceLabel("");
    setSpeaking(true);
    try {
      const catalog = await getSpeechVoices();
      if (token.current !== request) return false;
      setVoices(catalog);
      const voice = pickVoice(
        locales[language] || language,
        preferences,
        role,
        catalog,
      );
      if (!voice) {
        const selected =
          role === "native" ? preferences.nativeVoice : preferences.targetVoice;
        throw Error(
          selected
            ? "Your selected voice is unavailable for this language. Choose another voice in settings."
            : preferences.localOnly
              ? "error.noLocalVoice"
              : "error.noVoice",
        );
      }
      setVoiceLabel(
        t(role === "target" ? "voice.targetLabel" : "voice.nativeLabel", {
          name: voice.name,
          lang: voice.lang,
        }),
      );
      active.current = true;
      chrome.tts.speak(
        text,
        {
          ...playbackOptions(voice, preferences.rate),
          onEvent: (event) => {
            if (token.current !== request) return;
            if (
              ["end", "interrupted", "cancelled", "error"].includes(event.type)
            ) {
              finish(event.type === "end");
            }
            if (event.type === "error")
              setError(
                event.errorMessage ||
                  "The selected voice could not play. Try another voice in settings.",
              );
          },
        },
        () => {
          const message = chrome.runtime.lastError?.message;
          if (message && token.current === request) {
            finish(false);
            setError(message);
          }
        },
      );
    } catch (err) {
      if (token.current === request) {
        finish(false);
        setError(err instanceof Error ? err.message : "Voice playback failed.");
      }
    }
    return finished;
  }
  return { speaking, error, voiceLabel, voices, speak, stop };
}
