# Drop a local generated version

```bash
npm run ext:drop-version -- tabs-layout-pro --preview
npm run ext:drop-version -- tabs-layout-pro
```

This removes the selected app’s current local release tag and the generated release commit at HEAD. It restores package/manifest/root-lockfile versions and the preceding changelog, removes that release ZIP and generated build, and keeps the preceding source commit. Future releases use a Chore: Release <app> v<version> commit; the prior Release <app> v<version> form is also recognized.

Only release-generated paths are eligible. Package and manifest changes must be version-only; lockfile changes must affect only that app’s version. A genuine source Chore commit is retained. Dirty trees, later commits, mixed feature/release commits, and releases reachable from cached remote refs are refused. Imported legacy tags/branches are never rewritten.

Branch and tag changes use a single conditional Git ref transaction. If it fails, the operation restores its files/index without reset --hard. Feature files and unrelated commits are not altered. Reflogs retain recovery information.

This is local history cleanup. It does not delete a remote tag, force-push, or undo a Web Store draft/review/live release. Matching upload receipts are retained as DROPPED_LOCALLY with their previous upload state, so they are not silently reused as an active local release. Reconcile any existing store draft before reusing a dropped version number.
