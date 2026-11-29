import { useEffect, useMemo } from "react";
import { translate } from "../data/system";
export function useUiLanguage(language: string, page: "popup" | "options") {
  const t = useMemo(() => translate(language), [language]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t(
      page === "popup" ? "app.popupTitle" : "app.optionsTitle",
    );
  }, [language, page, t]);
  return t;
}
