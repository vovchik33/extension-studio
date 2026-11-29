import { createTranslator } from "../../utils/i18n";
const modules = import.meta.glob<{ default: Record<string,string> }>("./*.json", { eager: true });
export const dictionaries: Record<string,Record<string,string>> = Object.fromEntries(Object.entries(modules).map(([path,module])=>[path.split("/").pop()!.replace(".json",""),module.default]));
export const translate=(language:string)=>createTranslator(language,dictionaries);
