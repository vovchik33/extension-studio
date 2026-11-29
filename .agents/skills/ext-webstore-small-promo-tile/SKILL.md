---
name: ext-webstore-small-promo-tile
description: Create an upload-ready small-promo-tile for an Extension Studio app using its implemented product identity.
---

# Extension Webstore Small Promo Tile

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. Prepare the brief with `npm run ext:webstore:small-promo-tile -- <slug>` if absent. Inspect existing brand assets. Use the available image-generation/editing tool for requested raster artwork, with the actual product identity and truthful capabilities. These tiles are global rather than per-locale; avoid unnecessary text, unsupported claims, and misleading browser UI.

Produce a composition at exactly 440x280 pixels as an opaque PNG or JPEG; do not stretch a different tile. Save assets/chrome-web-store/small-promo-tile.png (convert/export using the environment’s supported asset tools when necessary). Preserve previous artwork as a variant unless replacement was requested. Inspect the final asset and run `npm run ext:webstore:small-promo-tile -- <slug> --check`. Show the result and return the file. No release or listing upload is included.
