// Optional browser acceptance: build first and provide Playwright in the environment.
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ?? "playwright"
);
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, extname } from "node:path";
import assert from "node:assert/strict";
const base = resolve(fileURLToPath(new URL("../", import.meta.url)));
const output = resolve(base, "../../.artifacts/browser/filter-branches");
mkdirSync(output, { recursive: true });
const fixtures = {
  branches:
    '<title>Branches — Bitbucket</title><table id="branch-list"><tr><th>Branches</th></tr><tr><td class="user-avatar"><img alt="Alice"></td><td class="pull-request-list-trigger open">Feature A</td></tr><tr><td class="user-avatar"><img alt="Alice"></td><td class="pull-request-list-trigger merged">Feature B</td></tr><tr><td class="user-avatar"><img alt="Bob"></td><td>Feature C</td></tr></table>',
  prs: '<title>Pull Requests — Bitbucket</title><table class="pull-requests-table"><tr><th>Pull requests</th></tr><tr><td class="user-avatar"><img alt="Alice"></td><td class="count-column-value comments"><span title="12 comments">12</span></td></tr><tr><td class="user-avatar"><img alt="Alice"></td><td class="count-column-value comments"><span title="4 comments">4</span></td></tr><tr><td class="user-avatar"><img alt="Bob"></td><td>No comments</td></tr></table>',
  unrelated: "<title>Unrelated page</title><p>No Bitbucket table</p>",
};
const mime = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
};
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path.startsWith("/fixture/")) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(fixtures[path.split("/").pop()] ?? "");
    return;
  }
  const p = resolve(base, "dist", "." + path);
  if (
    !p.startsWith(base + "/dist/") ||
    !existsSync(p) ||
    !statSync(p).isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", mime[extname(p)] ?? "application/octet-stream");
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const until = async (fn, label) => {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw Error("Timed out: " + label);
};
let browser;
const errors = [];
try {
  browser = await chromium.launch({
    ...(process.env.CHROME_EXECUTABLE
      ? { executablePath: process.env.CHROME_EXECUTABLE }
      : {}),
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 800 },
  });
  const target = await context.newPage();
  await target.addInitScript(() => {
    globalThis.filterMessages = [];
    window.chrome = {
      runtime: {
        id: "fixture",
        onMessage: { addListener: (fn) => filterMessages.push(fn) },
      },
    };
  });
  await target.goto(origin + "/fixture/branches");
  const openUI = async (surface) => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.exposeFunction("filterInject", async (source) => [
      { result: await target.evaluate(`(${source})()`) },
    ]);
    await page.exposeFunction("filterSend", async (message) =>
      target.evaluate((request) => {
        let response;
        for (const listener of globalThis.filterMessages)
          listener(request, { id: "fixture" }, (value) => (response = value));
        return response;
      }, message),
    );
    await page.addInitScript(() => {
      const listeners = new Set();
      const event = {
        addListener: (fn) => listeners.add(fn),
        removeListener: (fn) => listeners.delete(fn),
      };
      const read = () =>
        JSON.parse(localStorage.getItem("mockChromeStorage") ?? "{}");
      const sync = {
        get: async (keys) => {
          const data = read();
          return typeof keys === "string" ? { [keys]: data[keys] } : data;
        },
        set: async (values) => {
          const data = read(),
            changes = {};
          for (const [k, v] of Object.entries(values))
            changes[k] = { oldValue: data[k], newValue: v };
          localStorage.setItem(
            "mockChromeStorage",
            JSON.stringify({ ...data, ...values }),
          );
          for (const fn of listeners) fn(changes, "sync");
        },
      };
      window.addEventListener("storage", (e) => {
        if (e.key !== "mockChromeStorage") return;
        const old = JSON.parse(e.oldValue ?? "{}"),
          next = JSON.parse(e.newValue ?? "{}"),
          changes = {};
        for (const k of Object.keys(next))
          changes[k] = { oldValue: old[k], newValue: next[k] };
        for (const fn of listeners) fn(changes, "sync");
      });
      window.chrome = {
        runtime: {
          getManifest: () => ({ version: "0.0.5" }),
          openOptionsPage: async () => {},
        },
        storage: { sync, onChanged: event },
        tabs: {
          query: async () => [{ id: 42 }],
          sendMessage: async (_id, message) => globalThis.filterSend(message),
        },
        scripting: {
          executeScript: async (options) =>
            globalThis.filterInject(options.func.toString()),
        },
      };
    });
    await page.goto(origin + `/src/${surface}/index.html`);
    await page
      .getByRole("heading", { name: "FilterBranches", exact: true })
      .waitFor();
    return page;
  };
  let popup = await openUI("popup");
  await popup.getByRole("radio", { name: /Alice/ }).waitFor();
  assert.ok((await popup.locator("body").innerText()).includes("Count: 2"));
  await popup.getByRole("searchbox").fill("aLi");
  await until(
    async () =>
      await target
        .locator("tr")
        .last()
        .evaluate((row) => row.style.display === "none"),
    "case-insensitive filter",
  );
  assert.equal(await target.title(), "Branches — Bitbucket");
  assert.equal(await target.locator("th").isVisible(), true);
  await popup.close();
  popup = await openUI("popup");
  await until(
    async () => (await popup.getByRole("searchbox").inputValue()) === "aLi",
    "reopen keeps page query",
  );
  await target.evaluate(() => {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "user-avatar";
    const image = document.createElement("img");
    image.alt = "Carol";
    cell.append(image);
    row.append(cell);
    document.querySelector("#branch-list").append(row);
  });
  await until(
    async () =>
      await target
        .locator("tr")
        .last()
        .evaluate((row) => row.style.display === "none"),
    "observer filters inserted rows",
  );
  await popup.getByRole("button", { name: "Clear", exact: true }).click();
  await until(
    async () =>
      await target
        .locator("tr")
        .last()
        .evaluate((row) => row.style.display === ""),
    "clear restores rows",
  );
  await until(
    async () => (await popup.locator("body").innerText()).includes("Carol"),
    "polling refreshes users",
  );
  await popup.screenshot({
    path: resolve(output, "popup.png"),
    fullPage: true,
  });
  const options = await openUI("options");
  const catalog = JSON.parse(
    readFileSync(base + "/src/ui.config.json", "utf8"),
  );
  for (const language of catalog.languages) {
    await options.evaluate(async (language) => {
      const data = await chrome.storage.sync.get("uiPreferences");
      await chrome.storage.sync.set({
        uiPreferences: { ...data.uiPreferences, language },
      });
    }, language);
    for (const page of [popup, options])
      await page.waitForFunction(
        (language) => document.documentElement.lang === language,
        language,
      );
    const dictionary = JSON.parse(
      readFileSync(`${base}/src/data/system/${language}.json`, "utf8"),
    );
    await options
      .getByRole("heading", { name: dictionary["about.heading"], exact: true })
      .waitFor();
  }
  for (const theme of catalog.themes) {
    await options.evaluate(async (theme) => {
      const data = await chrome.storage.sync.get("uiPreferences");
      await chrome.storage.sync.set({
        uiPreferences: { ...data.uiPreferences, theme },
      });
    }, theme);
    for (const page of [popup, options])
      await page.waitForFunction(
        (theme) => document.documentElement.dataset.theme === theme,
        theme,
      );
  }
  assert.equal(await options.getByRole("link").count(), 3);
  await options.screenshot({
    path: resolve(output, "options.png"),
    fullPage: true,
  });
  // Restore English for behavior checks and keep a non-default theme to verify persistence.
  await options.evaluate(async () =>
    chrome.storage.sync.set({
      uiPreferences: { language: "en", theme: "ocean" },
    }),
  );
  await popup.waitForFunction(() => document.documentElement.lang === "en");
  await popup.close();
  await target.goto(origin + "/fixture/prs");
  popup = await openUI("popup");
  await until(
    async () =>
      (await popup.locator("body").innerText()).includes(
        "Average comments per PR: 8.0",
      ),
    "comment average",
  );
  await popup.getByRole("radio", { name: /Bob/ }).check();
  await until(
    async () =>
      await target
        .locator("tr")
        .nth(1)
        .evaluate((row) => row.style.display === "none"),
    "PR user filter",
  );
  await popup.close();
  await target.reload();
  popup = await openUI("popup");
  await until(
    async () => (await popup.getByRole("searchbox").inputValue()) === "",
    "reload clears page filter",
  );
  await popup.close();
  await target.goto(origin + "/fixture/unrelated");
  popup = await openUI("popup");
  await popup
    .getByText(
      "Open a Bitbucket branches or pull requests page with a supported table layout.",
      { exact: true },
    )
    .waitFor();
  assert.equal(await target.title(), "Unrelated page");
  await options.close();
  const reopened = await openUI("options");
  assert.equal(
    await reopened.locator("html").getAttribute("data-theme"),
    "ocean",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Built popup and options passed: serialized injection, branches/PR filtering, statistics, title/header preservation, dynamic rows, popup reopen/reload, unsupported pages, 7 themes/languages, cross-surface preferences and settings persistence. Chrome APIs bridged to isolated fixtures; no live account accessed.",
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
