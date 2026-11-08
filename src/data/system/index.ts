import en from "./en.json";
import pl from "./pl.json";
import de from "./de.json";
import ro from "./ro.json";
import bg from "./bg.json";
import es from "./es.json";
import uk from "./uk.json";
import { createTranslator } from "../../utils/i18n";
export const dictionaries = { en, bg, es, uk, ro, de, pl };
export const translate = (language: string) =>
  createTranslator(language, dictionaries);
