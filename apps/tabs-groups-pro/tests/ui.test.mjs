import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/config.ts', import.meta.url), 'utf8');
let compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText.replace(/import\.meta\.env\.VITE_SYNC_URL/g, 'undefined');
compiled=compiled.replaceAll(JSON.stringify("@extensions/core"),JSON.stringify(import.meta.resolve("@extensions/core")));
compiled=compiled.replaceAll(JSON.stringify("./ui-catalog.ts"),JSON.stringify(new URL("../src/ui-catalog.ts",import.meta.url).href));
const config = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
test('preferences normalize unsupported and missing values without losing valid choices', () => {
 for (const invalid of [null, undefined, [], {theme:'missing', language:'xx'}]) assert.deepEqual(config.normalizeUiPreferences(invalid), {theme:'system',language:'en'});
 for (const theme of config.themes) for (const language of Object.keys(config.languageLabels)) assert.deepEqual(config.normalizeUiPreferences({theme,language}), {theme,language});
 assert.deepEqual(config.normalizeUiPreferences({theme:'ocean',language:'invalid'}), {theme:'ocean',language:'en'});
});
test('all dictionaries translate every key with matching interpolation parameters', async () => {
 const dictionaries = await Promise.all(Object.keys(config.languageLabels).map(async language => JSON.parse(await readFile(new URL(`../src/data/system/${language}.json`, import.meta.url), 'utf8'))));
 const parameters = text => [...text.matchAll(/\{(\w+)\}/g)].map(match=>match[1]).sort();
 for (const dictionary of dictionaries) {
 assert.deepEqual(Object.keys(dictionary).sort(),Object.keys(dictionaries[0]).sort());
 for (const [key,value] of Object.entries(dictionary)) { assert.ok(value.trim(),key); assert.deepEqual(parameters(value),parameters(dictionaries[0][key]),key); }
 }
});
