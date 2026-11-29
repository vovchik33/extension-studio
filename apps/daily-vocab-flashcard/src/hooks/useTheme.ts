import { useEffect } from "react";
import type { Preferences } from "../types";
export function useTheme(theme: Preferences["theme"]) {
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
}
