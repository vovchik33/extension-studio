---
name: ext-webstore-description
description: Draft English Chrome Web Store description text from implemented Extension Studio features, without changing store state.
---

# Extension Webstore Description

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. Inspect the manifest, PRODUCT.md if present, README, and relevant UI/worker behavior. Seed the output with `npm run ext:webstore:description -- <slug>` if absent; edit existing copy when requested. Write a short description of at most 132 characters and a detailed listing with real features, setup, and limitations. Do not invent capabilities, testimonials, privacy claims, or guarantees.

Save assets/chrome-web-store/description.en.md, run `npm run ext:webstore:description -- <slug> --check`, and return the file. Preparing local text does not update the live listing or upload it with the extension ZIP.
