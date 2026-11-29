---
name: ui-theme
description: Add, remove, enable, disable, or review a theme for a selected Extension Studio app; supports an explicit all target.
---

# Ui Theme

Read root AGENTS.md and docs/ui-workflows.md. Resolve the action from `/ui:theme:add|remove|enable|disable|review` or its adapter’s fixed UI action. The first argument is the extension slug, followed by the theme/language ID for mutations; review may omit the ID to inspect all entries. Do not silently apply a selected app’s request to all apps. Use the literal target `all` only when the user requests a bulk operation; it also includes the starter.

- Add: `npm run ui:theme:add -- <extension> <id> --prepare`; fill the emitted selected-project bundle, then apply with `--file <draft>`. For a new theme, supply all semantic palette hex colors, light/dark scheme, and translated labels in each registered UI dictionary of the selected extension. Existing shared themes can be registered in another extension using labels only. Inspect text/control/focus contrast and actual UI states.
- Disable: `npm run ui:theme:disable -- <extension> <id>`. Retain its definition and data; omit it from that app’s UI choices.
- Enable: `npm run ui:theme:enable -- <extension> <id>`. Restore a disabled registered item without recreating files.
- Remove: `npm run ui:theme:remove -- <extension> <id>`. Unregister it from that app; language removal deletes that app’s UI dictionary, while theme removal leaves shared palettes available to other apps. This is distinct from disabling. A user’s explicit remove request authorizes the scoped removal.
- Review: `npm run ui:theme:review -- <extension> [id]`. Report registered/enabled state and structural issues without editing files. Also assess palette accessibility and visual consistency in the real UI; structural parity alone does not establish good contrast.

System and English remain registered/enabled fallbacks. App UI preferences fall back when their saved selection is unavailable. These commands never directly mutate browser storage, domain data, product versions, or store state.

After a mutation, run `npm run check` because shared registries/types may change. Inspect the selected app’s surfaces and confirm other apps retain their own availability. Do not claim visual or translation review was performed when only structural checks ran.
