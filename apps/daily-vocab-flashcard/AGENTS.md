# Daily Vocabulary Flashcard — AI Guidelines

- Follow `DEVELOPMENT.md` for conventions shared with Tabs Layout Pro.
- Stack: Chrome Manifest V3, React, strict TypeScript, Vite/CRXJS, SCSS modules.
- Reuse storage helpers, `useStorageSync`, and existing preferences/progress hooks. Keep durable learning progress and retry/outbox operations in the worker.
- UI language is independent from native/target learning languages and defaults to English. Preserve language-pair keys, speech choices, and learning data when changing UI preferences.
- Keep semantic theme tokens, control/focus styles, and all seven UI dictionaries aligned. Check key/placeholder parity.
- Run `npm run lint`, `npm test`, and `npm run build` after changes. Load generated `dist/` in Chrome; do not edit or commit it.
- Never run release or tag-removal scripts without explicit user authorization. Routine changes must not publish, tag, create release commits, or reset history.
- Commit style: `Fix:`, `Improvement:`, or `Chore:` plus an imperative summary.
