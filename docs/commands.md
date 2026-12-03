# Extension Studio commands

Use these slash commands in Cursor/Claude Code. Every command has a matching npm script. In Codex, use the corresponding hyphenated skill; adapters supply fixed release increments or UI actions to the canonical workflow.

## Products and releases

```text
/ext:create <extension> [product brief]
/ext:release <extension> [patch|minor|major]
/ext:drop-version <extension>
/ext:publish <extension>
/ext:changelog <extension>
```

Create implements a product from a brief when used as an AI skill; the terminal command scaffolds it. Release defaults to patch, accepts minor/major as the second argument, and creates a validated ZIP, version commit and tag locally. Drop-version removes only the current local generated release commit/tag and keeps source commits; preview/refusal rules are in drop-version.md. Publish refreshes English descriptions, creates a patch release and uploads that ZIP to an existing Web Store draft, without submitting for review. The AI saves the description draft through authenticated browser control when available; terminal tooling validates the copy and produces an explicit pending dashboard handoff because the API cannot edit listing descriptions. Changelog is read-only and supports --all for recorded history. See webstore-publishing.md for OAuth/setup, --preflight and failure resumption.

## Web Store materials

```text
/ext:webstore:description <extension>
/ext:webstore:icon <extension>
/ext:webstore:screenshots <extension>
/ext:webstore:video <extension>
/ext:webstore:small-promo-tile <extension>
/ext:webstore:marquee-promo-tile <extension>
/ext:webstore:homepage <extension>
/ext:webstore:official-page <extension>
/ext:webstore:support-page <extension>
```

The page roles are product landing page, shared publisher/brand page, and help/troubleshooting page. Skills produce complete requested deliverables; terminal helpers prepare briefs/seeds, capture actual UI with --capture, or validate outputs with --check. Marketing materials and website URLs are not uploaded by ext:publish. See webstore-assets.md.

## Themes and UI languages

```text
/ui:theme:add <extension> <theme>
/ui:theme:remove <extension> <theme>
/ui:theme:enable <extension> <theme>
/ui:theme:disable <extension> <theme>
/ui:theme:review <extension> [theme]
/ui:lang:add <extension> <language-code>
/ui:lang:remove <extension> <language-code>
/ui:lang:enable <extension> <language-code>
/ui:lang:disable <extension> <language-code>
/ui:lang:review <extension> [language-code]
```

Extension is the first argument. Use all explicitly for a bulk operation, including the starter. Add takes --prepare and then --file; new UI languages also need --label. Disable retains files/registration; remove unregisters locally and deletes a local UI dictionary for languages. Review is read-only. System and English remain fallbacks. See ui-workflows.md.

## Codex and terminal examples

```text
$ext-create reading-helper: build a focused reading tool
$ext-release tabs-layout-pro patch
$ext-publish tabs-layout-pro
$ext-changelog tabs-layout-pro
$ext-webstore-screenshots tabs-layout-pro
$ui-theme disable tabs-layout-pro ocean
$ui-lang review tabs-groups-pro
```

```bash
npm run ext:create -- reading-helper
npm run ext:release -- tabs-layout-pro
npm run ext:publish -- tabs-layout-pro --preflight
npm run ext:changelog -- tabs-layout-pro
npm run ext:webstore:screenshots -- tabs-layout-pro --capture
npm run ui:theme:review -- tabs-layout-pro
npm run ui:lang:add -- tabs-groups-pro fr --label Français --prepare
```

The registry in tooling/commands.mjs is canonical. npm run sync:agents regenerates thin command adapters. A new session may be needed for host command-menu discovery. Product source changes, release operations, Web Store draft uploads, live review submission, website hosting, and video hosting retain their distinct effects.
