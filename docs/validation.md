# Validation — 2026-11-29

- Original source HEADs and working-tree status match migration provenance; all imported source histories remain ancestors of the monorepo. Original branches and tags are retained under app-specific legacy namespaces.
- All 35 existing release ZIPs match the originals byte-for-byte. Git LFS object verification passes.
- Clean npm ci succeeded from the consolidated lockfile. Original per-app React, Vite, and Sass versions are retained; Vite deduplicates React within each app build.
- npm run check validates the catalog, adapters, TypeScript, tests, built manifests, and production builds for all three apps and the starter.
- A temporary fourth extension was created through the public CLI, checked, and loaded in isolated Chromium. It was removed after verification.
- Browser smoke tests covered all seven themes and UI languages across popup/settings, two-surface updates, System light/dark styling, worker responses for the starter/generated app, domain-preference preservation, and persistence after browser restart. There were no page errors.
- In a disposable full-workspace copy, an eighth test theme and an eighth UI language were applied through the public catalog tooling. Each app retained its own dictionary. All checks/builds and browser tests passed with the additions. Synthetic translation fixtures test propagation, not translation quality.
- Release tests use isolated Git/LFS repositories and cover version isolation, shared changelog notes, archive layout, failed builds, missing LFS, duplicate tags, rejected commits/tags, and edits during validation. No product release or remote push was performed.
- The bundled skill validator passed for all five canonical skills. Claude adapter drift is checked automatically.

Remaining manual acceptance: physical multi-monitor operations, upgrades of installed store products under their actual extension IDs, and command-menu discovery in each AI host. See chrome-acceptance.md. Real translations should receive language review before publication.

Run npm run check from the monorepo root. For optional browser automation, see the README and tooling/browser-smoke.mjs.
