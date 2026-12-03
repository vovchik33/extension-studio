import { useEffect, useRef, useState } from "react";
import { connectToPage, readPage } from "./filter/client";
import type { PageSnapshot } from "./filter/types";
import styles from "./App.module.scss";
type Translate = (
  key: string,
  values?: Record<string, string | number>,
) => string;
export function FilterPopup({
  t,
  language,
}: {
  t: Translate;
  language: string;
}) {
  const [snapshot, setSnapshot] = useState<PageSnapshot>();
  const [query, setQuery] = useState("");
  const [error, setError] = useState(false);
  const tabId = useRef<number | undefined>(undefined);
  const sequence = useRef(0);
  useEffect(() => {
    let alive = true;
    void connectToPage()
      .then((result) => {
        if (!alive) return;
        tabId.current = result.tabId;
        setSnapshot(result.snapshot);
        setQuery(result.snapshot.query);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    const timer = setInterval(() => {
      if (tabId.current === undefined) return;
      const operation = ++sequence.current;
      void readPage(tabId.current)
        .then((result) => {
          if (alive && operation === sequence.current) {
            setSnapshot(result);
            setError(false);
          }
        })
        .catch(() => {
          if (alive) setError(true);
        });
    }, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
  function search(value: string) {
    setQuery(value);
    if (tabId.current === undefined) return;
    const operation = ++sequence.current;
    void readPage(tabId.current, value)
      .then((result) => {
        if (operation === sequence.current) {
          setSnapshot(result);
          setError(false);
        }
      })
      .catch(() => setError(true));
  }
  const supported = snapshot && snapshot.mode !== "unsupported";
  return (
    <>
      {error && (
        <p className={styles.notice} role="alert">
          {t("filter.error")}
        </p>
      )}
      {!snapshot && !error && <p role="status">{t("ui.loading")}</p>}
      {snapshot?.mode === "unsupported" && (
        <p className={styles.notice}>{t("filter.unsupported")}</p>
      )}
      {supported && (
        <>
          <div className={styles.searchRow}>
            <label htmlFor="username">
              {t("filter.search")}
              <input
                id="username"
                type="search"
                value={query}
                maxLength={200}
                placeholder={t("filter.placeholder")}
                onChange={(event) => search(event.target.value)}
              />
            </label>
            <button type="button" disabled={!query} onClick={() => search("")}>
              {t("filter.clear")}
            </button>
          </div>
          <p className={styles.summary} role="status">
            {t("filter.showing", {
              visible: snapshot.visible,
              total: snapshot.total,
            })}
          </p>
          <h2>
            {t(
              snapshot.mode === "branches"
                ? "filter.branches"
                : "filter.pullRequests",
            )}
          </h2>
          <label className={styles.user}>
            <input
              type="radio"
              name="user-filter"
              checked={query === ""}
              onChange={() => search("")}
            />
            <span>{t("filter.all")}</span>
          </label>
          <ul className={styles.users}>
            {snapshot.users.map((user) => (
              <li key={user.username}>
                <label className={styles.user}>
                  <input
                    type="radio"
                    name="user-filter"
                    checked={query === user.username}
                    onChange={() => search(user.username)}
                  />
                  <span className={styles.userDetails}>
                    <strong>{user.username}</strong>
                    <span className={styles.metrics}>
                      {t("filter.count", { count: user.count })}
                    </span>
                    {snapshot.mode === "branches" ? (
                      <span className={styles.badges}>
                        {(["open", "merged", "declined", "unknown"] as const)
                          .filter((state) => user[state] > 0)
                          .map((state) => (
                            <span key={state} className={styles.badge}>
                              {t(`filter.${state}`)} {user[state]}
                            </span>
                          ))}
                      </span>
                    ) : (
                      <span className={styles.metrics}>
                        {t("filter.average", {
                          count: new Intl.NumberFormat(language, {
                            maximumFractionDigits: 1,
                            minimumFractionDigits: 1,
                          }).format(user.averageComments),
                        })}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {snapshot.total === 0 && <p>{t("filter.empty")}</p>}
        </>
      )}
      <p className={styles.hint}>{t("filter.loadedOnly")}</p>
    </>
  );
}
