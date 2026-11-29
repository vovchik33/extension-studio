---
name: add-theme
description: Add a shared theme to every Extension Studio extension and starter, including separate translated app labels.
---

# Add Theme

Read docs/architecture.md and packages/ui/src/_tokens.scss. Resolve a stable lowercase theme ID and the requested appearance. Preserve the existing semantic token names and focus/disabled/selected states.

Run `npm run add:theme -- <id> --prepare`. Fill the emitted JSON with a light/dark scheme, every semantic hex color, and a label for each project in each catalog language. Each app owns its labels; do not merge dictionaries. Assess text/control/focus contrast and keep readable error states.

Apply with `npm run add:theme -- <id> --file <draft>`. The script registers the theme globally and updates all labels together. Run `npm run check` and inspect the theme in every UI surface at narrow widths. Report unperformed browser checks. Do not bump versions or release implicitly.
