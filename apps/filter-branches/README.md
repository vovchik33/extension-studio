# FilterBranches

Filter Bitbucket branches and pull requests by username, with per-user statistics. Migrated from the original FilterBranches 0.0.5 repository into Extension Studio.

```bash
npm run dev -- filter-branches
npm run check -- filter-branches
npm run build -- filter-branches
```

Run commands from the workspace root. In chrome://extensions enable Developer mode, choose Load unpacked and select apps/filter-branches/dist. A new unpacked path can produce a different development extension ID; this does not change an existing store listing.

## Use

1. Open a supported Bitbucket branches or pull requests table.
2. Click the extension icon. Temporary access is granted to that tab.
3. Type part of a username or choose a listed user. Clear or choose All users to restore rows.
4. Open Settings for theme, language, About and links to the other Studio products.

Branch statistics include open, merged, declined and unknown PR status. Pull-request statistics include counts and average comment counts. All totals cover loaded table rows, not server-wide totals or unloaded pages. The popup refreshes every four seconds; a page observer also reapplies the active filter when rows are added. Filters are remembered only in that live page, including reopening the popup; reload resets them. Only UI preferences are stored and synced.

The classic Bitbucket table selectors are preserved. Modern Bitbucket Cloud/Data Center DOM layouts may differ; use the manual acceptance steps in MIGRATION.md before relying on a deployed site. Unrelated or restricted pages show an explanation. The extension leaves the page title and repository data unchanged and does not upload usernames or use Bitbucket credentials.

## Migration and release

Original history is merged without squashing. Legacy source lives in legacy/src; original ZIP bytes are retained in releases through Git LFS. Editor/OS files and expanded old build folders are excluded from the current app. Their imported history remains available. Never run archived legacy build/cleanup scripts; use root commands.

The workspace app keeps version 0.0.5. No release or store item was created by migration. Use npm run ext:release -- filter-branches patch when a release is requested. Publishing requires a real Web Store item ID and publisher configuration. See the root README for all commands.

## Optional browser acceptance

After building, run npm run test:browser --workspace filter-branches with Playwright available. Set PLAYWRIGHT_MODULE to its module path and optionally CHROME_EXECUTABLE to a Chromium executable. The runner serves local synthetic Bitbucket tables and bridges Chrome APIs in an isolated browser context; it verifies the built UI and serialized filter, without using your regular browser profile or live Bitbucket account. Screenshots are saved under the ignored root .artifacts/browser/filter-branches directory. Real toolbar permission activation and compatibility with your deployed Bitbucket remain manual checks.
