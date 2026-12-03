import {themes as availableThemes, languageOptions as availableLanguages} from "../config";
import { ThemeSelect, LanguageSelect, RelatedProjects } from "@extensions/ui";
import {
  type ChangeEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createDefaultLayoutSettings } from "../data/defaultLayouts";
import { useStorageSync } from "../hooks/useStorageSync";
import { useUi } from "../hooks/useUi";

import type { LayoutMargins, LayoutSettings } from "../types";
import {
  GRID_LIMITS,
  layoutHasOverlaps,
  normalizeLayoutSettings,
  parseLayoutCollection,
} from "../utils/gridLayout";
import { getStorageData } from "../utils/storage";
import {
  LAYOUT_SETTINGS_KEY,
  fieldValue,
  overlaySettings,
  type SettingsField,
} from "../utils/settings";
import { request } from "../utils/messages";
import { AppError } from "../utils/errors";
import styles from "./Options.module.scss";
const STORAGE_KEYS = [LAYOUT_SETTINGS_KEY];
export function Options() {
  const {
    preferences,
    ready,
    savePreferences,
    t,
    status,
    setStatus,
    fail,
    failAfterSave,
  } = useUi("options");
  const [settings, setSettings] = useState(createDefaultLayoutSettings);
  const base = useRef(createDefaultLayoutSettings());
  const dirty = useRef(new Set<SettingsField>());
  const restoring = useRef(false);
  const loadSequence = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadSettings = useCallback(async () => {
    if (restoring.current) return false;
    const sequence = ++loadSequence.current;
    try {
      const current = normalizeLayoutSettings(
        await getStorageData<unknown>(
          LAYOUT_SETTINGS_KEY,
          createDefaultLayoutSettings(),
        ),
      );
      if (restoring.current || sequence !== loadSequence.current) return false;
      const changed = [...dirty.current].some(
        (field) =>
          JSON.stringify(fieldValue(current, field)) !==
          JSON.stringify(fieldValue(base.current, field)),
      );
      if (changed) setConflict(true);
      setSettings((draft) =>
        overlaySettings(current, draft, [...dirty.current]),
      );
      // Refresh untouched comparison values while retaining the baseline of dirty fields.
      base.current = overlaySettings(current, base.current, [...dirty.current]);
      setLoaded(true);
      return true;
    } catch (error) {
      fail(error);
      return false;
    }
  }, [fail]);
  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);
  useStorageSync(STORAGE_KEYS, loadSettings);
  function mark(...fields: SettingsField[]) {
    fields.forEach((field) => dirty.current.add(field));
    setStatus("status.unsaved");
  }
  const updateApplyGap = (applyGap: boolean) => {
    mark("applyGap");
    setSettings((current) => ({ ...current, applyGap }));
  };
  const updateGap = (gap: number) => {
    mark("gap");
    setSettings((current) => ({ ...current, gap }));
  };
  const updateApplyMargins = (applyMargins: boolean) => {
    mark("applyMargins");
    setSettings((current) => ({ ...current, applyMargins }));
  };
  const updateMargin = (edge: keyof LayoutMargins, value: number) => {
    mark(`margins.${edge}`);
    setSettings((current) => ({
      ...current,
      margins: { ...current.margins, [edge]: value },
    }));
  };
  async function applySettings(event: FormEvent) {
    event.preventDefault();
    if (busy || !loaded) return;
    restoring.current = true;
    ++loadSequence.current;
    setBusy(true);
    try {
      const result = await request({
        action: "apply-settings",
        base: base.current,
        draft: settings,
        fields: [...dirty.current],
      });
      dirty.current.clear();
      base.current = result.settings;
      setSettings(result.settings);
      setConflict(false);
      if (result.error) failAfterSave(result.error);
      else
        setStatus(
          result.arrangement
            ? "status.settingsApplied"
            : "status.savedNoLayouts",
        );
    } catch (error) {
      if (error instanceof AppError && error.code === "conflict") {
        try {
          const current = normalizeLayoutSettings(
            await getStorageData<unknown>(
              LAYOUT_SETTINGS_KEY,
              createDefaultLayoutSettings(),
            ),
          );
          setSettings((draft) =>
            overlaySettings(current, draft, [...dirty.current]),
          );
          base.current = current;
          setConflict(false);
          setStatus("status.conflictReview");
        } catch (refreshError) {
          setConflict(true);
          fail(refreshError);
        }
      } else fail(error);
    } finally {
      restoring.current = false;
      setBusy(false);
      void loadSettings();
    }
  }
  function resetSpacing() {
    if (busy || !loaded) return;
    const defaults = createDefaultLayoutSettings();
    mark(
      "applyGap",
      "gap",
      "applyMargins",
      "margins.top",
      "margins.right",
      "margins.bottom",
      "margins.left",
    );
    setSettings((current) => ({
      ...current,
      gap: defaults.gap,
      margins: defaults.margins,
      applyGap: false,
      applyMargins: false,
    }));
    setStatus("status.spacingReset");
  }
  async function restoreDefaultLayouts() {
    if (busy || !loaded) return;
    restoring.current = true;
    ++loadSequence.current;
    setBusy(true);
    try {
      const saved = await request({ action: "restore-layouts" });
      dirty.current.delete("layouts");
      dirty.current.delete("selectedLayoutId");
      const remaining = [...dirty.current];
      const hasConflict = remaining.some(
        (field) =>
          JSON.stringify(fieldValue(saved, field)) !==
          JSON.stringify(fieldValue(base.current, field)),
      );
      setSettings(overlaySettings(saved, settings, remaining));
      base.current = overlaySettings(saved, base.current, remaining);
      setConflict(hasConflict);
      setStatus(
        remaining.length ? "status.restoredWithDraft" : "status.restored",
      );
    } catch (error) {
      fail(error);
    } finally {
      restoring.current = false;
      setBusy(false);
      void loadSettings();
    }
  }
  const exportLayouts = () => {
    const url = URL.createObjectURL(
      new Blob([`${JSON.stringify(settings.layouts, null, 2)}\n`], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "tabs-layout-pro-layouts.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setStatus("status.exported", { count: settings.layouts.length });
  };
  async function importLayouts(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      let value: unknown;
      try {
        value = JSON.parse(await file.text());
      } catch (error) {
        if (error instanceof SyntaxError) throw new AppError("invalidJson");
        throw error;
      }
      const layouts = parseLayoutCollection(value);
      const overlaps = layouts.filter(layoutHasOverlaps).length;
      mark("layouts", "selectedLayoutId");
      setSettings((current) => ({
        ...current,
        layouts,
        selectedLayoutId: layouts.some(
          (layout) => layout.id === current.selectedLayoutId,
        )
          ? current.selectedLayoutId
          : (layouts[0]?.id ?? ""),
      }));
      setStatus("status.imported", { count: layouts.length, overlaps });
    } catch (error) {
      fail(error);
    }
  }
  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1>{t("options.heading")}</h1>
          <p>{t("options.subtitle")}</p>
        </div>
      </header>

      <section className={styles.card}>
        <h2>{t("options.appearance")}</h2>
        <div className={styles.fieldGrid}>
          <label className={styles.field}>
            <span>{t("theme.select")}</span>
            <ThemeSelect availableThemes={availableThemes} disabled={!ready} aria-label={t("theme.select")} value={preferences.theme} onValueChange={theme=>savePreferences({theme})} labelForTheme={theme=>t(`theme.${theme}`)} />
          </label>
          <label className={styles.field}>
            <span>{t("options.uiLanguage")}</span>
            <LanguageSelect availableLanguages={availableLanguages} disabled={!ready} aria-label={t("options.uiLanguage")} value={preferences.language} onValueChange={language=>savePreferences({language})} />
          </label>
        </div>
      </section>
      <form
        className={styles.card}
        onSubmit={(event) => void applySettings(event)}
      >
        <fieldset disabled={!loaded || busy} className={styles.formFields}>
          <section>
            <h2>{t("options.defaultLayout")}</h2>
            <label className={styles.field}>
              <span>{t("options.shortcutLayout")}</span>
              <select
                aria-label={t("options.shortcutLayout")}
                value={settings.selectedLayoutId}
                onChange={(event) => {
                  mark("selectedLayoutId");
                  setSettings((current) => ({
                    ...current,
                    selectedLayoutId: event.target.value,
                  }));
                  setStatus("status.unsaved");
                }}
              >
                {settings.layouts.length === 0 && (
                  <option value="">{t("layout.none")}</option>
                )}
                {settings.layouts.map((layout) => (
                  <option key={layout.id} value={layout.id}>
                    {layout.id}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section>
            <h2>{t("spacing.heading")}</h2>
            <div className={styles.spacingHeader}>
              <p className={styles.help}>{t("spacing.hint")}</p>
              <label className={styles.toggleField}>
                <input
                  type="checkbox"
                  checked={settings.applyGap}
                  onChange={(event) => updateApplyGap(event.target.checked)}
                />
                <span>{t("spacing.enableGap")}</span>
              </label>
            </div>
            <div className={styles.fieldGrid}>
              <NumberField
                label={t("spacing.gap")}
                value={settings.gap}
                min={GRID_LIMITS.gap.min}
                max={GRID_LIMITS.gap.max}
                disabled={!settings.applyGap}
                onChange={updateGap}
              />
            </div>
          </section>

          <section>
            <h2>{t("spacing.margins")}</h2>
            <div className={styles.spacingHeader}>
              <p className={styles.help}>{t("spacing.marginHint")}</p>
              <label className={styles.toggleField}>
                <input
                  type="checkbox"
                  checked={settings.applyMargins}
                  onChange={(event) => updateApplyMargins(event.target.checked)}
                />
                <span>{t("spacing.enableMargins")}</span>
              </label>
            </div>
            <div className={`${styles.fieldGrid} ${styles.marginGrid}`}>
              {(["top", "right", "bottom", "left"] as const).map((edge) => (
                <NumberField
                  key={edge}
                  label={t(`margin.${edge}`)}
                  value={settings.margins[edge]}
                  min={GRID_LIMITS.margin.min}
                  max={GRID_LIMITS.margin.max}
                  disabled={!settings.applyMargins}
                  onChange={(value) => updateMargin(edge, value)}
                />
              ))}
            </div>
          </section>

          <div className={styles.actions}>
            <div className={styles.actionButtons}>
              <button type="submit" className={styles.primaryButton}>
                {t("action.apply")}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={resetSpacing}
              >
                {t("action.reset")}
              </button>
            </div>
            <span className={styles.status} role="status">
              {conflict ? t("error.conflict") : status}
            </span>
          </div>
        </fieldset>

        <fieldset
          disabled={!loaded || busy}
          className={styles.layoutConfiguration}
        >
          <section>
            <h2>{t("options.layouts")}</h2>
            <p className={styles.help}>{t("layout.importHint")}</p>
            <div className={styles.inlineActions}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => void restoreDefaultLayouts()}
              >
                {t("layout.restore")}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={exportLayouts}
              >
                {t("layout.export")}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => fileInputRef.current?.click()}
              >
                {t("layout.import")}
              </button>
              <span className={styles.layoutCount}>
                {t("layout.count", { count: settings.layouts.length })}
              </span>
              <input
                ref={fileInputRef}
                className={styles.fileInput}
                type="file"
                accept=".json,application/json"
                onChange={(event) => void importLayouts(event)}
              />
            </div>
          </section>
        </fieldset>
      </form>

      <aside className={styles.note}>{t("options.windowHint")}</aside>
      <RelatedProjects
        title={t("otherProjects.title")}
        openLabel={t("otherProjects.open")}
        projects={[
          {
            name: "Daily Vocabulary Flashcard",
            description: t("otherProjects.vocabulary"),
            href: "https://chromewebstore.google.com/detail/mjaifmaoeklebbikofjfigcbkdojpmpf",
          },
          {
            name: "Tabs Groups Pro",
            description: t("otherProjects.groups"),
            href: "https://chromewebstore.google.com/detail/jbjbonjgghopgdjghmcjbbkgokbbifji",
          },
        ]}
      />
    </main>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function NumberField({
  label,
  value,
  min,
  max,
  disabled = false,
  onChange,
}: NumberFieldProps) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
