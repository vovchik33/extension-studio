# FilterBranches acceptance

The original repository remains at /Volumes/STGSSD2TB/__DEVELOPMENT__/VKV_JIRA/bitbucket-extension. migration.json records its head, dirty snapshot, legacy history location and SHA-256 hashes of all preserved ZIPs. Root docs/migration.json records the import. The original dirty files were mode changes; the expanded 0.0.5 build was untracked.

Automated checks cover branch/PR scanning, filtering, headers, counts, malformed/missing DOM fields, dynamic rows, display restoration, safe message handling, idempotent serialized injection, preference initialization, dictionaries and the production build. Browser acceptance uses isolated fixtures; it does not access the user's logged-in Bitbucket.

On the actual Bitbucket installation:

1. Open a branches list, click FilterBranches, type mixed-case text, select a user and clear it. Check counts against the currently loaded rows.
2. Check open, merged, declined and unknown badges on representative rows.
3. Repeat on the pull requests page. Check average comments, including zero and missing counts.
4. Load another page of rows or navigate within the site while filtered. Clear and confirm original row styles and the unchanged page title.
5. Close/reopen the popup, then reload the tab. Page-local selection should survive the former and reset on the latter.
6. Switch theme/language between popup and settings. Restart the extension worker and confirm preferences persist.
7. Check keyboard navigation, long translations and empty tables. Try an unrelated and a chrome:// page; no repository operation should run.

A different table DOM requires an app-specific selector adapter. Do not widen site permissions to compensate for a selector mismatch.
