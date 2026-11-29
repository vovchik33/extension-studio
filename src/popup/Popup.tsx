import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalog, makeDeck } from "../data/catalog";
import { groupLabel, supportedTopics, topicLabelKey } from "../data/groups";
import { usePreferences } from "../hooks/usePreferences";
import { useSpeech } from "../hooks/useSpeech";
import { useAutoplay, type AutoplayText } from "../hooks/useAutoplay";
import { useExampleSequence } from "../hooks/useExampleSequence";
import { quizChoices } from "../utils/quiz";
import { useStorageSync } from "../hooks/useStorageSync";
import { languageLabels } from "../config";
import {
  nextIndex,
  nextTopicIndex,
  positionKey,
  progressKey,
} from "../utils/learning";
import type { SyncedRecord } from "../types";
import { SpeechButton } from "../components/SpeechButton";
import { ToggleIcon } from "../components/ToggleIcon";
import { useTheme } from "../hooks/useTheme";
import { useUiLanguage } from "../hooks/useUiLanguage";
import s from "./Popup.module.scss";
import { rememberViewMode } from "../utils/viewMode";
export function Popup({ sidepanel = false }: { sidepanel?: boolean }) {
  const [windowId, setWindowId] = useState<number>();
  useEffect(() => {
    chrome.windows
      .getCurrent()
      .then((window) => setWindowId(window.id))
      .catch(() => {});
  }, [sidepanel]);
  const {
    preferences: p,
    voices,
    ready,
    error,
    savePreferences,
  } = usePreferences();
  const t = useUiLanguage(p.uiLanguage, "popup");
  const selectedGroup = groupLabel(p.level);
  useTheme(p.theme);
  const deck = useMemo(
    () => makeDeck(p),
    [p.nativeLanguage, p.targetLanguage, p.level, p.topics],
  );
  const [cardId, setCardId] = useState("");
  const [status, setStatus] = useState("");
  const [loadedPair, setLoadedPair] = useState("");
  const [visit, setVisit] = useState(0);
  const speech = useSpeech(voices, p.uiLanguage);
  const [, setAutoplayBusy] = useState(false);
  const pair = positionKey(p.nativeLanguage, p.targetLanguage, p.level);
  const index = Math.max(
    0,
    deck.findIndex((c) => c.id === cardId),
  );
  const card = deck[index];
  const topicCards = card
    ? deck.filter(
        (c) =>
          c.id.split(":").slice(0, -1).join(":") ===
          card.id.split(":").slice(0, -1).join(":"),
      )
    : [];
  const topicPosition = topicCards.findIndex((c) => c.id === card?.id) + 1;
  const identity = `${pair}:${card?.id}:${p.learning}:${visit}`;
  const [answer, setAnswer] = useState<{ identity: string; text: string }>();
  const selectedAnswer =
    answer?.identity === identity ? answer.text : undefined;
  const answered = selectedAnswer !== undefined;
  const choices = useMemo(
    () => (card ? quizChoices(card, deck) : []),
    [identity],
  );
  const translation = p.learning ? answered : p.translation;
  const transcription = p.learning ? answered : p.transcription;
  const [exampleReady, setExampleReady] = useState("");
  useEffect(() => {
    if (!p.learning || !answered) return;
    const timer = setTimeout(
      () => setExampleReady(identity),
      p.exampleDelay * 1000,
    );
    return () => clearTimeout(timer);
  }, [identity, p.learning, answered, p.exampleDelay]);
  const examples = p.learning
    ? answered && exampleReady === identity
    : p.examples;
  const shownExamples = useExampleSequence(
    identity,
    examples,
    card?.examples.length ?? 0,
  );
  const autoplayItems = useMemo<AutoplayText[]>(() => {
    if (!ready || loadedPair !== pair || !card) return [];
    const items: AutoplayText[] = [
      {
        id: "word",
        text: card.target.text,
        language: p.targetLanguage,
        role: "target",
      },
    ];
    if (translation)
      items.push({
        id: "translation",
        text: card.native.text,
        language: p.nativeLanguage,
        role: "native",
      });
    for (const example of card.examples.slice(0, shownExamples)) {
      items.push({
        id: `example:${example.id}`,
        text: example.target,
        language: p.targetLanguage,
        role: "target",
      });
      if (translation)
        items.push({
          id: `translation:${example.id}`,
          text: example.native,
          language: p.nativeLanguage,
          role: "native",
        });
    }
    return items;
  }, [
    ready,
    loadedPair,
    pair,
    card,
    translation,
    shownExamples,
    p.targetLanguage,
    p.nativeLanguage,
  ]);
  const interruptAutoplay = useAutoplay(
    identity,
    p.autoplay && ready && loadedPair === pair,
    autoplayItems,
    speech.speak,
    speech.stop,
    setAutoplayBusy,
  );
  const readText = (
    text: string,
    language: string,
    role: "native" | "target",
  ) => {
    interruptAutoplay();
    return speech.speak(text, language, role);
  };
  const sequence = useRef(0);
  const loading = useRef(false);
  useEffect(() => {
    let cancelled = false;
    loading.current = true;
    const request = ++sequence.current;
    chrome.runtime
      .sendMessage({ type: "get-progress" })
      .then((result) => {
        if (cancelled || request !== sequence.current) return;
        if (!result.ok) throw Error(result.error);
        const position = result.records[pair];
        if (position?.kind === "position") setCardId(position.cardId);
        else setCardId("");
        setLoadedPair(pair);
        loading.current = false;
      })
      .catch(() => {
        if (!cancelled) setStatus("error.loadSyncedProgress");
      });
    return () => {
      cancelled = true;
    };
  }, [pair]);
  const refresh = useCallback(() => {
    chrome.storage.local
      .get(["syncError"])
      .then((data) => {
        if (data.syncError) setStatus("error.syncRetry");
      })
      .catch(() => setStatus("error.refreshProgress"));
  }, []);
  useStorageSync(["syncError"], refresh, "local");
  useEffect(() => {
    speech.stop();
  }, [identity, speech.stop]);
  async function toggle(
    key: "translation" | "transcription" | "examples" | "learning" | "autoplay",
  ) {
    try {
      await savePreferences({ [key]: !p[key] });
    } catch {
      setStatus("error.saveSetting");
    }
  }
  const navigate = useCallback(
    (direction: number, destination?: number) => {
      if (!card || !deck.length || loading.current) return;
      speech.stop();
      const next =
        deck[destination ?? nextIndex(index, direction, deck.length)];
      const updatedAt = Date.now();
      const changes: Record<string, SyncedRecord> = {
        [pair]: { kind: "position", cardId: next.id, updatedAt },
      };
      if (
        direction === 1 &&
        destination === undefined &&
        p.learning &&
        answered
      ) {
        const [topic, word] = card.id.split(":").slice(-2);
        changes[progressKey(p.targetLanguage, topic, word, p.level)] = {
          kind: "progress",
          updatedAt,
          outcome:
            selectedAnswer === card.native.text ? "practiced" : "needed-help",
        };
      }
      setCardId(next.id);
      setVisit((v) => v + 1);
      setStatus("");
      chrome.runtime
        .sendMessage({ type: "save-progress", records: changes })
        .then((result) => {
          if (!result.ok) throw Error(result.error);
        })
        .catch(() => setStatus("error.saveProgress"));
    },
    [
      card,
      deck,
      index,
      pair,
      p.learning,
      p.targetLanguage,
      p.level,
      answered,
      selectedAnswer,
      speech.stop,
    ],
  );
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLElement &&
        ["INPUT", "SELECT", "TEXTAREA"].includes(event.target.tagName)
      )
        return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigate(event.key === "ArrowLeft" ? -1 : 1);
      }
    }
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [navigate]);
  const openSidepanel = () => {
    if (windowId === undefined) return;
    chrome.sidePanel
      .open({ windowId })
      .then(async () => {
        await rememberViewMode("sidepanel");
        speech.stop();
        window.close();
      })
      .catch(() => setStatus("error.openSidepanel"));
  };
  const openPopup = () => {
    interruptAutoplay();
    speech.stop();
    rememberViewMode("popup")
      .then(() => chrome.action.openPopup({ windowId }))
      .catch(() => setStatus("error.openPopup"));
  };
  const openOptions = () => {
    chrome.runtime
      .openOptionsPage()
      .catch(() => setStatus("error.openSettings"));
  };
  return (
    <main className={s.popup}>
      <header className={s.header}>
        <strong>{t("app.name")}</strong>
        <div className={s.toggles}>
          <button
            onClick={() => toggle("translation")}
            aria-label={t("toggle.translation")}
            aria-pressed={p.translation}
            disabled={p.learning}
            title={
              p.learning
                ? t("tooltip.learningTranslation")
                : t("tooltip.translation")
            }
          >
            <ToggleIcon kind="translation" />
          </button>
          <button
            onClick={() => toggle("transcription")}
            aria-label={t("toggle.transcription")}
            aria-pressed={p.transcription}
            disabled={p.learning}
            title={
              p.learning
                ? t("tooltip.learningTranscription")
                : t("tooltip.transcription")
            }
          >
            <ToggleIcon kind="transcription" />
          </button>
          <button
            onClick={() => toggle("examples")}
            aria-label={t("toggle.examples")}
            aria-pressed={p.examples}
            disabled={p.learning}
            title={
              p.learning ? t("tooltip.learningExamples") : t("tooltip.examples")
            }
          >
            <ToggleIcon kind="examples" />
          </button>
          <button
            onClick={() => toggle("learning")}
            aria-label={t("toggle.learning")}
            title={t("toggle.learning")}
            aria-pressed={p.learning}
          >
            <ToggleIcon kind="learning" />
          </button>
          <button
            onClick={openOptions}
            aria-label={t("action.settings")}
            title={t("tooltip.settings")}
          >
            <ToggleIcon kind="settings" />
          </button>
          <button
            onClick={sidepanel ? openPopup : openSidepanel}
            disabled={windowId === undefined}
            aria-label={t(sidepanel ? "action.popup" : "action.sidepanel")}
            title={t(sidepanel ? "action.popup" : "action.sidepanel")}
          >
            <ToggleIcon kind={sidepanel ? "popup" : "sidepanel"} />
          </button>
        </div>
      </header>
      <div className={s.meta}>
        <span>
          {languageLabels[p.targetLanguage] || p.targetLanguage} {t(selectedGroup.key, {}, selectedGroup.fallback)} ←{" "}
          {languageLabels[p.nativeLanguage] || p.nativeLanguage}
        </span>
        {card ? (
          <button
            className={s.topicButton}
            onClick={() => navigate(1, nextTopicIndex(deck, index))}
            disabled={
              loadedPair !== pair ||
              new Set(deck.map((c) => c.id.split(":").slice(-2)[0])).size < 2
            }
            title={t("nav.nextTopic", {
              topic: t(
                topicLabelKey(p.level, deck[nextTopicIndex(deck, index)].id.split(":").slice(-2)[0]),
                {},
                deck[nextTopicIndex(deck, index)].topic,
              ),
            })}
          >
            {t(topicLabelKey(p.level, card.id.split(":").slice(-2)[0]), {}, card.topic)}
          </button>
        ) : (
          <span>
            {t("popup.topicCount", {
              count: supportedTopics(p, catalog).filter((topic) => topic.level === p.level).length,
            })}
          </span>
        )}
      </div>
      {!ready || loadedPair !== pair ? (
        <div className={s.empty}>
          <p>{(error ? t(error) : "") || t("popup.loading")}</p>
        </div>
      ) : !card ? (
        <div className={s.empty}>
          <strong>{t("popup.empty")}</strong>
          <p>{t("popup.chooseHint")}</p>
          <button onClick={openOptions}>{t("action.choose")}</button>
        </div>
      ) : (
        <article className={s.card} key={card.id}>
          <div className={s.word}>
            {card.target.cue && (
              <span className={s.cue} aria-hidden="true">
                {card.target.cue}
              </span>
            )}
            <h1 lang={p.targetLanguage}>{card.target.text}</h1>
            <SpeechButton
              label={t("speech.targetWord")}
              onClick={() =>
                readText(card.target.text, p.targetLanguage, "target")
              }
            />
          </div>
          {p.learning && (
            <section className={s.quiz} aria-label={t("quiz.choose")}>
              <p className={s.quizPrompt}>{t("quiz.choose")}</p>
              <div
                className={s.choices}
                role="radiogroup"
                aria-label={t("quiz.choose")}
              >
                {choices.map((text) => (
                  <label
                    key={text}
                    lang={p.nativeLanguage}
                    className={
                      answered && text === card.native.text
                        ? s.correct
                        : answered && text === selectedAnswer
                          ? s.incorrect
                          : undefined
                    }
                  >
                    <input
                      type="radio"
                      name="quiz-answer"
                      value={text}
                      checked={selectedAnswer === text}
                      disabled={answered}
                      onChange={() => setAnswer({ identity, text })}
                    />
                    <span>
                      {answered && text === card.native.text
                        ? "✓ "
                        : answered && text === selectedAnswer
                          ? "✕ "
                          : ""}
                      {text}
                    </span>
                  </label>
                ))}
              </div>

            </section>
          )}
          {(translation || (transcription && card.target.transcription)) && (
            <section className={s.wordDetails}>
              {transcription && card.target.transcription && (
                <p className={s.transcription}>{card.target.transcription}</p>
              )}
              {translation && (
                <div className={s.translation}>
                  <span lang={p.nativeLanguage}>{card.native.text}</span>
                  <SpeechButton
                    label={t("speech.nativeWord")}
                    onClick={() =>
                      readText(card.native.text, p.nativeLanguage, "native")
                    }
                  />
                </div>
              )}
            </section>
          )}
          {examples && (
            <section className={s.examples}>
              {card.examples.slice(0, shownExamples).map((e) => (
                <div className={s.example} key={e.id}>
                  <div>
                    <span lang={p.targetLanguage}>{e.target}</span>
                    <SpeechButton
                      label={t("speech.targetExample")}
                      onClick={() =>
                        readText(e.target, p.targetLanguage, "target")
                      }
                    />
                  </div>
                  {translation && (
                    <p>
                      <span lang={p.nativeLanguage}>{e.native}</span>
                      <SpeechButton
                        label={t("speech.nativeExample")}
                        onClick={() =>
                          readText(e.native, p.nativeLanguage, "native")
                        }
                      />
                    </p>
                  )}
                </div>
              ))}
            </section>
          )}
        </article>
      )}
      <label className={s.autoplay}>
        <input
          type="checkbox"
          checked={p.autoplay}
          onChange={() => toggle("autoplay")}
        />
        {t("action.autoplay")}
      </label>
      <nav className={s.footer} aria-label={t("nav.label")}>
        <button
          onClick={() => navigate(-1)}
          disabled={!card || loadedPair !== pair}
          aria-label={t("nav.previousLabel")}
        >
          {t("nav.previous")}
        </button>
        <span>{`${topicPosition} / ${topicCards.length}`}</span>
        <button
          onClick={() => navigate(1)}
          disabled={!card || loadedPair !== pair}
          aria-label={t("nav.nextLabel")}
        >
          {t("nav.next")}
        </button>
      </nav>
      {(status || speech.error) && (
        <p className={s.status} role="status" title={t(status || speech.error)}>
          {t(status || speech.error)}
        </p>
      )}
    </main>
  );
}
