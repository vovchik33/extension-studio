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

Ask the AI to use `create-extension` with your product idea. It records a brief, creates the scaffold, implements the features, translates the UI, and checks the app. Terminal-only scaffolding:

```bash
npm run create:extension -- reading-helper --name "Reading Helper"
npm run check -- reading-helper
```

The scaffold includes popup/settings, a minimal worker, deterministic product icons, seven themes, and seven UI languages. It contains no previous product’s domain code. The AI adds optional surfaces and permissions only when required by the brief. Generated geometric icons are a starting point for product branding.

## Reusable workflows

- Codex: `$create-extension`, `$release-extension`, `$add-theme`, `$add-language`, `$create-description`.
- Cursor / Claude Code: `/create-extension`, `/release-extension`, `/add-theme`, `/add-language`, `/create-description`.
- In any tool, plain language such as “Use add-language to add French everywhere” works when it can read the canonical skill file.

These workflows use local files and the active agent; they need no separate model API subscription. Skills live in `.agents/skills`; Claude adapters reference them rather than duplicating instructions. `npm run sync:agents` regenerates adapters; validation detects drift. Tool menus may need a new session to discover new skills.

```bash
npm run add:language -- fr --prepare
npm run add:theme -- sepia --prepare
npm run create:description -- tabs-layout-pro
npm run release:patch -- tabs-layout-pro
```

Language/theme preparation writes an ignored draft under `.artifacts`. The AI fills it, then applies it with `--file`. Incomplete dictionaries or labels cannot be registered. Each app owns its translations, even when a language is added everywhere. The vocabulary app’s learning languages and datasets are separate.

Release commands require a clean workspace, validate all apps, and create one local commit, an app-specific tag, and a Git LFS ZIP. They never push or upload. See [architecture](docs/architecture.md), [migration provenance](docs/migration.json), and [Chrome acceptance checks](docs/chrome-acceptance.md).

## Optional browser smoke test

With Playwright installed in your environment, run `node tooling/browser-smoke.mjs` after building all projects. Set `PLAYWRIGHT_MODULE` to its module path and `PLAYWRIGHT_BROWSERS_PATH` if it is provided by an external runtime. The runner uses an isolated Chromium profile, checks every theme/language across two surfaces, and verifies restart persistence. It never uses your regular browser profile.
