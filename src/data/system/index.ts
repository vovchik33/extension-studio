import en from "./en.json";
import bg from "./bg.json";
import es from "./es.json";
import uk from "./uk.json";
import { createTranslator } from "../../utils/i18n";
export const dictionaries = { en, bg, es, uk };
export const translate = (language: string) =>
  createTranslator(language, dictionaries);
