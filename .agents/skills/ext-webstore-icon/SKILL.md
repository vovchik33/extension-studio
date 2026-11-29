---
name: ext-webstore-icon
description: Create or update Extension Studio store and extension icons using the actual product identity.
---

# Extension Webstore Icon

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. Run `npm run ext:webstore:icon -- <slug>` to prepare the asset brief if absent. Inspect existing artwork before editing it. Use the available image-generation/editing tool for raster artwork; follow an existing SVG/vector system when that is the requested source format. Keep recognizability at small sizes and assess light/dark backgrounds. Avoid generated UI or text-heavy marks.

Deliver a real 128x128 PNG at assets/chrome-web-store/store-icon.png with suitable artwork padding. If extension icons are requested too, export the manifest’s sizes into public/ and keep manifest icon paths aligned. Preserve existing files as candidate variants unless replacement was requested. Run `npm run ext:webstore:icon -- <slug> --check`; if the manifest/public assets changed, run the app check. Show the resulting icon and report exactly which assets were replaced. Do not release or upload implicitly.
