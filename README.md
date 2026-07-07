# Tabs Flow Pro — Chrome Extension

Organize Chrome tabs into separate windows by domain and keyword rules.

## Development

```bash
npm install
npm run dev
```

`npm run dev` runs Vite in **watch mode** and rebuilds the `dist/` folder on every change. No dev server or extra pages.

### Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `dist/` folder
5. After code changes, click the extension's **reload** button on `chrome://extensions` (or use an extension reloader)

### Production build

```bash
npm run build
```

## Project structure

```
manifest.json          # Extension manifest (processed by @crxjs/vite-plugin)
src/
  background.ts        # Service worker
  popup/               # Extension popup UI
  options/             # Options page
  data/defaultGroups.ts
public/                # Icons (copied to dist/)
dist/                  # Built extension — load this in Chrome
```

## Optional: cloud sync URL

Set `VITE_SYNC_URL` in a `.env` file to enable the `Ctrl+Shift+Y` cloud backup shortcut:

```
VITE_SYNC_URL=https://your-sync-server.example.com
```
