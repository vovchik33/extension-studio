import en from "./en.json";
import ro from "./ro.json";
import bg from "./bg.json";
import es from "./es.json";
import uk from "./uk.json";
import { createTranslator } from "../../utils/i18n";
export const dictionaries = { en, bg, es, uk, ro };
export const translate = (language: string) =>
  createTranslator(language, dictionaries);
