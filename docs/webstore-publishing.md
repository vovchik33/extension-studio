# Patch release and Web Store draft upload

ext:publish deliberately means a local patch release followed by package upload to an existing Web Store draft. It never submits for review and never calls the store’s live-publish method. ext:release <extension> [patch|minor|major] remains local ZIP generation only.

## One-time setup

1. Create the first item in the Chrome Web Store Developer Dashboard. V2 cannot create a new item.
2. Run npm run ext:publish -- <slug> --setup. Fill apps/<slug>/webstore.json with the correct publisherId and itemId. These identifiers are not secrets. Example: docs/webstore-config.example.json.
3. Obtain credentials with https://www.googleapis.com/auth/chromewebstore scope for the account/publisher owning the item. In an ignored root .env, set either CWS_ACCESS_TOKEN or CWS_CLIENT_ID, CWS_CLIENT_SECRET and CWS_REFRESH_TOKEN. See .env.example. A suitably scoped service-account access token can also be supplied through CWS_ACCESS_TOKEN. Never use VITE_ names or paste secrets into chat.
4. Run npm run ext:publish -- <slug> --preflight. This authenticates and fetches item status without releasing or uploading.

The npm publish command loads .env only for this tooling process. Build-time client code must not read or expose these credentials. No credentials or real IDs are supplied by this setup workflow.

## Upload

Commit intended source changes, then run npm run ext:publish -- <slug>. After successful authentication/status checks, the command requires a clean monorepo, creates one patch release using the normal checks, verifies its ZIP against the tagged Git LFS object, and sends it to the V2 media upload URI. If processing is asynchronous, it polls status for up to 30 intervals. It returns success only when the upload succeeds.

A sanitized receipt under ignored .artifacts/webstore records the item, version, archive hash and upload state, never credentials. If an upload fails or remains processing, the next invocation resumes that release; --resume explicitly requests the same behavior and refuses when nothing is pending. No extra patch bump occurs. A network interruption can be ambiguous: inspect the Developer Dashboard if a retry reports a duplicate version. Do not erase a local release/tag or automatically create another release to hide an upload error.

Local version commits remain after upload failure. The developer dashboard is the authority for the remote draft. Descriptions, marketing images, YouTube links, website URLs, domain verification, review submission and public availability are separate from this package-only upload. Setting up this command does not invoke it.

Official API references: [use the API](https://developer.chrome.com/docs/webstore/using-api), [upload](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/media/upload), [status](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/fetchStatus).
