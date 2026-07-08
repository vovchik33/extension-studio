# Tabs Combiner Pro — Chrome Extension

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

**Important:** Always load the `dist/` folder, not the project root. The built service worker lives in `dist/` only.

#### Troubleshooting: `tabs.sendMessage` / `background.js` errors

If you see an error like:

```
Error in invocation of tabs.sendMessage(...): No matching signature
at listener (chrome-extension://.../background.js:9:15)
```

Chrome is almost certainly running an **old cached service worker** from before the Vite/React migration (when a separate `extension/background.js` existed). The current `src/background.ts` does not use `tabs.sendMessage`.

Fix:

1. Open `chrome://extensions`
2. **Remove** Tabs Combiner Pro completely (don't just reload)
3. Run `npm run build`
4. **Load unpacked** again and select the `dist/` folder
5. On the extension card, click **Service worker** → confirm no errors in the console

If the error persists, check that you don't have a second copy of the extension loaded from another folder.

### Production build

```bash
npm run build
```

### Task Buttons (Cursor / VS Code)

Run npm scripts from a button in the status bar using the [Task Buttons](https://marketplace.visualstudio.com/items?itemName=spencerwmiles.vscode-task-buttons) extension.

#### Install

**Extensions UI:** `Cmd+Shift+X` → search **Task Buttons** → Install

**Command line:**

```bash
cursor --install-extension spencerwmiles.vscode-task-buttons
```

Reload the window after install (`Cmd+Shift+P` → **Developer: Reload Window**).

#### Configure

This repo includes workspace config under `.vscode/`:

- **`.vscode/tasks.json`** — defines VS Code tasks (currently `build` → `npm run build`)
- **`.vscode/settings.json`** — maps tasks to status bar buttons via `VsCodeTaskButtons.tasks`

To add another script, add a task to `tasks.json` and a matching button in `settings.json`. The `"task"` value must match the task `"label"` exactly.

**`tasks.json` example:**

```json
{
  "label": "dev",
  "type": "npm",
  "script": "dev",
  "isBackground": true,
  "problemMatcher": [],
  "presentation": { "reveal": "always", "panel": "dedicated" }
}
```

**`settings.json` example:**

```json
{
  "label": "$(play) Dev",
  "task": "dev",
  "tooltip": "npm run dev"
}
```

Use `isBackground: true` for long-running watch tasks like `npm run dev`.

#### Use

1. Open this project folder in Cursor or VS Code
2. Look for the **Build** button in the bottom status bar
3. Click it to run `npm run build` — output appears in the integrated terminal

You can also run tasks from the Command Palette: **Tasks: Run Task**.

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
