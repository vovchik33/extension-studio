# AI Request: Create an Extension from This Boilerplate

Copy this request into Cursor, Copilot, Claude, Gemini, or another coding agent after cloning this repository. Replace every `<placeholder>` before running it.

## Request

Create a production-ready Chrome Manifest V3 extension from this boilerplate.

### Product requirements

- Extension name: `<extension name>`
- Package/repository slug: `<extension-slug>`
- Short description: `<single-sentence description>`
- Primary user problem: `<problem to solve>`
- Core features:
  - `<feature 1>`
  - `<feature 2>`
  - `<feature 3>`
- Popup behavior: `<describe popup UI and actions>`
- Options behavior: `<describe settings, or "remove options page">`
- Background behavior: `<describe browser operations, or "none">`
- Required Chrome permissions: `<permissions, or "determine the minimum required">`
- Keyboard commands: `<commands, or "none">`
- Persistent data: `<settings/data and whether each should sync>`
- Environment variables or external APIs: `<variables/APIs, or "none">`
- Extension icon style: `<colors, symbol, and visual style>`
- Chrome Web Store image requirements: `<screenshots and promotional artwork to create>`
- Release archive policy: `<keep, migrate, or remove existing release ZIPs>`
- Release version: `<for example 0.1.0>`

### Instructions

1. Read `AGENTS.md` first and follow it as the canonical project guidance.
2. Read `README.md` for architecture, development, testing, packaging, and publishing workflows.
3. Inspect only files relevant to this request; do not scan generated `dist/`, release ZIPs, or binary store assets unless creating or replacing requested visuals.
4. Preserve the reusable stack unless a requirement explicitly needs a change:
   - Chrome Manifest V3
   - React and strict TypeScript
   - Vite with `@crxjs/vite-plugin`
   - SCSS modules and shared design tokens
   - Popup/options HTML → `main.tsx` → React component entry pattern
   - Service-worker messaging for multi-step browser operations
5. Remove or replace Tabs Groups Pro–specific behavior that the new product does not need:
   - Default tab groups and domain matching
   - Favorites, Unknown group, tags, and manual overrides
   - Tab grouping, merge, focus, and Close All actions
   - Group settings and backup/restore
   - Cloud synchronization contract and commands
6. Update all project identity:
   - `package.json` and `package-lock.json`
   - `manifest.json`
   - README title and product description
   - `scripts/package-utils.mjs` release ZIP prefix
   - Icons and Chrome Web Store artwork
   - `.env.example`, metadata, AI instructions, and release documentation
7. Replace all extension images under `public/`:
   - Create matching `public/icon16.png`, `public/icon48.png`, and `public/icon128.png`.
   - Keep `manifest.json` icon paths aligned with those files.
   - Replace old screenshots and promotional images in `public/chrome-web-store/`.
   - Capture store screenshots from the finished extension UI, not from the old boilerplate.
   - Create consistent small promotional and marquee artwork when required for publication.
   - Remove obsolete branding and unused image files instead of shipping boilerplate artwork.
8. Handle the `releases/` directory deliberately:
   - It contains generated Chrome Web Store ZIP packages, not source code.
   - Existing `tabs-groups-pro_*.zip` and legacy archives belong to the original product and should not be copied into a new product's release history.
   - Release ZIP files are tracked with Git LFS through `.gitattributes`.
   - Generate new archives only with `npm run package:build:patch|minor|major`.
   - Ensure `scripts/package-utils.mjs` uses the new product slug before packaging.
   - A valid archive contains the files inside `dist/` at its root, including `manifest.json`; it must not contain the `dist/` directory itself.
   - Do not inspect, modify, commit, rebuild, or delete release archives unless the request explicitly authorizes release work.
9. Request only the minimum Chrome permissions. Explain why each permission is required.
10. Keep background listeners registered synchronously at module scope. Do not rely on in-memory service-worker state.
11. Put durable state in the appropriate storage area:
   - `chrome.storage.sync` for small user settings that should follow the user
   - `chrome.storage.local` for device-specific, temporary, or larger data
12. Put operations that may close/change the active tab or window in the service worker. Return `true` from asynchronous message handlers using `sendResponse`.
13. Preserve the detached-popup and post-update-notification patterns only if useful to the new product; otherwise remove them completely, including related styles, types, storage keys, and handlers.
14. Do not retain unused code, permissions, commands, assets, environment variables, or dependencies.
15. Add concise comments only where Chrome lifecycle behavior or a non-obvious decision requires explanation.
16. Do not create commits, tags, release ZIPs, publish changes, or run destructive release scripts unless explicitly requested.

### Required verification

Before finishing:

1. Run `npm install` if dependencies or package metadata changed.
2. Run `npm run lint`.
3. Run `npm run build`.
4. Confirm `dist/manifest.json` contains the intended name, version, permissions, entry points, and commands.
5. Confirm no old Tabs Groups Pro names or app-specific storage keys remain unless intentionally reused.
6. Confirm no secrets are committed and every required `VITE_*` variable appears safely in `.env.example`.
7. Confirm the built manifest resolves every icon and that `public/chrome-web-store/` contains only current-product store artwork.
8. If release work was requested, inspect the generated ZIP file list and confirm it contains only the built extension with `manifest.json` at the archive root.
9. Provide manual Chrome test steps for:
   - Fresh installation
   - Popup and options surfaces
   - Background/service-worker behavior
   - Permissions and commands
   - Storage persistence
   - Upgrade behavior

### Completion report

Return:

- What was implemented
- Architecture and important design decisions
- Files added, changed, and removed
- Permissions and their justification
- Storage keys and data location
- Environment setup
- Verification results
- Remaining manual steps, including icons, store assets, privacy disclosures, and publication

Do not report completion while lint or build errors remain.
