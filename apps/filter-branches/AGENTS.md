# FilterBranches

Follow ../../AGENTS.md and ../../docs/architecture.md.

- Preserve the migrated product name, icons and version baseline 0.0.5. The original source and full Git history are retained under legacy and legacy/filter-branches/* refs.
- Filtering only changes visibility of rows in supported Bitbucket tables. Never delete branches/PRs, change the page title, or send usernames to a server.
- Use activeTab + scripting only when the user opens the popup. Do not restore automatic injection on all URLs or add host permissions without a product need.
- installFilter is serialized by chrome.scripting.executeScript. Keep runtime dependencies within that function. It must remain idempotent, retain the original display styles, handle missing avatars and malformed counts, preserve headers, and update dynamically loaded rows.
- DOM selectors reflect the original Bitbucket Server-style tables. Do not claim compatibility with every current Bitbucket interface without checking it.
- Theme/language preferences use this extension’s uiPreferences sync key. Filters are page-local and reset on page reload; popup reopening reuses the current page filter.
- App dictionaries are independent; translate every UI phrase in all registered languages. Do not add a store ID until the user supplies a real listing.
- Run npm run check -- filter-branches from the root. Legacy scripts are historical references; use root workflows for builds/releases.
