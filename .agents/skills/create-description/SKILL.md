---
name: create-description
description: Draft English Chrome Web Store listing text for one Extension Studio extension from implemented behavior. Excludes screenshots, artwork, and publishing.
---

# Create Description

Read the target app’s manifest, PRODUCT.md if present, README, relevant UI/worker code, and AGENTS.md. Distinguish implemented behavior from proposed features. Do not invent capabilities, privacy claims, testimonials, or performance guarantees.

Run `npm run create:description -- <slug>` to seed assets/chrome-web-store/description.en.md if absent; edit existing copy in place when requested. Write a clear English short description (maximum 132 characters) and a detailed listing describing the user problem, actual features, getting started, and relevant limitations. Align wording with the implemented product. Retain useful existing copy unless the user asks for a rewrite.

Run `npm run create:description -- <slug> --check`. Return the file path and any factual questions that could not be resolved from the app. This workflow does not alter manifest text, README, legal disclosures, screenshots, promotional artwork, versions, or store state unless separately requested.
