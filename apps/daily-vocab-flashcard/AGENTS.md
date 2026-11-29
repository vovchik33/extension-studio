# Daily Vocabulary Flashcard — AI Guidelines

- Follow `../../AGENTS.md` and `../../docs/architecture.md` for shared conventions.
- Stack: Chrome Manifest V3, React, strict TypeScript, Vite/CRXJS, SCSS modules.
- Reuse storage helpers, `useStorageSync`, and existing preferences/progress hooks. Keep durable learning progress and retry/outbox operations in the worker.
- UI language is independent from native/target learning languages and defaults to English. Preserve language-pair keys, speech choices, and learning data when changing UI preferences.
- Keep semantic theme tokens, control/focus styles, and all seven UI dictionaries aligned. Check key/placeholder parity.
- Run `npm run lint`, `npm test`, and `npm run build` after changes. Load generated `dist/` in Chrome; do not edit or commit it.
- Commit style: `Fix:`, `Improvement:`, or `Chore:` plus an imperative summary.

## Workspace
- Follow root `AGENTS.md` and `docs/architecture.md`; this file records product-specific invariants.
- Use the root release command with this app slug; archived single-repository scripts are not supported release entry points.
- Keep this app’s dictionaries, persistence schema, permissions, and worker operations independent.
