# Tabs Groups Pro — Chrome Extension Boilerplate

A production-ready Chrome Manifest V3 extension built with React, TypeScript, Vite, CRXJS, and SCSS modules. The current package manages tabs by ID without the `tabs` permission or host access. Open-tab URLs, titles, and favicons are unavailable, so automatic domain grouping and adding favorites from open tabs are unavailable. Existing saved favorites can still be reopened. Domain rules remain stored for backup and compatibility. The repository can also be reused as a starting point for other extensions.

## Prerequisites

- Current Node.js LTS and npm
- Google Chrome or another Chromium browser
- Git
- The `zip` command for release packaging
- Git LFS if release ZIP files will remain tracked
- A Chrome Web Store developer account for publishing

## Start a new extension from this boilerplate

For an AI-assisted setup, fill in and submit the reusable prompt in [`REQUEST.md`](REQUEST.md).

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
├── src/sidepanel/
│   ├── index.html
│   └── main.tsx                   Persistent sidebar using the shared Popup UI
├── src/options/
│   ├── index.html
│   ├── main.tsx                   React mount point
│   ├── Options.tsx                Settings and backup/restore UI
│   └── Options.module.scss
├── src/components/                Shared React components
├── src/hooks/                     Chrome storage synchronization hooks
├── src/data/                      Built-in extension data
├── src/utils/                     Browser, storage, grouping, and tag logic
├── src/styles/_tokens.scss        Shared SCSS design tokens
├── src/matchTabToGroup.ts         Domain, path, and new-tab matching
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

### Popup and sidebar

The same React interface is available in two surfaces:

- The toolbar popup stays 400px wide and grows naturally with its content up to 600px. Only the groups list scrolls at that limit; its fading scroll indicator overlays the list without taking any width.
- **Open in sidebar**, to the left of Settings, opens Chrome's built-in side panel in the current browser window and closes the toolbar popup after the panel opens successfully. Opening it requires a user click; failures are shown in the current interface.
- `src/sidepanel/index.html` loads the shared React interface in sidebar mode, fills the panel's height, and supports widths down to 280px. Its header, filters, and footer stay fixed while the groups list scrolls.
- The arrow button opens a separate 400×600 window. It is hidden in that window. The sidebar button stays beside it, with Settings on the right; the sidebar button is highlighted and disabled in the sidebar.
- Active-tab queries use the interface's containing browser window, or the last focused normal browser window for a separate window. The persistent sidebar refreshes its active-tab actions on tab activation and navigation.
- Chrome 116 or later is required to open the sidebar programmatically. The manifest declares `sidePanel` and the sidebar entry point.

Group actions that move tabs into separate browser windows remain available.

### Permission-free tab metadata behavior

- The manifest requests neither `tabs` nor replacement host/optional permissions.
- Tabs with hidden metadata appear under **Unknown** as **Tab ID**. Switching, closing, moving, merging windows, and Close All use tab IDs and remain available.
- The popup, sidebar, and detached view explain the limitation and disable adding a tab to favorites or a domain group when its URL is unavailable.
- Saved favorites remain intact and can be reopened or removed. Without URL access, an already-open favorite cannot be recognized and reopening it may create another tab.
- Domain rules and URL-based manual assignments are preserved, but cannot classify tabs whose URLs Chrome hides. A missing URL is never treated as a blank/new-tab match.
- The native grouping shortcut is removed. Legacy grouping messages leave tabs with hidden URLs and their existing Chrome groups untouched.

### Background messages and commands

`src/background.ts` registers listeners at module startup. Its message contract is:

- `group-tabs` or legacy alias `organize-tabs` → organize tabs into Chrome tab groups.
- `focus-group-in-window` with `groupId` → move that group's tabs into a focused window.
- `close-all-tabs` with `windowId` → preserve the triggering window with one empty tab and remove every other normal window.

Manifest commands:

- The previous `group-tabs` shortcut is no longer declared because this package cannot read the URLs needed for domain grouping.
- `sync-cloud` (`Ctrl+Shift+Y`, `MacCtrl+Shift+Y`) posts `domainGroups` to `${VITE_SYNC_URL}/api/sync/backup` when both the URL and `syncCode` exist.

The `organize-tabs` alias exists in code for compatibility but is not declared in `manifest.json`.

### Data and storage

Synced settings:

- `domainGroups` — versioned changes only: custom groups (`added`), per-preset domain/tag additions and removals plus edited fields (`changed`), and deleted preset IDs (`removed`). Built-in definitions remain in the extension bundle and are reconstructed on read.
- `defaultGroupsEnabled` — whether built-in fields are visible and effective.
- `manualOverrides` — exact tab URL to one or more manually selected group IDs.
- `popupSelectedTags` — persisted group-filter selection.
- `favorite_tabs` — favorite links; legacy local data is migrated to sync once.
- `syncCode` — identifier used by optional cloud backup.

Local-only state:

- `updateNotice` — previous/current version for the post-update banner.

On installation/update, `src/background.ts` migrates legacy full group arrays to compact changes. Untouched presets produce an empty changes record; intentionally empty group lists remain deleted. Missing presets from the older nine-group set are preserved as deletions, while newly shipped categories become available automatically. Existing names, colors, active flags, custom domains/tags, favorites, and unrelated settings are preserved. It seeds only `domainGroups`, `defaultGroupsEnabled`, and `syncCode`. `src/hooks/useStorageSync.ts` and explicit storage listeners synchronize open UI surfaces.

On an installed update, the service worker stores `updateNotice` locally and shows a `NEW` action badge. Dismissing the popup banner clears both. This reports an update after Chrome installs it; it does not provide immediate notification when a Web Store release is first published.

## Tabs Groups Pro behavior

The retained matching utilities below apply only when URL metadata is supplied; the current manifest does not request access to open-tab URLs. Replace these rules when using the repository as a different extension.

### Matching and tags

- A normal domain matches the exact hostname, with only `www.` treated as optional.
- `google.com` matches `google.com` and `www.google.com`, but not `chrome.google.com`.
- `*.google.com` matches the root domain and all subdomains.
- A rule containing a path, such as `google.com/travel`, uses URL substring matching.
- New-tab-like rules containing `newtab`, `new-tab`, `blank`, or `empty` match supported empty/internal new-tab URLs.
- Tags do not assign tabs and do not match page titles. They filter which groups are displayed and considered by group operations.

### Presets, manual assignments, and special groups

- `src/data/defaultGroups.ts` defines presets.
- `src/utils/defaultGroupsPolicy.ts` controls their effective fields.
- With **Use Default Groups** enabled, complete preset domains and tags are used.
- With it disabled, unchanged presets are hidden and only user-added `customDomains` and `customTags` remain effective.
- Manual assignments are additive to automatic matching. Adding a tab records its exact URL in `manualOverrides` and adds its hostname to the selected group.
- Removing the final manual assignment uses the `"none"` sentinel and removes the hostname from that group.
- Manual overrides pointing to groups hidden by the current tag filter are ignored in the visible popup assignment.
- `Favorite` and `Unknown` are synthetic groups from `src/utils/specialGroups.ts`, not persisted standard groups.
- `Unknown` contains unmatched web tabs and eligible internal/empty tabs.

### Window operations

- **Focus group** moves matching tabs into a separate focused normal window.
- **Merge Tabs** moves tabs from other windows into the target browser window.
- **Close All** creates one inactive replacement tab in the triggering window, removes all other normal windows, removes the old tabs, then activates the replacement.
- Multi-step operations must remain in the service worker when changing the active tab/window could destroy the toolbar popup.

### Options backup and restore

- Backup downloads `{ domainGroups }` and can optionally include `favoriteTabs`.
- Backups contain complete, self-contained records for the resolved groups. Deleted groups and removed domains/tags stay absent; backup/restore never resurrects them.
- Restore accepts that object or a raw group array.
- Restore does not restore `manualOverrides`, `defaultGroupsEnabled`, `popupSelectedTags`, or `syncCode`.
- Restored group records keep `id`, `name`, `domains`, `tags`, `active`, and `color`; preset customization metadata is reconstructed by later edits rather than imported.
- **Reset to Defaults** restores preset groups and enables **Use Default Groups**.

## Development patterns

### Add a new extension feature

1. Add shared types to `src/types.ts`.
2. Put reusable logic in `src/utils/`.
3. Add UI to the popup, options page, or a new manifest entry point.
4. Put multi-step browser operations in `src/background.ts`.
5. Add the minimum required permission or command to `manifest.json`.
6. Register background listeners synchronously at module startup.
7. Return `true` from message listeners that call `sendResponse` asynchronously.
8. Subscribe/unsubscribe Chrome listeners inside React effects and clear timers in effect cleanup.
9. Use shared storage helpers and `useStorageSync` instead of adding another storage pattern.
10. Run `npm run lint` and `npm run build`.
11. Reload `dist/` and manually test install, popup, options, background behavior, and persistence.

### Reusable boilerplate versus app-specific code

Keep when starting another extension:

- Manifest V3, Vite, CRXJS, strict TypeScript, React entry points, and SCSS-module setup.
- Popup/options HTML → `main.tsx` → React component structure.
- `useStorageSync`, popup-to-worker messaging, sidebar, and post-update badge patterns.
- Environment, build, packaging, Git LFS, AI instructions, and editor tasks.

Replace or remove when business requirements differ:

- Default tab groups and matching logic.
- Favorite/Unknown groups, manual overrides, tag filtering, and tab organization.
- Group editor, backup format, cloud sync contract, and Chrome tab-group color mapping.
- Chrome Web Store screenshots, promotional assets, metadata, names, icons, and release ZIP prefix.

### Chrome extension development notes

- Request the narrowest permissions possible; permission changes require manifest review and may require updated Web Store disclosures.
- Vite copies `public/` into `dist/`; reference public assets by their built root path.
- Never depend on in-memory service-worker state. Manifest V3 workers suspend and restart.
- Persist durable worker state in `chrome.storage`; register listeners at top level on every worker start.
- Catch Chrome API failures where tabs or windows may disappear between query and mutation.
- Keep popup rendering fast and avoid long work before first paint.
- Remove every Chrome event listener and timer created by a React effect.
- External resources such as the Google Fonts used by popup/options pages introduce network and offline dependencies.
- Do not edit or commit generated `dist/` output. Release ZIPs under `releases/` are tracked through Git LFS.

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

- `package:build:*` uses `npm version --no-git-tag-version`, then creates its own tag.
- A major release archive is named `tabs-groups-pro_v<major>.0.0.zip`.
- `package:rebuild` deletes and recreates the latest local tag around a `Rebuild release vX.Y.Z` archive commit.
- `package:tag:remove` deletes the latest tag and uses `git reset --hard` to remove local release commits. Use it only to undo an unpublished local release.
- Release ZIP files are tracked through Git LFS according to `.gitattributes`.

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
