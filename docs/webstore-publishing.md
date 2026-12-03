# Patch release and Web Store draft upload

ext:publish prepares current English store descriptions and creates a local patch release followed by package upload to an existing Web Store draft. The AI workflow also saves the description draft through the dashboard when authenticated browser control is available; the terminal command provides a validated handoff for that step. It never submits for review and never calls the store’s live-publish method. ext:release <extension> [patch|minor|major] remains local ZIP generation only.

## One-time setup

1. Create the first item in the Chrome Web Store Developer Dashboard. V2 cannot create a new item.
2. Run npm run ext:publish -- <slug> --setup. Fill apps/<slug>/webstore.json with the correct publisherId and itemId. These identifiers are not secrets. Example: docs/webstore-config.example.json.
3. Obtain credentials with https://www.googleapis.com/auth/chromewebstore scope for the account/publisher owning the item. In an ignored root .env, set either CWS_ACCESS_TOKEN or CWS_CLIENT_ID, CWS_CLIENT_SECRET and CWS_REFRESH_TOKEN. See .env.example. A suitably scoped service-account access token can also be supplied through CWS_ACCESS_TOKEN. Never use VITE_ names or paste secrets into chat.
4. Run npm run ext:publish -- <slug> --preflight. This authenticates and fetches item status without releasing or uploading.

The npm publish command loads .env only for this tooling process. Build-time client code must not read or expose these credentials. No credentials or real IDs are supplied by this setup workflow.

## Upload

Prepare or refresh assets/chrome-web-store/description.en.md from implemented behavior using ext-webstore-description, and validate it with npm run ext:webstore:description -- <slug> --check. The terminal publish command refuses missing or invalid text before creating a release. Commit the completed description with intended source changes, then run npm run ext:publish -- <slug>. After successful authentication/status checks, the command requires a clean monorepo, creates one patch release using the normal checks, verifies its ZIP against the tagged Git LFS object, and sends it to the V2 media upload URI. If processing is asynchronous, it polls status for up to 30 intervals. It returns success only when the upload succeeds.

A sanitized receipt under ignored .artifacts/webstore records the item, version, archive hash and upload state, never credentials. If an upload fails or remains processing, the next invocation resumes that release; --resume explicitly requests the same behavior and refuses when nothing is pending. No extra patch bump occurs. A network interruption can be ambiguous: inspect the Developer Dashboard if a retry reports a duplicate version. Do not erase a local release/tag or automatically create another release to hide an upload error.

## Description draft update

The V2 API has no method to edit store listing descriptions; a ZIP upload does not update the detailed description. Each upload prepares an ignored `.artifacts/webstore/<slug>-listing.json` containing the English short/detailed text, source SHA-256, item ID and release version. The upload receipt records a separate `listing.state: PENDING_DASHBOARD_UPDATE`; `state: SUCCEEDED` describes the package upload only.

Open the configured item in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole/), choose its English Store listing, paste the prepared short/detailed descriptions into their corresponding fields, and Save draft. Reopen the listing and verify the saved text. The agent does this when authenticated browser-control tools are available; otherwise it reports this step as pending and provides the prepared copy. Preserve other locales and fields. An item in review must wait until editing is allowed; do not cancel a review automatically. No review submission or live publishing is part of this workflow.

Local version commits remain after upload failure. The developer dashboard is the authority for the remote draft. Description saving happens through the dashboard step above. Marketing images, YouTube links, website URLs, domain verification, review submission and public availability remain separate. Setting up this command does not invoke it.

Official API references: [use the API](https://developer.chrome.com/docs/webstore/using-api), [upload](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/media/upload), [status](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/fetchStatus).
