# Tabs Groups Pro — AI Guidelines

## Stack and structure
- Chrome Manifest V3 extension using React, TypeScript, Vite, CRXJS, and SCSS modules.
- `manifest.json`: identity, permissions, popup, options, service worker, icons, and commands.
- `src/background.ts`: persistent browser operations and message handlers.
- `src/popup/`: action popup; `src/options/`: settings page.
- `src/components/`: shared UI; `src/utils/`: reusable browser and domain logic.
- `src/data/defaultGroups.ts`: built-in rules; `src/matchTabToGroup.ts`: matching; `src/types.ts`: shared types.
- `public/`: static assets; `dist/`: generated unpacked extension; `releases/`: generated store ZIPs.

## Efficient workflow
- Search narrowly and read relevant files before editing; avoid scanning `dist/`, `releases/`, and binary assets.
- Reuse existing utilities, storage helpers, components, styles, and message patterns.
- Make the smallest complete change; avoid unrelated refactors and new dependencies.
- Use the typed `chrome` global and preserve strict TypeScript.
- Run `npm run lint` and `npm run build` after implementation changes.
- Load `dist/`, never the repository root, in `chrome://extensions`.
- Reload the extension after every build; remove/reload it if Chrome retains an old service worker.

## Extension constraints
- Popup code can terminate when the active tab/window changes. Put multi-step tab/window operations in the service worker and await a response.
- Toolbar popup and detached `?standalone=1` popup resolve browser windows differently; never treat the detached popup host as a normal target window.
- Manifest V3 workers restart: register listeners at module scope and persist durable state rather than relying on memory.
- Async `onMessage` handlers that use `sendResponse` must return `true`.
- Request only necessary manifest permissions. Update `manifest.json` when adding APIs, pages, commands, or assets.
- Reuse `utils/storage.ts` and `useStorageSync`; do not add another storage abstraction.
- Environment variables exposed to client code must use the `VITE_` prefix; document additions in `.env.example`.

## Storage and update UX
- Sync: `domainGroups`, `defaultGroupsEnabled`, `manualOverrides`, `popupSelectedTags`, `favorite_tabs`, `syncCode`.
- Local: `updateNotice`; the worker sets it and the `NEW` badge after an installed update, and popup dismissal clears both.
- Favorites migrate once from local to sync in `utils/storage.ts`.
- Install seeds only `domainGroups`, `defaultGroupsEnabled`, and `syncCode`. `domainGroups` stores versioned user changes, never full preset snapshots; use the shared storage helpers to resolve/write it. Preserve group/domain/tag removal lists and migrate legacy arrays without reseeding intentional deletions.

## Matching and grouping invariants
- The current manifest omits `tabs`, host permissions, and the native grouping shortcut. Preserve saved rules/favorites, but do not assume open-tab metadata exists. Redacted tabs belong in Unknown, never in a new-tab domain group; legacy automatic grouping must leave their Chrome groups intact.
- Manual group assignments are additive to automatic matches when URLs are available.
- Normal domains match exactly with only `www.` optional: `google.com` matches `www.google.com`, not `chrome.google.com`.
- Use `*.google.com` to match a root domain and all its subdomains.
- Path rules use URL substring matching; special new-tab rules match supported blank/internal URLs.
- Tags filter visible groups; they do not assign tabs or match page titles.
- `Favorite` and `Unknown` are synthetic groups; default preset behavior belongs in `defaultGroupsPolicy.ts`.
- Close All removes every other normal window and leaves one empty tab in the triggering window.

## Background contracts
- `group-tabs` / `organize-tabs`: organize the last focused normal window.
- `focus-group-in-window { groupId }`: move matching tabs into a focused window.
- `close-all-tabs { windowId }`: close all normal windows/tabs while preserving one replacement tab.
- Keep command names aligned with `manifest.json`; `organize-tabs` is currently a legacy code-only alias.

## Using this repository as a boilerplate
- Use `REQUEST.md` as the fill-in prompt when an AI agent is creating a new extension from this repository.
- Rename the package, manifest name/description, README heading, metadata, icon assets, and release ZIP prefix.
- Replace popup/options UIs while retaining their HTML and React entry-point pattern.
- Replace default groups and domain utilities when the new extension has different business logic.
- Add commands in `manifest.json` and handle them in `src/background.ts`.
- Build with `npm run build`, then load and manually test `dist/` in Chrome.
- Release scripts require a clean tree and create version commits, tags, and ZIP commits; use `package:build:patch|minor|major` deliberately.
- `package:tag:remove` rewrites local history with `git reset --hard`; never run it without explicit instruction.

## Commit messages
- Use `Fix: <imperative summary>`, `Improvement: <imperative summary>`, or `Chore: <imperative summary>`.
- Releases use `Release vX.Y.Z` and `Add release vX.Y.Z`.
- Example: `Fix: Match only exact domains and www variants`.
