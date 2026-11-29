---
name: ext-changelog
description: Show the current recorded changelog and unreleased commits for one Extension Studio app without modifying files.
---

# Extension Changelog

Read the target app’s package version and invoke `npm run ext:changelog -- <slug>`. This displays the entry for the current version plus relevant unreleased app/shared commits. Use `--all` only when the user wants the entire recorded history.

Summarize the requested entry accurately, link to apps/<slug>/CHANGELOG.md when present, and distinguish recorded release notes from unreleased commits. Missing entries should be reported honestly; do not create a changelog, bump a version, or run a release to satisfy a read-only request.
