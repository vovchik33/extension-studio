# Extension Studio

Three independent Chrome extensions, a shared design foundation, and a clean starter in one npm workspace.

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

## Reusable workflows

See [all command names and arguments](docs/commands.md). The extension workflows use `/ext:*`, while per-app UI management uses `/ui:theme:*` and `/ui:lang:*`. Portable Codex skills use hyphenated identifiers such as `$ext-create` and `$ui-theme`; command adapters provide the colon names in Cursor/Claude Code.

```bash
npm run ext:create -- reading-helper --name "Reading Helper"
npm run ext:release -- tabs-layout-pro
npm run ext:changelog -- tabs-layout-pro
npm run ext:webstore:description -- tabs-layout-pro
npm run ui:theme:disable -- tabs-layout-pro ocean
npm run ui:lang:add -- tabs-groups-pro fr --label Français --prepare
```

UI actions take the extension first and an item ID second; review may omit the ID. Disable retains data, remove unregisters from that app, and explicit all operations include the starter. Dictionaries remain separate per app; vocabulary learning content is unaffected. See [UI lifecycle behavior](docs/ui-workflows.md).

Releases default to patch (minor/major may be supplied after the extension). They create local commits/tags/ZIPs only. `/ext:drop-version` removes a verified latest local generated release while keeping source commits; see [local version cleanup](docs/drop-version.md). `/ext:publish` additionally uploads that patch ZIP to an existing Web Store draft, without submitting it for review. Configure publisher/item IDs and ignored local credentials before using it. See [draft upload setup](docs/webstore-publishing.md). This repository does not include account credentials and setting up the commands does not invoke a live upload.

Web Store commands cover descriptions, icons, real screenshots/video, promotional tiles, and product/publisher/support pages. Scripts prepare seeds/briefs or capture and validate actual files; the AI skills complete the product-specific deliverables. See [asset workflows](docs/webstore-assets.md).

All commands reference canonical skills in `.agents/skills`. Run `npm run sync:agents` to regenerate the thin Cursor/Claude adapters; validation detects drift. No separate model API service is required for normal agent workflows. [Architecture](docs/architecture.md), [migration provenance](docs/migration.json), and [Chrome acceptance checks](docs/chrome-acceptance.md) describe product boundaries and verification.

## Optional browser smoke test

With Playwright installed in your environment, run `node tooling/browser-smoke.mjs` after building all projects. Set `PLAYWRIGHT_MODULE` to its module path and `PLAYWRIGHT_BROWSERS_PATH` if it is provided by an external runtime. The runner uses an isolated Chromium profile, checks every theme/language across two surfaces, and verifies restart persistence. It never uses your regular browser profile.
