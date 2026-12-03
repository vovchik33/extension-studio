import { createTranslator } from "@extensions/core";
const modules = import.meta.glob<{ default: Record<string, string> }>(
  "./*.json",
  { eager: true },
);
export const dictionaries = Object.fromEntries(
  Object.entries(modules).map(([path, module]) => [
    path.split("/").pop()!.replace(".json", ""),
    module.default,
  ]),
);
export const translate = (language: string) =>
  createTranslator(language, dictionaries);
