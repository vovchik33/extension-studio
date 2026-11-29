# Shared extension development conventions

Tabs Layout Pro and Daily Vocabulary Flashcard stay in separate repositories. Each extension owns its storage, Chrome permissions, domain logic, build, and release. There is no shared runtime package and no cross-extension preference synchronization.

## UI foundation

- Use React, strict TypeScript, Vite/CRXJS, and SCSS modules. Keep global resets and semantic theme variables in `src/styles/global.scss` and `src/styles/_tokens.scss`.
- Both repositories use the same theme palette: System, Light, Dark, Dark Grass, Sage, Ocean, and Lavender. Default to System and honor `prefers-color-scheme` when it is selected.
- Use `--background`, `--surface`, `--text`, `--muted`, `--border`, `--accent`, `--accent-text`, `--soft`, and `--error`; avoid fixed UI colors in feature modules. Keep visible keyboard focus and native labeled controls.
- Match typography, control shapes, focus styles, and token names. Preserve each product's layout and domain interactions. When changing the common palette or controls, inspect the counterpart repository and apply intentional matching changes there.
- UI language is independent from learning languages and layout data. Default to English; offer English, Ukrainian, Bulgarian, Spanish, Romanian, German, and Polish. Existing vocabulary language pairs are retained.
- Store translated UI messages under `src/data/system/`. Use stable keys, named interpolation values, English fallback, and matching dictionary keys/parameters. Translate titles, status/error messages, and accessible labels. User layout IDs and JSON property paths are data, not translated labels.
- Set document language and `data-theme` from persisted preferences in every UI surface. Respond to storage changes from other open surfaces.

## State and browser operations

Reuse the storage helpers and storage-change hook. Keep UI preferences separate from domain data and domain exports. Preserve saved data when adding preferences; normalize missing or unsupported values to documented defaults.

Put durable, multi-step Chrome operations in the service worker, register listeners at module scope, and return `true` for asynchronous message responses. Use typed requests/results and handle rejected storage/runtime calls. Keep Chrome permissions minimal.

Tabs Layout Pro serializes all layout mutations and window operations through one worker queue. Its settings editor sends dirty fields with their original values: unrelated remote changes merge, same-field changes stop Apply, refresh the comparison baseline while retaining the draft, and require review before clicking Apply again. Margin edges are independent dirty fields. A queued operation failure must not break later work. Apply saves edited settings and arranges windows in one queued operation. Reset prepares default spacing/margins with both toggles off and waits for Apply. Disabled gap/margin switches retain their numeric values.

Daily Vocabulary keeps its existing worker-owned progress/outbox and preferences storage architecture. UI language does not affect deck selection, speech, learning progress, or language-pair keys.

## Validation and release

Run `npm run lint`, `npm test`, and `npm run build` after implementation changes. Add focused regression tests for changed logic and validate translation-key/placeholder parity. Inspect popup, options, and any detached or side-panel surface in all themes; check keyboard operation and long translations. Load generated `dist/` in Chrome; never edit or commit generated output.

Keep versioning and releases independent. Release scripts may commit, tag, create ZIPs, or remove tags/history and require explicit user authorization. Routine implementation does not publish or create releases. Use `Fix:`, `Improvement:`, or `Chore:` with an imperative summary for commits.

## Manual acceptance checks

1. Open settings and another UI surface; change theme and UI language. All open surfaces must refresh without changing domain settings.
2. Inspect all seven themes and all seven UI languages, including focus rings, disabled controls, selected states, errors, and narrow layouts.
3. In Tabs Layout Pro, disable/re-enable nonzero gaps/margins and verify values survive. Verify edits and Reset do not move windows or save settings until Apply; Apply must save and arrange using the edited values.
4. Edit settings while another surface changes an unrelated field; Apply must preserve both. Change the same field elsewhere; the first Apply must stop, retain the draft, and request review before another Apply.
5. Exercise layout capture, deletion, defaults, JSON import/export, keyboard shortcut, and selected-slot/Shift-click placement. Other monitors and non-normal window types must remain untouched.
6. In Daily Vocabulary, change UI language independently of native/target languages; the deck, voices, and saved progress must retain their language pair.
