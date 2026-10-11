export type Messages = Record<string, string>;
export type Translator = (
  key: string,
  values?: Record<string, string | number>,
  fallback?: string,
) => string;
export function createTranslator(
  language: string,
  dictionaries: Record<string, Messages>,
): Translator {
  const english = dictionaries.en ?? {};
  const messages = dictionaries[language] ?? english;
  return (key, values = {}, fallback = key) => {
    // Accept legacy error messages from hooks and browser APIs as well as stable keys.
    const resolved =
      key in english
        ? key
        : (Object.keys(english).find((k) => english[k] === key) ?? key);
    const text = messages[resolved] ?? english[resolved] ?? fallback;
    return text.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      values[name] === undefined ? placeholder : String(values[name]),
    );
  };
}
