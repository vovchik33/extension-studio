---
name: ext-publish
description: Create a patch release for one Extension Studio app and upload its ZIP to an existing Chrome Web Store draft. Never submits a review or publishes live.
---

# Extension Publish

Read root AGENTS.md, the selected app’s AGENTS.md, and docs/webstore-publishing.md. Resolve the app from the user request. An explicit invocation authorizes a local patch release and a Web Store draft upload; do not ask again for those actions. Merely implementing or discussing this command does not invoke it.

Check apps/<slug>/webstore.json and local credential availability without displaying token/secret values. If setup is missing, use `npm run ext:publish -- <slug> --setup` to create the non-secret configuration, explain how to fill the publisher/item IDs and local .env, and stop the upload until real configuration is supplied. New store items must be created once in the Developer Dashboard; never invent IDs or switch to the retired V1 API.

Use `npm run ext:publish -- <slug> --preflight` to verify authentication and the existing item without changing its draft. Require a clean tree for the actual command; never silently commit unfinished work. Then run `npm run ext:publish -- <slug>`. It creates the patch ZIP, commits/tags it locally, uploads only to the draft, and waits for processing. It never calls the store’s review/publish endpoint.

If the upload fails, keep the local release and report its version/ZIP plus the sanitized error. Rerun with `--resume`: the pending receipt reuses the same tagged bytes without a second bump. A timed-out processing upload must be resumed before starting another. Report a draft upload as successful only after the API reports success. Store descriptions, listing images/video links, site verification, review submission, and live publication remain separate operations.
