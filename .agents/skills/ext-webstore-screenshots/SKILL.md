---
name: ext-webstore-screenshots
description: Capture one to five upload-ready Chrome Web Store screenshots from a built Extension Studio app in an isolated browser profile.
---

# Extension Webstore Screenshots

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. Run the selected app’s build, then use `npm run ext:webstore:screenshots -- <slug> --capture` with Playwright available (or equivalent browser tooling). The default capture covers popup/options/side panel when configured. Existing captures are never overwritten automatically; preserve earlier outputs or replace only when requested.

Use actual rendered extension UI with safe deterministic sample data. Capture meaningful product states; do not use generated or reconstructed UI, personal browsing data, or unimplemented features. Target 1280x800 opaque PNG/JPEG, up to five images. Optional framing and truthful captions must not obscure or fabricate the UI. Save under assets/chrome-web-store/screenshots/ and inspect every image at full resolution.

Run `npm run ext:webstore:screenshots -- <slug> --check`. Return the final files and distinguish captures actually made from any blocked manual steps. Never claim screenshots exist after only preparing a brief. No listing upload is included.
