# Per-extension UI workflows

The first argument is an extension slug. Theme/language mutations take an ID second; review may omit it. Use all explicitly to include every extension and the starter. No action silently expands one extension’s scope.

```bash
npm run ui:theme:add -- tabs-layout-pro sepia --prepare
npm run ui:theme:disable -- tabs-layout-pro ocean
npm run ui:theme:enable -- tabs-layout-pro ocean
npm run ui:theme:remove -- tabs-layout-pro lavender
npm run ui:theme:review -- tabs-layout-pro
npm run ui:lang:add -- tabs-groups-pro fr --label Français --prepare
npm run ui:lang:disable -- tabs-groups-pro de
npm run ui:lang:enable -- tabs-groups-pro de
npm run ui:lang:remove -- tabs-groups-pro pl
npm run ui:lang:review -- tabs-groups-pro
```

Each project’s src/ui.config.json records registered themes/languages and disabled entries. UI tooling generates src/ui-catalog.ts; validation detects drift. Apps pass their active catalogs into shared selectors and normalization, so these settings affect real UI choices.

Add prepares a draft; the AI fills the selected app’s labels/translations and applies it with --file. For an existing shared palette, provide only the selected app’s translated labels. A new palette also needs the complete semantic colors and light/dark scheme. New UI languages need the selected app’s complete English-key/placeholder-equivalent dictionary and a native name. Explicit all operations require a separate dictionary/labels for every project.

Disable retains files and registration but hides the option from that app. Enable restores it. Remove deletes that app’s registration; removing a language deletes its local UI dictionary, while removing a theme deletes that app’s label entries. Shared palette definitions/native locale names remain available for other extensions and can be reused. No palette used by another app is deleted. System and English are protected fallbacks; browser preferences using unavailable values normalize to those defaults.

Review is read-only and reports registered/enabled state plus structural translation/label issues. The AI may additionally inspect actual visual contrast and translation quality. Structural checks alone do not prove those qualitative properties.

Vocabulary learning languages, decks, voices and progress remain separate. Removing a UI translation does not remove learning content. After mutations, run the complete workspace check and rebuild the affected app before expecting changes in Chrome. Release/upload is always a separate explicit workflow.
