import {
  mkdtempSync,
  rmSync,
  mkdirSync,
  existsSync,
  renameSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, app, json } from "./lib.mjs";

export async function captureWebstore(
  name,
  {
    root = ROOT,
    video = false,
    playwrightModule = process.env.PLAYWRIGHT_MODULE ?? "playwright",
    browserOptions = {},
  } = {},
) {
  const { chromium } = await import(playwrightModule);
  const project = app(root, name),
    dist = join(project.path, "dist");
  if (!existsSync(join(dist, "manifest.json")))
    throw Error("Build the extension before capturing it.");
  const manifest = json(join(dist, "manifest.json")),
    base = join(project.path, "assets/chrome-web-store"),
    folder = join(base, video ? "video" : "screenshots");
  const surfaces = [
    ["popup", manifest.action?.default_popup],
    ["options", manifest.options_page],
    ["sidepanel", manifest.side_panel?.default_path],
  ]
    .filter(([, path]) => path)
    .slice(0, 5);
  const destinations = video
    ? [join(folder, "demo.webm")]
    : surfaces.map(([surface], index) =>
        join(folder, `${index + 1}-${surface}.png`),
      );
  if (destinations.some((path) => existsSync(path)))
    throw Error(
      "Capture outputs already exist. Preserve them or explicitly remove them before replacement.",
    );
  if (!surfaces.length)
    throw Error(
      "This extension has no standalone UI surface; provide an app-specific browser capture scenario.",
    );
  const profile = mkdtempSync(join(tmpdir(), "studio-capture-"));
  mkdirSync(folder, { recursive: true });
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: "chromium",
      headless: true,
      viewport: { width: 1280, height: 800 },
      ...(video
        ? { recordVideo: { dir: folder, size: { width: 1280, height: 800 } } }
        : {}),
      ignoreDefaultArgs: ["--disable-extensions"],
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
      ...browserOptions,
    });
    const worker =
        context.serviceWorkers()[0] ??
        (await context.waitForEvent("serviceworker", { timeout: 15000 })),
      origin = worker.url().split("/").slice(0, 3).join("/");
    const page = context.pages()[0] ?? (await context.newPage()),
      recording = page.video();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const [index, [surface, path]] of surfaces.entries()) {
      await page.goto(origin + "/" + path);
      await page.locator("h1").first().waitFor();
      if (video) await page.waitForTimeout(3500);
      else
        await page.screenshot({
          path: destinations[index],
          type: "png",
          omitBackground: false,
        });
    }
    if (errors.length)
      throw Error("Extension page errors during capture: " + errors.join("; "));
    await page.close();
    if (video) {
      await recording.saveAs(destinations[0]);
      const transient = await recording.path();
      if (transient !== destinations[0]) rmSync(transient, { force: true });
    }
    console.log(
      `Captured real ${video ? "video" : "screenshots"} for ${name} in ${folder}`,
    );
    return destinations;
  } finally {
    await context?.close();
    rmSync(profile, { recursive: true, force: true });
  }
}
