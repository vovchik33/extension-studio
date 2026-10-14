# UI conventions

Tabs Groups Pro uses the Tabs Layout Pro theme palette, semantic tokens, typography, and control styling. The extensions remain independent; do not change Tabs Layout Pro or Daily Vocabulary when updating this repository unless explicitly requested.

- Keep global resets and focus styles in `src/styles/global.scss`, and theme palettes in `src/styles/_tokens.scss`.
- Offer System (default), Light, Dark, Dark Grass, Sage, Ocean, and Lavender. System follows the operating system color scheme.
- Offer English (default), Ukrainian, Bulgarian, and Spanish. Translate interface labels, tooltips, confirmations, errors, and status messages in `src/data/system/`; preserve dictionary keys and named interpolation parameters.
- Preserve user group names, domains, tags, tab titles, and JSON field names as data.
- Use `useUi` and the existing storage utilities for the independent sync key `uiPreferences`. Keep UI preferences out of group/favorite backups. Missing or invalid preferences normalize to the defaults.
- Open pages react to sync storage changes; apply `data-theme`, document language, and title to toolbar, detached, and settings pages.
- Run `npm run lint`, `npm test`, and `npm run build`. Check narrow settings, all themes/languages, keyboard focus, and updates across two open extension surfaces. Test actual Chrome grouping/window operations using generated `dist/`.
- Build output is generated and must not be edited or committed. Routine UI work does not change the extension version, tag, publish, or run release scripts.
