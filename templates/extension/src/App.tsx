import {
  themes as availableThemes,
  languageOptions as availableLanguages,
} from "./config";
import { useState } from "react";
import { ThemeSelect, LanguageSelect } from "@extensions/ui";
import { useUi } from "./hooks/useUi";
import "@extensions/ui/styles";
import styles from "./App.module.scss";
export function App({ page }: { page: "popup" | "options" }) {
  const { preferences, ready, error, save, t } = useUi();
  const [status, setStatus] = useState<{ key: string; version?: string }>();
  async function ping() {
    try {
      const reply = await chrome.runtime.sendMessage({ type: "studio:ping" });
      if (!reply?.ok) throw Error();
      setStatus({ key: "ui.pong", version: reply.version });
    } catch {
      setStatus({ key: "ui.error" });
    }
  }
  return (
    <main className={styles.page}>
      <h1>{t("app.name")}</h1>
      <p>{t(page === "options" ? "ui.settings" : "ui.ready")}</p>
      {!ready && <p role="status">{t("ui.loading")}</p>}
      {error && <p role="alert">{t("ui.error")}</p>}
      <fieldset disabled={!ready}>
        <label>
          {t("ui.theme")}
          <ThemeSelect
            availableThemes={availableThemes}
            value={preferences.theme}
            onValueChange={(theme) => save({ theme })}
            labelForTheme={(theme) => t(`theme.${theme}`)}
          />
        </label>
        <label>
          {t("ui.language")}
          <LanguageSelect
            availableLanguages={availableLanguages}
            value={preferences.language}
            onValueChange={(language) => save({ language })}
          />
        </label>
      </fieldset>
      {page === "popup" && (
        <button
          onClick={() =>
            void chrome.runtime
              .openOptionsPage()
              .catch(() => setStatus({ key: "ui.error" }))
          }
        >
          {t("ui.openSettings")}
        </button>
      )}
      <button onClick={() => void ping()}>{t("ui.ping")}</button>
      {status && (
        <p role="status">{t(status.key, { version: status.version ?? "" })}</p>
      )}
    </main>
  );
}
