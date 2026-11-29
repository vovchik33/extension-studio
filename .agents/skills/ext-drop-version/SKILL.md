---
name: ext-drop-version
description: Remove the latest unshared local generated release commit and tag for an Extension Studio app while preserving source commits.
---

# Drop a local version

Read root AGENTS.md and docs/drop-version.md. Resolve the extension from the user request. An explicit ext:drop-version invocation authorizes removal of that app’s latest local generated release commit/tag; configuring this command does not invoke it.

Run `npm run ext:drop-version -- <slug> --preview` first and inspect the plan. The command requires a clean branch with the current app release at HEAD, recognizes only generated release commits, checks that package/manifest changes are version-only, and refuses source changes or cached remote history. Imported legacy tags are not changed.

Then run `npm run ext:drop-version -- <slug>` within the user’s requested scope. It restores the previous metadata/version, removes the local ZIP and release tag, and moves only the current branch past the generated release commit. Feature commits, including legitimate Chore source commits, remain. Ref updates are atomic; failure restores transaction-owned files. Never substitute reset --hard, delete unrelated Chore commits, force-push, or silently rebase later feature commits.

Report the removed version/tag, kept source commit, restored version, and unchanged Web Store state. This local operation does not roll back a draft upload, review, live store version, or remote tag. If the release is shared or later commits exist, explain the exact refusal and leave history intact.
