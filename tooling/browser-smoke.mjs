// Optional acceptance runner: provide Playwright via PLAYWRIGHT_MODULE or install it locally.
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { ROOT, projects, json, writeJson } from "./lib.mjs";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ?? "playwright"
);
const all = projects(ROOT),
  catalog = json(join(ROOT, "packages/core/src/catalog.json"));
const profile = mkdtempSync(join(tmpdir(), "studio-chrome-"));
const output = join(ROOT, ".artifacts/browser");
mkdirSync(output, { recursive: true });
const options = {
  channel: "chromium",
  headless: true,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: [
    `--disable-extensions-except=${all.map((p) => join(p.path, "dist")).join(",")}`,
    `--load-extension=${all.map((p) => join(p.path, "dist")).join(",")}`,
  ],
};
let context;
const errors = [],
  results = [];
try {
  context = await chromium.launchPersistentContext(profile, options);
  const workers = new Map();
  for (let attempt = 0; attempt < 100 && workers.size < all.length; attempt++) {
    for (const worker of context.serviceWorkers())
      try {
        workers.set(
          await worker.evaluate(() => chrome.runtime.getManifest().name),
          worker.url().split("/").slice(0, 3).join("/"),
        );
      } catch {}
    if (workers.size < all.length)
      await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(
    workers.size,
    all.length,
    "Every built extension must register its service worker",
  );
  for (const project of all) {
    const manifest = json(join(project.path, "manifest.json")),
      origin = workers.get(manifest.name);
    assert.ok(origin, project.slug);
    const popup = await context.newPage(),
      settings = await context.newPage();
    for (const page of [popup, settings])
      page.on("pageerror", (error) =>
        errors.push(project.slug + ": " + error.message),
      );
    await settings.goto(origin + "/src/options/index.html");
    await settings.locator("h1").waitFor();
    const vocabulary = project.slug === "daily-vocab-flashcard",
      key = vocabulary ? "preferences" : "uiPreferences",
      languageKey = vocabulary ? "uiLanguage" : "language";
    const defaults = vocabulary
      ? (await import(pathToFileURL(join(project.path, "src/config.ts")).href))
          .defaultPreferences
      : {};
    await settings.evaluate(
      async ({ key, defaults }) => {
        const data = await chrome.storage.sync.get(key);
        await chrome.storage.sync.set({
          [key]: { ...defaults, ...data[key], theme: "system" },
        });
      },
      { key, defaults },
    );
    await popup.goto(origin + "/src/popup/index.html");
    await popup.locator("h1").waitFor();
    const before = await settings.evaluate(
      async (key) => (await chrome.storage.sync.get(key))[key],
      key,
    );
    for (const theme of catalog.themes) {
      await settings.evaluate(
        async ({ key, theme }) => {
          const data = await chrome.storage.sync.get(key);
          await chrome.storage.sync.set({ [key]: { ...data[key], theme } });
        },
        { key, theme },
      );
      for (const page of [popup, settings])
        await page.waitForFunction(
          (theme) => document.documentElement.dataset.theme === theme,
          theme,
        );
    }
    for (const language of Object.keys(catalog.languages)) {
      await settings.evaluate(
        async ({ key, languageKey, language }) => {
          const data = await chrome.storage.sync.get(key);
          await chrome.storage.sync.set({
            [key]: { ...data[key], [languageKey]: language },
          });
        },
        { key, languageKey, language },
      );
      for (const page of [popup, settings])
        await page.waitForFunction(
          (language) => document.documentElement.lang === language,
          language,
        );
      assert.ok((await settings.locator("body").innerText()).trim());
    }
    // Exercise the real controlled selector and persist its update from a user event.
    if (!vocabulary) {
      const selectors = settings.locator("select");
      const themeSelect = selectors
        .filter({ has: settings.locator('option[value="ocean"]') })
        .first();
      await themeSelect.selectOption("ocean");
      await popup.waitForFunction(
        () => document.documentElement.dataset.theme === "ocean",
      );
    }
    await settings.evaluate(
      async ({ key, languageKey }) => {
        const data = await chrome.storage.sync.get(key);
        await chrome.storage.sync.set({
          [key]: { ...data[key], theme: "system", [languageKey]: "en" },
        });
      },
      { key, languageKey },
    );
    for (const page of [popup, settings])
      await page.waitForFunction(
        () =>
          document.documentElement.dataset.theme === "system" &&
          document.documentElement.lang === "en",
      );
    const after = await settings.evaluate(
      async (key) => (await chrome.storage.sync.get(key))[key],
      key,
    );
    for (const name of Object.keys(before).filter(
      (k) => k !== "theme" && k !== languageKey,
    ))
      assert.deepEqual(
        after[name],
        before[name],
        project.slug + " preserved " + name,
      );
    await settings.emulateMedia({ colorScheme: "dark" });
    assert.match(
      await settings.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      ),
      /dark/,
    );
    await settings.emulateMedia({ colorScheme: "light" });
    assert.match(
      await settings.evaluate(
        () => getComputedStyle(document.documentElement).colorScheme,
      ),
      /light/,
    );
    await settings.setViewportSize({ width: 420, height: 800 });
    await settings.screenshot({
      path: join(output, project.slug + ".png"),
      fullPage: true,
    });
    if (project.slug === "template" || project.slug === "studio-smoke-test") {
      const response = await settings.evaluate(() =>
        chrome.runtime.sendMessage({ type: "studio:ping" }),
      );
      assert.equal(response.version, "0.1.0");
      assert.equal(response.ok, true);
    }
    results.push({
      app: project.slug,
      themes: catalog.themes.length,
      languages: Object.keys(catalog.languages).length,
      worker: true,
      crossSurface: true,
      domainPreferencesPreserved: true,
    });
    console.log("Browser passed:", project.slug);
    await popup.close();
    await settings.close();
  }
  await context.close();
  context = await chromium.launchPersistentContext(profile, options);
  for (const project of all) {
    const manifest = json(join(project.path, "manifest.json")),
      origin = workers.get(manifest.name),
      page = await context.newPage();
    await page.goto(origin + "/src/options/index.html");
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.theme === "system" &&
        document.documentElement.lang === "en",
    );
    await page.close();
  }
  assert.deepEqual(errors, [], "Extension pages should not throw");
  writeJson(join(output, "results.json"), {
    browser: "Chromium",
    projects: results,
    restartPersistence: true,
    pageErrors: errors,
  });
  console.log("Browser restart persistence passed for every project.");
} finally {
  await context?.close();
  rmSync(profile, { recursive: true, force: true });
}
