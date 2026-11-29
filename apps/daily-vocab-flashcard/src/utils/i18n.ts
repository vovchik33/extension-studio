import { createTranslator as create, type Messages } from "@extensions/core";
export type { Messages, Translator } from "@extensions/core";
export const createTranslator=(language:string,dictionaries:Record<string,Messages>)=>create(language,dictionaries,true);
