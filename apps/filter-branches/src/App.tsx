import { ThemeSelect, LanguageSelect, RelatedProjects } from "@extensions/ui";
import { themes, languageOptions } from "./config";
import { useUi } from "./hooks/useUi";
import { FilterPopup } from "./FilterPopup";
import "@extensions/ui/styles";
import styles from "./App.module.scss";
export function App({ page }: { page: "popup" | "options" }) {
  const { preferences, ready, error, save, t } = useUi();
  return (
    <main className={page === "popup" ? styles.popup : styles.options}>
      <header className={styles.header}>
        <div>
          <h1>{t("app.name")}</h1>
          <p>{t("app.tagline")}</p>
        </div>
        {page === "popup" && (
          <button
            type="button"
            onClick={() => void chrome.runtime.openOptionsPage()}
          >
            {t("ui.settings")}
          </button>
        )}
      </header>
      {error && <p role="alert">{t("ui.error")}</p>}
      {page === "popup" ? (
        <FilterPopup t={t} language={preferences.language} />
      ) : (
        <>
          <section className={styles.card}>
            <h2>{t("ui.appearance")}</h2>
            {!ready && <p role="status">{t("ui.loading")}</p>}
            <fieldset disabled={!ready}>
              <label>
                {t("ui.theme")}
                <ThemeSelect
                  availableThemes={themes}
                  value={preferences.theme}
                  onValueChange={(theme) => save({ theme })}
                  labelForTheme={(theme) => t(`theme.${theme}`)}
                />
              </label>
              <label>
                {t("ui.language")}
                <LanguageSelect
                  availableLanguages={languageOptions}
                  value={preferences.language}
                  onValueChange={(language) => save({ language })}
                />
              </label>
            </fieldset>
          </section>
          <section className={styles.card}>
            <h2>{t("about.heading")}</h2>
            <p>{t("about.instructions")}</p>
            <p>{t("filter.loadedOnly")}</p>
            <p>{t("about.privacy")}</p>
            <small>
              {t("about.version", {
                version: chrome.runtime.getManifest().version,
              })}
            </small>
          </section>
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
              {
                name: "Tabs Layout Pro",
                description: t("otherProjects.layout"),
                href: "https://chromewebstore.google.com/detail/noomhnojkgbgfiggebfgnljbocjgmipb",
              },
            ]}
          />
        </>
      )}
    </main>
  );
}
