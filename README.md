# Tabs Groups Pro — Chrome Extension Boilerplate

A production-ready Chrome Manifest V3 extension built with React, TypeScript, Vite, CRXJS, and SCSS modules. The current app organizes tabs by domain and tags, while the repository can also be reused as a starting point for other extensions.

## Prerequisites

- Current Node.js LTS and npm
- Google Chrome or another Chromium browser
- Git
- The `zip` command for release packaging
- Git LFS if release ZIP files will remain tracked
- A Chrome Web Store developer account for publishing

## Start a new extension from this boilerplate

```bash
git clone <repository-url> my-extension
cd my-extension
rm -rf .git
git init
npm install
cp .env.example .env
```

Then customize:

1. Change `name`, `version`, and other package data in `package.json`.
2. Change the extension name, description, permissions, commands, icons, and entry points in `manifest.json`.
3. Change the release ZIP prefix in `scripts/package-utils.mjs`.
4. Replace the icons and store artwork in `public/`.
5. Replace the popup and options interfaces in `src/popup/` and `src/options/`.
6. Replace default data and business logic in `src/data/`, `src/utils/`, and `src/matchTabToGroup.ts`.
7. Update this README, `AGENTS.md`, `.env.example`, and optional `metadata.json`.
8. Install dependencies and verify the clean template:

```bash
npm run lint
npm run build
```

Commit the initialized project only after the name, manifest, icons, and release ZIP prefix have been changed.

## Install and run locally

Install dependencies:

```bash
npm install
```

Create local environment settings:

```bash
cp .env.example .env
```

Start the watch build:

```bash
npm run dev
```

`npm run dev` runs `vite build --watch`. It continuously rebuilds `dist/`; it does not start a web server or provide hot module replacement.

### Load the extension in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this repository's `dist/` directory, not the repository root.
5. Pin the extension from Chrome's Extensions menu if desired.

After a source change:

1. Wait for the watch build to finish.
2. Click **Reload** on the extension card at `chrome://extensions`.
3. Reopen the popup or options page.

Manifest and service-worker changes always require an extension reload. If Chrome retains stale code, remove the unpacked extension, run `npm run build`, and load `dist/` again. Use the **Service worker** link on the extension card to inspect background errors.

## Commands

```bash
npm run dev                    # Watch source files and rebuild dist/
npm run lint                   # Strict TypeScript check (tsc --noEmit)
npm run build                  # Clean production build into dist/
npm run clean                  # Delete dist/
npm run package:build:patch    # Patch release: commits, tag, build, ZIP
npm run package:build:minor    # Minor release: commits, tag, build, ZIP
npm run package:build:major    # Major release: commits, tag, build, ZIP
npm run package:rebuild        # Rebuild the latest tagged release archive
npm run package:versions       # List local release tags
npm run package:tag:remove     # Destructively undo the latest local release
```

## Architecture

```text
manifest.json
├── src/background.ts              Manifest V3 service worker
├── src/popup/
│   ├── index.html
│   ├── main.tsx                   React mount point
│   ├── Popup.tsx                  Primary extension UI
│   └── Popup.module.scss
├── src/options/
│   ├── index.html
│   ├── main.tsx                   React mount point
│   ├── Options.tsx                Settings and backup/restore UI
│   └── Options.module.scss
├── src/components/                Shared React components
├── src/hooks/                     Chrome storage synchronization hooks
├── src/data/                      Built-in extension data
├── src/utils/                     Browser, storage, grouping, and tag logic
├── src/config.ts                  Build-time environment configuration
├── src/types.ts                   Shared TypeScript types
├── public/                        Icons and Chrome Web Store artwork
├── scripts/                       Versioning and release packaging
├── dist/                          Generated unpacked extension
└── releases/                      Generated Chrome Web Store ZIP archives
```

### Runtime boundaries

- `src/popup/` is short-lived. Chrome can destroy it when the active tab or window changes.
- `src/background.ts` owns multi-step tab/window operations, install initialization, keyboard commands, and asynchronous message handlers.
- `src/options/` manages persistent settings and local backup/restore.
- UI surfaces use `chrome.runtime.sendMessage` for operations that must continue after the popup closes.
- Asynchronous `chrome.runtime.onMessage` handlers must return `true` so `sendResponse` remains valid.

### Data and storage

Settings use `chrome.storage.sync`. Important keys include:

- `domainGroups`
- `defaultGroupsEnabled`
- `manualOverrides`
- `popupSelectedTags`
- `favorite_tabs`
- `syncCode`

`src/background.ts` seeds required defaults on first installation. `src/hooks/useStorageSync.ts` and storage listeners keep open UI surfaces synchronized.

### Add a new extension feature

1. Add shared types to `src/types.ts`.
2. Put reusable logic in `src/utils/`.
3. Add UI to the popup, options page, or a new manifest entry point.
4. Put multi-step browser operations in `src/background.ts`.
5. Add the minimum required permission or command to `manifest.json`.
6. Register background listeners synchronously at module startup.
7. Run `npm run lint` and `npm run build`.
8. Reload `dist/` and manually test install, popup, options, background behavior, and persistence.

## Environment variables

Vite exposes only variables prefixed with `VITE_`. Values are embedded at build time, so rebuild after changing `.env`.

```dotenv
VITE_SYNC_URL=https://your-sync-server.example.com
```

`VITE_SYNC_URL` enables the optional cloud backup endpoint used by the `sync-cloud` command. Leave it empty if the cloned extension does not need cloud synchronization.

Never commit `.env` or credentials. Keep safe placeholders in `.env.example`.

## Build and test

Run the full local verification:

```bash
npm run lint
npm run build
```

The build empties and recreates `dist/`. Test the generated extension rather than source HTML directly.

Before publishing, manually verify:

- Fresh installation and default storage initialization
- Popup and options page rendering
- Every requested permission and keyboard command
- Service-worker actions after the popup closes
- Settings persistence after extension reload
- Upgrade behavior from the previous published version
- No errors in popup, options, or service-worker consoles

## Create a release package

Release scripts require a clean Git working tree:

```bash
git status
npm run lint
npm run package:build:patch
```

Replace `patch` with `minor` or `major` when appropriate. The script:

1. Bumps the version.
2. Synchronizes versions in `package.json`, `package-lock.json`, and `manifest.json`.
3. Creates `Release vX.Y.Z`.
4. Creates Git tag `vX.Y.Z`.
5. Builds `dist/`.
6. Creates a ZIP from the contents of `dist/`.
7. Stores it under `releases/`.
8. Creates `Add release vX.Y.Z`.

The generated ZIP is ready for Chrome Web Store upload. Push both commits and the tag when the release is accepted:

```bash
git push
git push --tags
```

`package:rebuild` rewrites the latest local tag around a rebuilt archive. `package:tag:remove` uses a hard reset to remove release commits and must only be used when intentionally undoing an unpublished local release.

## Publish to the Chrome Web Store

### First publication

1. Create and pay for a Chrome Web Store developer account.
2. Open the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/).
3. Create a new item.
4. Upload the ZIP from `releases/`.
5. Complete the store listing, category, language, screenshots, promotional images, privacy disclosures, permissions justification, and distribution settings.
6. Save the draft and resolve all dashboard warnings.
7. Submit the item for review.

### Publish an update

1. Commit all application changes.
2. Run the appropriate `package:build:*` command.
3. Open the existing item in the Developer Dashboard.
4. Upload the newly generated ZIP on the **Package** page.
5. Update listing or privacy information when behavior or permissions changed.
6. Submit the update for review.
7. After approval, push the release commits and tag if they were not already pushed.

Chrome rejects updates whose `manifest.json` version is not greater than the published version. Do not upload `dist/` directly; upload the generated ZIP containing the files inside `dist/`.

## AI agent compatibility

Project guidance is centralized in `AGENTS.md`. Tool-specific files direct supported agents to that source instead of duplicating rules:

- Cursor: `.cursor/rules/project-guidelines.mdc`
- GitHub Copilot: `.github/copilot-instructions.md`
- Claude Code: `CLAUDE.md`
- Gemini CLI: `GEMINI.md`
- Other agents: start with `AGENTS.md`, then use this README for operational details

Keep durable architecture and coding rules in `AGENTS.md`. Keep setup, usage, and publishing procedures in `README.md`. The adapter files should remain short so instructions do not drift or consume unnecessary context.

## Optional Cursor / VS Code build button

The repository includes `.vscode/tasks.json` and `.vscode/settings.json`. Install the [Task Buttons](https://marketplace.visualstudio.com/items?itemName=spencerwmiles.vscode-task-buttons) extension to run **Build** from the status bar. This integration is optional; all workflows work through npm scripts.

## Reuse checklist

- [ ] New repository and Git remote
- [ ] Package name and version
- [ ] Manifest identity, permissions, commands, and entry points
- [ ] Release ZIP prefix
- [ ] Icons and store artwork
- [ ] Popup and options UI
- [ ] Background handlers and business logic
- [ ] Storage keys and install defaults
- [ ] Environment variables and `.env.example`
- [ ] README, `AGENTS.md`, and metadata
- [ ] Lint and production build
- [ ] Unpacked Chrome test
- [ ] Store listing, privacy disclosures, and release ZIP
