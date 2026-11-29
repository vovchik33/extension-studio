# Chrome acceptance

Run npm run check first. Use an isolated browser profile with deterministic sample data; do not manipulate the user’s real tabs/windows during testing.

1. Load each apps/<slug>/dist. Confirm manifest name/version, worker registration, expected permissions, and all icons. Inspect extension/service-worker errors.
2. Open popup and options (plus existing side-panel/detached views). Change theme and UI language with two surfaces open; both refresh. Test all palettes including System in light/dark OS modes, keyboard focus, disabled controls, and long translations.
3. Restart the worker/browser and confirm preferences remain. Preserve existing app storage fixtures on upgrade, including intentional empty/deleted values.
4. Daily Vocabulary: verify native/target languages, speech, card/deck selection, learning progress, and offline retry behavior remain independent of UI language.
5. Tabs Groups: verify default/custom/deleted groups, favorites, tags, sidebar targeting, detached-popup targeting, and worker-owned tab/window operations.
6. Tabs Layout: use test windows on two monitors where available. Verify only the active monitor changes; Apply saves/arranges, concurrent conflicting edits are rejected, reset waits for Apply, and disabled spacing retains its values.
7. Generate a fourth extension. Open popup/settings, check worker response, save theme/language across two surfaces, restart the worker, and verify product-specific icons and independent storage.
8. In an isolated fixture, add a theme and a UI language. Rebuild every app and the starter; verify translated labels, interpolation, and unchanged learning content. Create an isolated release and load its extracted ZIP, confirming manifest.json is at the ZIP root.

Real multi-monitor interactions, installed product upgrades, and tool-specific command-menu discovery still require their actual host applications. Record observed results rather than claiming these checks from unit tests alone.
