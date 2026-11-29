import en from "./en.json";
import pl from "./pl.json";
import de from "./de.json";
import ro from "./ro.json";
import uk from "./uk.json";
import bg from "./bg.json";
import es from "./es.json";
export const dictionaries: Record<string, Record<string, string>> = {
  de,
  en,
  pl,
  uk,
  bg,
  es,
  ro,
};
export function translate(language: string) {
  return (key: string, values: Record<string, string | number> = {}) => {
    const text =
      dictionaries[language]?.[key] ?? en[key as keyof typeof en] ?? key;
    return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      values[name] === undefined ? placeholder : String(values[name]),
    );
  };
}
