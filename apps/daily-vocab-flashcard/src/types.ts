export type Theme =
  "light" | "dark" | "dark-grass" | "sage" | "ocean" | "lavender";
export type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type LearningGroupId = Level | `lang:${string}:${string}`;
export interface Word {
  text: string;
  transcription?: string;
  cue?: string;
}
export type Examples = Record<string, Record<string, string>>;
export interface Topic {
  level: LearningGroupId;
  targetLanguage?: string;
  id: string;
  label: string;
  words: Record<string, Record<string, Word>>;
  examples: Record<string, Examples>;
}
export interface Preferences {
  uiLanguage: "en" | "uk" | "bg" | "es" | "ro" | "de" | "pl";
  theme: Theme | "system";
  level: LearningGroupId;
  nativeLanguage: string;
  targetLanguage: string;
  topics: string[];
  translation: boolean;
  transcription: boolean;
  examples: boolean;
  learning: boolean;
  autoplay: boolean;
  exampleDelay: number;
  readingSpeed: number;
  recallSeconds: number;
}
export interface VoicePreferences {
  nativeVoice: string;
  targetVoice: string;
  rate: number;
  localOnly: boolean;
}
export interface Card {
  id: string;
  topic: string;
  target: Word;
  native: Word;
  examples: { id: string; target: string; native: string }[];
}
export type Phase = "word" | "examples" | "revealed";
export interface Progress {
  kind: "progress";
  updatedAt: number;
  outcome: "practiced" | "needed-help";
}
export interface Position {
  kind: "position";
  updatedAt: number;
  cardId: string;
}
export type SyncedRecord = Progress | Position;
