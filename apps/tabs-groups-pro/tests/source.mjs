import { readFile } from "node:fs/promises";
import ts from "typescript";

const cache = new Map();
async function moduleUrl(url) {
  if (cache.has(url.href)) return cache.get(url.href);
  const text = await readFile(url, "utf8");
  let js = ts.transpileModule(text, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText.replaceAll("import.meta.env.VITE_SYNC_URL", "undefined");
  for (const [, path] of [...js.matchAll(/from\s+"(\.[^"]+)"/g)]) {
    const dependency = new URL(path.endsWith(".ts") ? path : path + ".ts", url);
    js = js.replaceAll(JSON.stringify(path), JSON.stringify(await moduleUrl(dependency)));
  }
  js=js.replaceAll(JSON.stringify("@extensions/core"),JSON.stringify(import.meta.resolve("@extensions/core")));
  const result = `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`;
  cache.set(url.href, result);
  return result;
}
export async function source(path, fresh = false) {
  const url = await moduleUrl(new URL("../src/" + path, import.meta.url));
  return import(fresh ? url + "#" + Math.random() : url);
}

export const event = () => ({
  listeners: [],
  addListener(fn) { this.listeners.push(fn); },
  removeListener(fn) { this.listeners = this.listeners.filter((item) => item !== fn); },
});

export function mockChrome(initial = {}, initialLocal = {}) {
  const data = structuredClone(initial);
  const local = structuredClone(initialLocal);
  const writes = [];
  let failWrites = false;
  const changed = event();
  const runtime = { lastError: undefined, onInstalled: event(), onMessage: event(), getManifest: () => ({ version: "2.0.9" }) };
  function area(values, areaName) {
    return {
      get(defaults, callback) {
        const result = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => [key, key in values ? structuredClone(values[key]) : fallback]));
        if (callback) callback(result);
        else return Promise.resolve(result);
      },
      set(patch, callback) {
        if (failWrites) {
          if (!callback) return Promise.reject(new Error("Storage write failed"));
          runtime.lastError = { message: "Storage write failed" };
          callback();
          runtime.lastError = undefined;
          return;
        }
        const changes = Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, { oldValue: values[key], newValue: structuredClone(value) }]));
        Object.assign(values, structuredClone(patch));
        writes.push({ area: areaName, patch: structuredClone(patch) });
        changed.listeners.forEach((fn) => fn(changes, areaName));
        if (callback) callback();
        else return Promise.resolve();
      },
      remove(key, callback) {
        delete values[key];
        if (callback) callback();
        else return Promise.resolve();
      },
    };
  }
  globalThis.chrome = {
    runtime,
    storage: { sync: area(data, "sync"), local: area(local, "local"), onChanged: changed },
    commands: { onCommand: event() },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
  };
  return { data, local, writes, changed, failWrites: (value) => { failWrites = value; } };
}
