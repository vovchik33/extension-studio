# Tabs Groups Pro — AI Guidelines

## Stack and structure
- Chrome Manifest V3 extension using React, TypeScript, Vite, CRXJS, and SCSS modules.
- `manifest.json`: identity, permissions, popup, options, service worker, icons, and commands.
- `src/background.ts`: persistent browser operations and message handlers.
- `src/popup/`: action popup; `src/options/`: settings page.
- `src/components/`: shared UI; `src/utils/`: reusable browser and domain logic.
- `src/data/defaultGroups.ts`: built-in rules; `src/types.ts`: shared types.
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
- Request only necessary manifest permissions. Update `manifest.json` when adding APIs, pages, commands, or assets.
- Persist settings with existing `chrome.storage.sync` helpers and react to external changes.
- Environment variables exposed to client code must use the `VITE_` prefix; document additions in `.env.example`.
- Manual group assignments are additive to automatic matches.
- Normal domains match exactly with only `www.` optional: `google.com` matches `www.google.com`, not `chrome.google.com`.
- Use `*.google.com` to match a root domain and all its subdomains.
- Close All removes every other normal window and leaves one empty tab in the triggering window.

## Using this repository as a boilerplate
- Rename the package, manifest name/description, README heading, metadata, icon assets, and release ZIP prefix.
- Replace popup/options UIs while retaining their HTML and React entry-point pattern.
- Replace default groups and domain utilities when the new extension has different business logic.
- Keep background listeners synchronous at registration; return `true` from message handlers that answer asynchronously.
- Add commands in `manifest.json` and handle them in `src/background.ts`.
- Build with `npm run build`, then load and manually test `dist/` in Chrome.
- Release scripts require a clean tree and create version commits, tags, and ZIP commits; use `package:build:patch|minor|major` deliberately.

## Commit messages
- Use `Fix: <imperative summary>`, `Improvement: <imperative summary>`, or `Chore: <imperative summary>`.
- Releases use `Release vX.Y.Z` and `Add release vX.Y.Z`.
- Example: `Fix: Match only exact domains and www variants`.
