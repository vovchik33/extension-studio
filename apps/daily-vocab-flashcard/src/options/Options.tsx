import { ThemeSelect, LanguageSelect, RelatedProjects } from "@extensions/ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { catalog, languages, makeDeck } from "../data/catalog";
import {
  availableGroups,
  groupLabel,
  normalizeLearningSelection,
  supportedTopics,
  topicLabelKey,
} from "../data/groups";
import { languageLabels, languageOptions, uiLanguageOptions, themes } from "../config";
import { usePreferences } from "../hooks/usePreferences";
import { useSpeech } from "../hooks/useSpeech";
import { availableVoices, voiceMatches } from "../utils/speech";
import { useStorageSync } from "../hooks/useStorageSync";
import type {
  LearningGroupId,
  Theme,
  Preferences,
  SyncedRecord,
  VoicePreferences,
} from "../types";
import { useTheme } from "../hooks/useTheme";
import { useUiLanguage } from "../hooks/useUiLanguage";
import s from "./Options.module.scss";
const learningLanguages = [...languages].sort((a, b) =>
  (languageLabels[a] || a).localeCompare(languageLabels[b] || b, "en"),
);

export function Options() {
  const { preferences, voices, ready, error, savePreferences, saveVoices } =
    usePreferences();
  const [draft, setDraft] = useState<Preferences>(preferences);
  const [voiceDraft, setVoiceDraft] = useState<VoicePreferences>(voices);
  const [status, setStatus] = useState("");
  const [records, setRecords] = useState<Record<string, SyncedRecord>>({});
  const [syncError, setSyncError] = useState("");
  const t = useUiLanguage(draft.uiLanguage, "options");
  useTheme(draft.theme);
  const speech = useSpeech(voiceDraft, draft.uiLanguage);
  const previousPreferences = useRef(preferences);
  const previousVoices = useRef(voices);
  useEffect(() => {
    const changed = Object.fromEntries(
      Object.entries(preferences).filter(
        ([key, value]) =>
          JSON.stringify(value) !==
          JSON.stringify(previousPreferences.current[key as keyof Preferences]),
      ),
    );
    previousPreferences.current = preferences;
    setDraft((d) => ({ ...d, ...changed }));
  }, [preferences]);
  useEffect(() => {
    const changed = Object.fromEntries(
      Object.entries(voices).filter(
        ([key, value]) =>
          value !== previousVoices.current[key as keyof VoicePreferences],
      ),
    );
    previousVoices.current = voices;
    setVoiceDraft((d) => ({ ...d, ...changed }));
  }, [voices]);
  const refresh = useCallback(() => {
    chrome.storage.local
      .get(["records", "syncError"])
      .then((data) => {
        setRecords(data.records || {});
        setSyncError(data.syncError || "");
      })
      .catch(() => setStatus("error.loadProgress"));
  }, []);
  useEffect(() => {
    chrome.runtime
      .sendMessage({ type: "get-progress" })
      .then(refresh)
      .catch(refresh);
  }, [refresh]);
  useStorageSync(["records", "syncError"], refresh, "local");
  const groups = availableGroups(draft, catalog).sort((a, b) => {
    if (a.startsWith("lang:") && b.startsWith("lang:")) {
      const first = groupLabel(a);
      const second = groupLabel(b);
      return t(first.key, {}, first.fallback).localeCompare(
        t(second.key, {}, second.fallback),
        draft.uiLanguage,
      );
    }
    return a.localeCompare(b);
  });
  const deck = makeDeck(draft);
  const activeKeys = new Set(
    deck.map((c) => `progress:${draft.targetLanguage}:${c.id}`),
  );
  const progress = Object.entries(records).filter(
    ([key, r]) => activeKeys.has(key) && r.kind === "progress",
  );
  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setDraft((d) => normalizeLearningSelection({ ...d, [key]: value }, catalog));
    setStatus("");
    savePreferences({ [key]: value }).catch(() =>
      setStatus("error.saveSetting"),
    );
  }
  function updateVoices(changes: Partial<VoicePreferences>) {
    setVoiceDraft((v) => ({ ...v, ...changes }));
    saveVoices(changes).catch(() => setStatus("error.saveSetting"));
  }
  function changeLevel(level: LearningGroupId) {
    const topics = supportedTopics(draft, catalog)
      .filter((topic) => topic.level === level)
      .map((topic) => topic.id);
    setDraft((d) => ({ ...d, level, topics }));
    setStatus("");
    speech.stop();
    savePreferences({ level, topics }).catch(() => setStatus("error.saveSetting"));
  }
  function voiceSelect(role: "native" | "target") {
    const language =
      role === "native" ? draft.nativeLanguage : draft.targetLanguage;
    const items = availableVoices(
      language,
      voiceDraft.localOnly,
      speech.voices,
    );
    const field = role === "native" ? "nativeVoice" : "targetVoice";
    return (
      <label>
        {role === "native" ? t("voice.native") : t("voice.target")}
        <select
          value={
            items.find((v) => voiceMatches(v, voiceDraft[field]))?.id ||
            voiceDraft[field]
          }
          onChange={(e) => {
            speech.stop();
            updateVoices({ [field]: e.target.value });
          }}
        >
          <option value="">
            {items.length ? t("voice.automatic") : t("voice.none")}
          </option>
          {voiceDraft[field] &&
            !items.some((v) => voiceMatches(v, voiceDraft[field])) && (
              <option
                value={
                  items.find((v) => voiceMatches(v, voiceDraft[field]))?.id ||
                  voiceDraft[field]
                }
              >
                {t("voice.unavailable")}
              </option>
            )}
          {items.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · {v.lang}
              {v.local ? t("voice.local") : t("voice.online")}
            </option>
          ))}
        </select>
        {!items.length && <small>{t("voice.installHint")}</small>}
      </label>
    );
  }
  return (
    <main className={s.page}>
      <header>
        <h1>{t("options.heading")}</h1>
        <p>{t("options.subtitle")}</p>
      </header>
      {status && <p role="alert">{t(status)}</p>}
      {!ready ? (
        <p role="status">{(error ? t(error) : "") || t("options.loading")}</p>
      ) : (
        <div>
          <section>
            <h2>{t("options.languages")}</h2>
            <label>
              {t("options.uiLanguage")}
              <LanguageSelect availableLanguages={uiLanguageOptions} aria-label={t("options.uiLanguage")} value={draft.uiLanguage} onValueChange={language=>update("uiLanguage",language)} />
            </label>
            <div className={s.grid}>
              {(["targetLanguage", "nativeLanguage"] as const).map((key) => (
                <label key={key}>
                  {key === "nativeLanguage"
                    ? t("options.native")
                    : t("options.target")}
                  <select
                    value={draft[key]}
                    onChange={(e) => {
                      update(key, e.target.value);
                      const field =
                        key === "nativeLanguage"
                          ? "nativeVoice"
                          : "targetVoice";
                      updateVoices({ [field]: "" });
                      speech.stop();
                    }}
                  >
                    {learningLanguages.map((lang) => (
                      <option
                        key={lang}
                        value={lang}
                        disabled={
                          lang ===
                          draft[
                            key === "nativeLanguage"
                              ? "targetLanguage"
                              : "nativeLanguage"
                          ]
                        }
                      >
                        {languageLabels[lang] || lang}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <label style={{ display: "block", marginTop: 20 }}>
              {t("options.level")}
              <select
                value={groups.includes(draft.level) ? draft.level : ""}
                onChange={(e) => changeLevel(e.target.value as LearningGroupId)}
              >
                {!groups.length && <option value="">{t("options.emptyGroups")}</option>}
                {groups.map((level) => {
                  const label = groupLabel(level);
                  return (
                    <option key={level} value={level}>
                      {t(label.key, {}, label.fallback)}
                    </option>
                  );
                })}
              </select>
            </label>
            <h2 style={{ marginTop: 20 }}>{t("options.topics")}</h2>
            {!groups.length && <p>{t("popup.chooseHint")}</p>}
            <div className={s.topics}>
              {catalog
                .filter(
                  (topic) =>
                    topic.level === draft.level &&
                    (!topic.targetLanguage || topic.targetLanguage === draft.targetLanguage),
                )
                .map((topic) => {
                  const supported = Boolean(
                    topic.words[draft.nativeLanguage] &&
                    topic.words[draft.targetLanguage],
                  );
                  return (
                    <label key={topic.id}>
                      <input
                        type="checkbox"
                        checked={draft.topics.includes(topic.id)}
                        disabled={!supported}
                        onChange={(e) => {
                          const topics = e.target.checked
                            ? [...draft.topics, topic.id]
                            : draft.topics.filter((t) => t !== topic.id);
                          setDraft((d) => ({ ...d, topics }));
                          savePreferences({ level: draft.level, topics }).catch(
                            () => setStatus("error.saveSetting"),
                          );
                        }}
                      />{" "}
                      {t(topicLabelKey(draft.level, topic.id), {}, topic.label)}
                      {!supported ? t("options.unavailable") : ""}
                    </label>
                  );
                })}
            </div>
            <p className={s.notice}>
              {t("options.wordCount", { count: deck.length })}
            </p>
          </section>
          <section>
            <h2>{t("theme.heading")}</h2>
            <label>
              {t("theme.select")}
              <ThemeSelect availableThemes={["system",...themes]} includeSystem={false} value={draft.theme === "system" ? "light" : draft.theme} onValueChange={theme=>update("theme",theme)} labelForTheme={theme=>t(`theme.${theme}`)} />
            </label>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={draft.theme === "system"}
                onChange={(e) => {
                  const theme = e.target.checked ? "system" : "light";
                  update("theme", theme);
                }}
              />
              {t("theme.system")}
            </label>
            <small>{t("theme.hint")}</small>
          </section>
          <section>
            <h2>{t("options.display")}</h2>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={draft.translation}
                onChange={(e) => update("translation", e.target.checked)}
              />{" "}
              {t("options.translation")}
            </label>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={draft.transcription}
                onChange={(e) => update("transcription", e.target.checked)}
              />{" "}
              {t("options.transcription")}
            </label>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={draft.examples}
                onChange={(e) => update("examples", e.target.checked)}
              />
              {t("options.examples")}
            </label>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={draft.learning}
                onChange={(e) => update("learning", e.target.checked)}
              />{" "}
              {t("options.learning")}
            </label>
            <small>{t("options.displayHint")}</small>
          </section>
          <section>
            <h2>{t("options.timing")}</h2>
            <p>{t("options.timingIntro")}</p>
            <div className={s.grid}>
              <label>
                {t("options.exampleDelay")}
                <input
                  type="number"
                  min="0"
                  max="15"
                  step="1"
                  required
                  value={
                    Number.isFinite(draft.exampleDelay)
                      ? draft.exampleDelay
                      : ""
                  }
                  onChange={(e) => {
                    const value = e.target.valueAsNumber;
                    setDraft((d) => ({ ...d, exampleDelay: value }));
                    if (e.target.validity.valid) update("exampleDelay", value);
                  }}
                />
              </label>
            </div>
            <small>{t("options.timingHint")}</small>
          </section>
          <section>
            <h2>{t("options.listen")}</h2>
            <div className={s.grid}>
              {voiceSelect("native")}
              {voiceSelect("target")}
            </div>
            <label className={s.row}>
              <input
                type="checkbox"
                checked={voiceDraft.localOnly}
                onChange={(e) => {
                  speech.stop();
                  updateVoices({ localOnly: e.target.checked });
                }}
              />{" "}
              {t("voice.localOnly")}
            </label>
            <label>
              {t("voice.speed")}
              <select
                value={voiceDraft.rate}
                onChange={(e) => updateVoices({ rate: Number(e.target.value) })}
              >
                <option value="0.7">{t("voice.slow")}</option>
                <option value="0.9">{t("voice.comfortable")}</option>
                <option value="1">{t("voice.normal")}</option>
                <option value="1.2">{t("voice.fast")}</option>
              </select>
            </label>
            <div className={s.actions}>
              <button
                type="button"
                onClick={() =>
                  speech.speak(
                    deck[0]?.native.text || "Hello",
                    draft.nativeLanguage,
                    "native",
                  )
                }
                disabled={!deck.length}
              >
                {t("voice.tryNative")}
              </button>
              <button
                type="button"
                onClick={() =>
                  speech.speak(
                    deck[0]?.target.text || "Hello",
                    draft.targetLanguage,
                    "target",
                  )
                }
                disabled={!deck.length}
              >
                {t("voice.tryTarget")}
              </button>
              {speech.speaking && (
                <button type="button" onClick={speech.stop}>
                  {t("voice.stop")}
                </button>
              )}
            </div>
            <p role="status">
              {speech.error ? t(speech.error) : speech.voiceLabel}
            </p>
            <small>{t("voice.hint")}</small>
          </section>
          <section>
            <h2>{t("progress.heading")}</h2>
            <div className={s.summary}>
              {t("progress.summary", {
                practiced: progress.length,
                total: deck.length,
                help: progress.filter(
                  ([, r]) =>
                    r.kind === "progress" && r.outcome === "needed-help",
                ).length,
              })}
            </div>
            <p className={s.notice}>{t("progress.syncHint")}</p>
            {syncError && <p role="status">{t("progress.syncError")}</p>}
          </section>
        </div>
      )}
      <RelatedProjects
        title={t("otherProjects.title")}
        openLabel={t("otherProjects.open")}
        projects={[
          {
            name: "Tabs Groups Pro",
            description: t("otherProjects.groups"),
            href: "https://chromewebstore.google.com/detail/jbjbonjgghopgdjghmcjbbkgokbbifji",
          },
          {
            name: "Tabs Layout Pro",
            description: t("otherProjects.layout"),
            href: "https://chromewebstore.google.com/detail/noomhnojkgbgfiggebfgnljbocjgmipb",
          },
        ]}
      />
    </main>
  );
}
