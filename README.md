# Extension Studio

Four independent Chrome extensions, a shared design foundation, and a clean starter in one npm workspace.

## Start

Use Node 22.18 or newer, npm, Git, Git LFS, and the zip/unzip commands. Keep the monorepo as the development project in your AI tool.

```bash
npm ci
npm run check
npm run dev -- tabs-layout-pro
```

Load `apps/<slug>/dist` in Chrome’s extensions page with Developer mode enabled. Reload after rebuilding. App versions, Chrome permissions, local/synced storage, and store packages are independent.

## Create a product

Ask the AI to use `ext-create` with your product idea. It records a brief, creates the scaffold, implements the features, translates the UI, and checks the app. Terminal-only scaffolding:

```bash
npm run ext:create -- reading-helper --name "Reading Helper"
npm run check -- reading-helper
```

The scaffold includes popup/settings, a minimal worker, deterministic product icons, seven themes, and seven UI languages. It contains no previous product’s domain code. The AI adds optional surfaces and permissions only when required by the brief. Generated geometric icons are a starting point for product branding.

## Command reference

Jump to [extensions and releases](#extensions-and-releases), [Web Store materials](#web-store-materials), [themes](#themes), [UI languages](#ui-languages), or [development and maintenance](#development-and-maintenance). [Detailed arguments and examples](docs/commands.md) are also available.

`<extension>` is an app slug: `daily-vocab-flashcard`, `tabs-groups-pro`, `tabs-layout-pro`, `filter-branches`, or a new app you create. Angle brackets mark required arguments; square brackets mark optional arguments. Replace these placeholders when running a command.

Use the `/...` commands below in Cursor or Claude Code. Every workflow has a matching terminal command: `/ext:release tabs-layout-pro minor` becomes `npm run ext:release -- tabs-layout-pro minor`. Terminal creation generates a scaffold; AI skills additionally implement the brief. Web Store terminal helpers prepare seeds/briefs or capture/check files; AI skills finish the requested materials.

In Codex, use hyphenated skills for extension commands, such as `$ext-create`, `$ext-release`, and `$ext-webstore-description`. UI actions use `$ui-theme <action> <extension> [theme]` or `$ui-lang <action> <extension> [language-code]`.

### Extensions and releases

```text
/ext:create <extension> [product brief]          # Create and implement a new extension
/ext:release <extension> [patch|minor|major]     # Validate, version, build ZIP, commit and tag; default: patch
/ext:drop-version <extension>                   # Remove the latest local release commit, tag and ZIP; keep source commits
/ext:publish <extension>                        # Prepare descriptions, release a patch, upload ZIP and update the listing draft
/ext:changelog <extension>                      # Show current release notes and pending changes
```

The publish AI workflow refreshes English listing copy and saves it through the dashboard when authenticated browser control is available. The terminal command validates the copy and prepares a dashboard handoff; Google’s API uploads the ZIP only. Package upload success and pending description updates are reported separately.

Release commands require a clean monorepo. Releases stay local; publish additionally uploads the package to a draft without submitting it for review. See [release cleanup rules](docs/drop-version.md) and [draft upload setup](docs/webstore-publishing.md).

Useful terminal options:

```bash
npm run ext:create -- reading-helper --name "Reading Helper" # Set the scaffold's display name
npm run ext:drop-version -- tabs-layout-pro --preview        # Inspect the release removal without changing files
npm run ext:changelog -- tabs-layout-pro --all               # Show the full recorded changelog
npm run ext:publish -- tabs-layout-pro --setup               # Create the app's Web Store configuration template
npm run ext:publish -- tabs-layout-pro --preflight           # Check credentials and item status without releasing/uploading
npm run ext:publish -- tabs-layout-pro --resume              # Retry a pending upload using the same release ZIP
```

### Web Store materials

```text
/ext:webstore:description <extension>          # Draft English short and detailed store descriptions
/ext:webstore:icon <extension>                 # Create a 128×128 store icon
/ext:webstore:screenshots <extension>          # Capture real extension UI for the store listing
/ext:webstore:video <extension>                # Record a demo and prepare its storyboard/transcript
/ext:webstore:small-promo-tile <extension>     # Create a 440×280 promotional image
/ext:webstore:marquee-promo-tile <extension>   # Create a 1400×560 promotional image
/ext:webstore:homepage <extension>             # Build the extension's product landing page
/ext:webstore:official-page <extension>        # Build the shared publisher/brand page
/ext:webstore:support-page <extension>         # Build the extension's help and troubleshooting page
```

Outputs live in the app's `assets/chrome-web-store` directory, except the shared publisher page in `publisher/site`. Website/video hosting and transferring listing materials to the store are separate steps. See [asset workflows and requirements](docs/webstore-assets.md).

```bash
npm run ext:webstore:screenshots -- tabs-layout-pro --capture # Capture built UI with optional Playwright
npm run ext:webstore:video -- tabs-layout-pro --capture       # Record built UI with optional Playwright
npm run ext:webstore:description -- tabs-layout-pro --check   # Validate an existing deliverable; --check works for every asset type
```

### Themes

```text
/ui:theme:add <extension> <theme>        # Register a palette and add this app's translated theme labels
/ui:theme:remove <extension> <theme>     # Unregister the theme and remove this app's labels
/ui:theme:enable <extension> <theme>     # Show a registered theme in the selector
/ui:theme:disable <extension> <theme>    # Hide a theme while keeping its registration and labels
/ui:theme:review <extension> [theme]     # Inspect availability, labels and palette quality
```

### UI languages

```text
/ui:lang:add <extension> <language-code>       # Translate this app's messages and register the UI language
/ui:lang:remove <extension> <language-code>    # Unregister the language and delete this app's UI dictionary
/ui:lang:enable <extension> <language-code>    # Show a registered language in the selector
/ui:lang:disable <extension> <language-code>   # Hide a language while keeping its dictionary
/ui:lang:review <extension> [language-code]    # Inspect availability, completeness and translation quality
```

For theme/language commands, explicitly use `all` in place of `<extension>` to include every app and the starter. Dictionaries remain separate per app; vocabulary learning content is unaffected. System theme and English remain available as fallbacks. See [UI lifecycle behavior](docs/ui-workflows.md).

Terminal additions use a draft-and-apply workflow. The AI fills the draft with the palette/labels or complete translations before it is applied:

```bash
npm run ui:theme:add -- tabs-layout-pro sepia --prepare            # Prepare a theme draft
npm run ui:theme:add -- tabs-layout-pro sepia --file <draft.json>  # Apply the completed theme draft
npm run ui:lang:add -- tabs-groups-pro fr --label Français --prepare # Prepare a language draft with its native name
npm run ui:lang:add -- tabs-groups-pro fr --label Français --file <draft.json> # Apply the completed translations
```

### Development and maintenance

These commands run in a terminal from the repository root. Omitting `[extension]` checks/builds every app and the starter; `dev` requires one extension.

```bash
npm ci                             # Install workspace dependencies from the lockfile
npm run dev -- <extension>         # Start development for one extension
npm run build -- [extension]       # Build production files and verify manifest assets
npm run lint -- [extension]        # Run TypeScript checks
npm run test -- [extension]        # Run tooling tests and the selected app tests (or all projects)
npm run check -- [extension]       # Validate the workspace, then run TypeScript checks, tests and builds
npm run validate                  # Check catalogs, translations, versions, icons and command adapter drift
npm run sync:agents               # Regenerate Cursor and Claude command adapters from canonical skills
node tooling/browser-smoke.mjs    # Optional Chromium UI/persistence smoke test; requires builds and Playwright
```

Use `npm run check` for the full workspace or, for example, `npm run check -- tabs-layout-pro` for one app. Workflow instructions live in `.agents/skills`; the command registry is `tooling/commands.mjs`. No separate model API service is required for normal agent workflows.

See [architecture](docs/architecture.md), [migration provenance](docs/migration.json), and [Chrome acceptance checks](docs/chrome-acceptance.md) for product boundaries and verification.

## Optional browser smoke test

With Playwright installed in your environment, run `node tooling/browser-smoke.mjs` after building all projects. Set `PLAYWRIGHT_MODULE` to its module path and `PLAYWRIGHT_BROWSERS_PATH` if it is provided by an external runtime. The runner uses an isolated Chromium profile, checks every theme/language across two surfaces, and verifies restart persistence. It never uses your regular browser profile.
