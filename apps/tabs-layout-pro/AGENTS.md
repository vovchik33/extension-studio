# Tabs Layout Pro — AI Guidelines

## Stack
- Chrome Manifest V3, React, strict TypeScript, Vite/CRXJS, and SCSS modules.
- Load and test generated `dist/`; never edit or commit it.
- Run `npm run lint`, `npm test`, and `npm run build` after implementation changes.

## Architecture
- `background.ts`: install/update lifecycle, command, and async arrangement messages.
- `popup/`: toolbar and detached layout picker; `options/`: persisted settings.
- `displayBounds.ts`: active display/candidate windows; `gridLayout.ts`: layout validation and pure geometry.
- `arrangeWindows.ts`: the only window mutation layer.
- Reuse `storage.ts` and `useStorageSync`; do not create another storage pattern.

## Invariants
- Arrange existing normal windows only; never create layout windows.
- Target only the monitor containing the last-focused normal browser window.
- Exclude popup/devtools/non-normal windows.
- Active window is first; remaining windows use deterministic spatial order.
- Arrange every eligible window; when windows outnumber slots, reuse slots from index `0`.
- Use display `workArea`, margins, and gaps; support negative monitor coordinates.
- Normalize non-normal window states before applying bounds.
- Put multi-step window work in the service worker because toolbar popups are ephemeral.
- Register worker listeners at module scope and return `true` for async responses.
- Do not add `tabs` permission unless a feature truly needs tab data.

## Storage
- Sync key: `layoutSettings`.
- Local key: `updateNotice`.
- The worker seeds defaults and owns the post-update `NEW` badge.

## Boilerplate and release
- Replace identity, icons, store assets, docs, storage keys, and ZIP prefix for forks.
- Release scripts create commits, tags, and ZIP files and require explicit user approval.
- Use repository commit style: `Fix:`, `Improvement:`, or `Chore:` plus an imperative summary.

## Shared UI conventions
- Follow `DEVELOPMENT.md` in this repository and its counterpart in Daily Vocabulary Flashcard.
- Keep semantic tokens and theme palette aligned; translate UI strings, titles, errors, and accessible labels in all seven dictionaries.
- Reuse `useUi` for independent UI preferences; use typed worker requests for layout mutations. Do not write `layoutSettings` from UI components.
- Apply saves edited settings and arranges windows in one worker operation. Reset prepares default spacing/margins with both toggles off; Apply commits the reset. Preserve disabled spacing values and merge dirty fields with conflict detection.

## Workspace
- Follow root `AGENTS.md` and `docs/architecture.md`; this file records product-specific invariants.
- Use the root release command with this app slug; archived single-repository scripts are not supported release entry points.
- Keep this app’s dictionaries, persistence schema, permissions, and worker operations independent.
