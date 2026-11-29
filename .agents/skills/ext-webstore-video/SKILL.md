---
name: ext-webstore-video
description: Record a real Extension Studio product demonstration and prepare its Chrome Web Store video materials.
---

# Extension Webstore Video

Read root AGENTS.md, the target app’s AGENTS.md, and docs/webstore-assets.md. Resolve the app and requested product/branding details from the user request and implemented source. Prepare the brief with `npm run ext:webstore:video -- <slug>`, build the app, and record using `npm run ext:webstore:video -- <slug> --capture` with Playwright or equivalent browser recording. The default recorder makes a basic UI-surface tour; for a feature demonstration, use an isolated profile and product-specific safe actions. Do not fabricate feature behavior or substitute still mockups for a claimed recording.

Deliver assets/chrome-web-store/video/demo.webm plus a concise storyboard and transcript/captions. Inspect the actual video. If a requested conversion/export tool is unavailable, report the concrete limitation and retain the usable recording.

Run `npm run ext:webstore:video -- <slug> --check`. The store listing uses a YouTube URL; record a user-provided or separately authorized uploaded URL in video/youtube-url.txt. A local WebM is not a published YouTube video. Uploading to YouTube, updating the listing, or publishing publicly requires the corresponding explicit request and available integration.
