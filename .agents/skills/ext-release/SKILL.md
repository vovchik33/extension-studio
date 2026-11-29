---
name: ext-release
description: Create a local patch, minor, or major release for one Extension Studio app. Use only for a user-requested release, not routine implementation or publishing.
---

# Extension Release

Read root AGENTS.md and docs/architecture.md. Resolve the selected app and bump (patch/minor/major) from the user request; default to patch when no increment is supplied. An explicit release request authorizes the local version commit, app-specific tag, and ZIP; do not ask for the same authorization again.

Inspect git status and the app’s current version. If the tree is dirty, report the files and stop release execution; never silently commit someone’s unfinished work. Complete separately authorized implementation work first.

Run `npm run ext:release -- <slug> <bump>` from the root. This validates all projects, builds the candidate, checks archive identity and LFS, and creates one local commit/tag. Never invoke archived app release scripts, force tags, reset history, or overwrite old archives. If validation fails, fix within authorized scope or report the concrete failure; do not bypass checks.

Verify the tag, clean tree, app version, changelog, and archive root. Report version, tag, ZIP path, and remaining Chrome/store steps. The generated ZIP is ready for a separate store upload; releasing alone never uploads it. Pushes and Web Store uploads require an explicit request for those actions.
