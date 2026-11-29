import ts from "typescript";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { after } from "node:test";
const directory = await mkdtemp(join(tmpdir(), "tabs-layout-tests-"));
after(() => rm(directory, { recursive: true, force: true }));
const cache = new Map();
async function moduleUrl(url) {
  if (cache.has(url.href)) return cache.get(url.href);
  let text = await readFile(url, "utf8");
  if (text.includes("import.meta.glob")) {
    const { readdir } = await import("node:fs/promises");
    const files = (await readdir(new URL("./", url))).filter(f => f.endsWith(".json"));
    const entries = await Promise.all(files.map(async f => [f.slice(0, -5), JSON.parse(await readFile(new URL(f, url), "utf8"))]));
    text = `import {createTranslator} from "@extensions/core"; export const dictionaries=${JSON.stringify(Object.fromEntries(entries))}; export const translate=(language:string)=>createTranslator(language,dictionaries);`;
  }
  let js = url.pathname.endsWith(".json")
    ? "export default " + text
    : ts.transpileModule(text, {
        fileName: url.pathname,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText;
  for (const match of [
    ...js.matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g),
  ]) {
    let dependency = new URL(match[1], url);
    if (!/\.(ts|json)$/.test(dependency.pathname))
      dependency = new URL(dependency.href + ".ts");
    js = js.replaceAll(
      JSON.stringify(match[1]),
      JSON.stringify(await moduleUrl(dependency)),
    );
  }
  js=js.replaceAll(JSON.stringify("@extensions/core"),JSON.stringify(import.meta.resolve("@extensions/core")));
  const output = join(
    directory,
    relative(
      fileURLToPath(new URL("../src/", import.meta.url)),
      fileURLToPath(url),
    ) + ".mjs",
  );
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, js);
  const result = pathToFileURL(output).href;
  cache.set(url.href, result);
  return result;
}
export async function source(path, fresh = false) {
  const url = await moduleUrl(new URL("../src/" + path, import.meta.url));
  return import(fresh ? url + "?run=" + Math.random() : url);
}
export const event = () => ({
  listeners: [],
  addListener(fn) {
    this.listeners.push(fn);
  },
  removeListener(fn) {
    this.listeners = this.listeners.filter((f) => f !== fn);
  },
});
export function mockChrome(settings, localData = {}) {
  const changed = event();
  const data = { layoutSettings: structuredClone(settings) };
  const local = structuredClone(localData);
  const updated = [];
  let failWrite = false,
    failWindow = false;
  const displays = [
    {
      id: "left",
      name: "Left",
      bounds: { left: -1200, top: 0, width: 1200, height: 900 },
      workArea: { left: -1200, top: 0, width: 1200, height: 860 },
    },
    {
      id: "primary",
      isPrimary: true,
      bounds: { left: 0, top: 0, width: 1200, height: 900 },
      workArea: { left: 0, top: 0, width: 1200, height: 860 },
    },
  ];
  const windows = [
    {
      id: 1,
      type: "normal",
      state: "maximized",
      left: -1200,
      top: 0,
      width: 600,
      height: 860,
    },
    {
      id: 2,
      type: "normal",
      state: "normal",
      left: -600,
      top: 0,
      width: 600,
      height: 860,
    },
    {
      id: 3,
      type: "normal",
      state: "normal",
      left: -600,
      top: 20,
      width: 600,
      height: 860,
    },
    {
      id: 4,
      type: "normal",
      state: "normal",
      left: 0,
      top: 0,
      width: 1200,
      height: 860,
    },
    { id: 5, type: "popup", left: -1200, top: 0, width: 400, height: 600 },
  ];
  function area(values) {
    return {
      get(keys, callback) {
        const result =
          typeof keys === "string"
            ? { [keys]: values[keys] }
            : { ...keys, ...structuredClone(values) };
        if (callback) queueMicrotask(() => callback(result));
        else return Promise.resolve(result);
      },
      set(value, callback) {
        if (failWrite) {
          if (callback)
            queueMicrotask(() => {
              chrome.runtime.lastError = { message: "write failed" };
              callback();
              delete chrome.runtime.lastError;
            });
          else return Promise.reject(Error("write failed"));
          return;
        }
        const changes = {};
        for (const [key, next] of Object.entries(value)) {
          changes[key] = { oldValue: values[key], newValue: next };
          values[key] = structuredClone(next);
        }
        queueMicrotask(() => {
          changed.listeners.forEach((fn) =>
            fn(changes, values === data ? "sync" : "local"),
          );
          callback?.();
        });
        return callback ? undefined : Promise.resolve();
      },
    };
  }
  const runtime = {
    id: "test",
    onMessage: event(),
    onInstalled: event(),
    getManifest: () => ({ version: "0.0.3" }),
  };
  globalThis.chrome = {
    runtime,
    storage: { sync: area(data), local: area(local), onChanged: changed },
    commands: { onCommand: event() },
    action: { async setBadgeText() {}, async setBadgeBackgroundColor() {} },
    system: {
      display: {
        async getInfo() {
          return displays;
        },
      },
    },
    windows: {
      async getLastFocused() {
        return windows[0];
      },
      async getAll({ windowTypes }) {
        return windows.filter((w) => windowTypes.includes(w.type));
      },
      async update(id, patch) {
        if (failWindow) throw Error("window closed");
        updated.push({ id, ...patch });
        return { ...windows.find((w) => w.id === id), ...patch };
      },
    },
  };
  return {
    data,
    windows,
    displays,
    updated,
    failWrite: (value) => (failWrite = value),
    failWindow: (value) => (failWindow = value),
    message(body) {
      return new Promise((resolve) => {
        const keep = runtime.onMessage.listeners[0](
          body,
          { id: "test" },
          resolve,
        );
        if (keep !== true) resolve(undefined);
      });
    },
  };
}
