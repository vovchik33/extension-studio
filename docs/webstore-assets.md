# Web Store assets and pages

The ext:webstore commands create local, reviewable deliverables. Scripts prepare briefs, capture actual UI, or validate files. AI skills finish product-specific copy, artwork, and pages. Preparing a brief alone is not asset generation. Listing assets live outside public/ so new marketing material is not bundled into extension ZIPs.

## Outputs

- description: assets/chrome-web-store/description.en.md; short text up to 132 characters plus a detailed listing grounded in implemented behavior.
- icon: assets/chrome-web-store/store-icon.png, 128x128 PNG. Assess visual weight and transparent padding; manifest icon variants live in public/ only when requested.
- screenshots: screenshots/ under that asset directory; one to five real 1280x800 (or 640x400) opaque PNG/JPEG captures.
- video: video/demo.webm, a storyboard/transcript, and optional video/youtube-url.txt. The listing accepts a YouTube URL; recording locally does not upload to YouTube.
- small-promo-tile: small-promo-tile.png, 440x280, opaque.
- marquee-promo-tile: marquee-promo-tile.png, 1400x560, opaque.
- homepage: product landing page under assets/chrome-web-store/pages/homepage/.
- official-page: publisher/brand page shared at publisher/site/index.html.
- support-page: help and troubleshooting under assets/chrome-web-store/pages/support/.

## Workflow

Use the matching AI skill for complete asset creation. Terminal image/video commands without --capture or --check prepare a brief; copy/page commands prepare a seed for the AI to finish. Never report these seeds as finished marketing materials.

Screenshots and video must use built production UI with deterministic sample data in an isolated browser profile. The capture command uses optional Playwright (set PLAYWRIGHT_MODULE and PLAYWRIGHT_BROWSERS_PATH for an external runtime); it does not touch the regular browser profile. Capture outputs are refused if they already exist. Default video capture is a basic navigation tour; meaningful feature demonstrations require the appropriate product scenario.

Use image generation/editing for new raster promotional artwork and inspect references before editing. Screenshots must not be AI-generated. Use exact export sizes, opaque screenshot/promo files, and readable brand artwork. Check final files with --check, inspect them visually, and preserve existing versions unless replacement was requested.

For pages, build a responsive, accessible local result first. Hosting is a separate action when requested. Use actual publisher identity and support contacts; never invent ownership, testimonials, or guarantees. The Official URL in a listing must be verified through the publisher’s domain-ownership process.

The publish workflow prepares/validates the English description and includes a dashboard-save step when browser control is available, otherwise reporting it as pending. The current Web Store V2 API uploads extension packages; this tooling does not promise automated edits to descriptions, images, video URLs, or homepage/support fields. Transfer those materials through the Developer Dashboard unless a separately verified integration supports the exact operation.

Primary requirements: [images](https://developer.chrome.com/docs/webstore/images), [listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing). Recheck these official requirements when preparing a real store submission.
