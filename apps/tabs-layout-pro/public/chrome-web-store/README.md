# Chrome Web Store images

Upload-ready PNG assets, checked against https://developer.chrome.com/docs/webstore/images.

- `1.png`: 1280 × 800 — current nine-layout popup with a neutral example workspace.
- `2.png`: 1280 × 800 — current Settings page, Light theme.
- `3.png`: 1280 × 800 — current Settings page, Dark theme.
- `small_promo_tile.png`: 440 × 280 — required promotional tile.
- `marquee_promo_tile.png`: 1400 × 560 — optional marquee promotional tile.
- `store_icon.png`: 128 × 128 — coral icon with 96 × 96 artwork and transparent padding.

Screenshots and promotional tiles are RGB PNGs without transparency. Screenshot canvases have square corners and full-bleed backgrounds. The promotional tiles avoid text so they work across UI languages.

The UI screenshots were captured from the extension's production build in isolated Chrome with deterministic browser/storage fixtures. Screenshot 1 places the real popup capture beside clearly labeled example workspace illustrations; the example content contains no personal browsing data. Screenshots 2 and 3 show the actual options page at a 1280 × 800 viewport. Regenerate captures when the UI changes.

These files are listing assets, not a release package. No store upload or publishing has been performed. Chrome Web Store reviews uploaded assets separately.
