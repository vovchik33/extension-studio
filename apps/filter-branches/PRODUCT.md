# FilterBranches migration

Migrate the existing Bitbucket helper into Extension Studio. Preserve its name, 0.0.5 version, icon artwork, full history, old ZIP archives, username filtering, branch status counts, PR counts and average comments.

Surfaces: toolbar popup and options/About page. Use React, strict TypeScript, shared SCSS/theme tokens, seven UI themes and seven UI languages. No side panel or keyboard command is required.

Filtering is page-local DOM presentation; no Bitbucket API, credentials, backend, server writes or branch deletion. Match usernames case-insensitively. Count only loaded rows. Preserve table headers and original styles, survive newly inserted rows and avoid duplicate injection. Retain the current page filter across popup reopen; reset explicitly or on reload. Keep theme/language preferences in extension-local Chrome sync storage.

Permission modernization: activeTab and scripting provide temporary access following a popup click, including self-hosted Bitbucket. Storage supports UI preferences. Remove the old blanket host access, static all-site content script and tabs permission.

The supported DOM contracts remain #branch-list and .pull-requests-table with .user-avatar img alt usernames. Live compatibility with the user's deployed Bitbucket version requires a manual check.
