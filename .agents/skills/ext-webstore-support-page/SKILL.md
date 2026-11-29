---
name: ext-webstore-support-page
description: Create or update the extension’s help and troubleshooting page for Extension Studio without inventing identity or deployment details.
---

# Extension Webstore Support Page

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. This command creates the extension’s help and troubleshooting page. Seed a local page with `npm run ext:webstore:support-page -- <slug>` when absent, then implement a finished responsive page from the actual product/brand requirements. Inspect existing pages before editing. Use truthful features, real assets, accessible navigation, and valid links. Read publisher/profile.json if supplied; ask for essential publisher/contact details that are not available, and never invent addresses or verified status.

The homepage belongs to the product; the official page is shared at publisher/site/index.html; support contains setup, permissions, FAQs, troubleshooting and actual contact routes. Product/support output is under the app’s assets/chrome-web-store/pages. Keep publisher and product information consistent.

Render and inspect desktop/mobile pages; run `npm run ext:webstore:support-page -- <slug> --check`. Return a usable local result. If the user explicitly requests hosting, use an available website-building/hosting workflow (Sites when available) and report the actual destination URL after deployment. Local HTML does not establish a public URL or verify ownership; the Web Store Official URL requires separate domain verification. Do not claim a domain is owned or verified merely because the page was generated.
