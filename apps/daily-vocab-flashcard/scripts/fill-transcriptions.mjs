import { readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
// Authoring tool only: generated IPA stays in the bundled vocabulary JSON.
const root = fileURLToPath(new URL('../src/data/', import.meta.url));
const executable = process.env.ESPEAK_NG_BIN || 'espeak-ng';
const voices = { en: 'en-gb', bg: 'bg', uk: 'uk', es: 'es', de: 'de', pl: 'pl', ro: 'ro' };
const counts = {};
async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) { await visit(filename); continue; }
    if (path.basename(directory) !== 'words' || !entry.name.endsWith('.json')) continue;
    const language = entry.name.slice(0, -5);
    if (!voices[language]) continue;
    const words = JSON.parse(await readFile(filename, 'utf8'));
    let changed = false;
    for (const word of Object.values(words)) {
      if (word.transcription) continue;
      const args = ['-q', '--ipa', '-v', voices[language]];
      if (process.env.ESPEAK_NG_DATA_PATH) args.push(`--path=${process.env.ESPEAK_NG_DATA_PATH}`);
      args.push(word.text);
      const result = spawnSync(executable, args, { encoding: 'utf8' });
      if (result.error || result.status !== 0) throw result.error || Error(result.stderr);
      const ipa = result.stdout.trim().replace(/\([a-z-]+\)/gu, '').replace(/\s+/gu, ' ');
      if (!ipa || /[\u0400-\u04ff]/u.test(ipa)) throw Error(`Invalid IPA for ${language}: ${word.text}`);
      word.transcription = `/${ipa}/`;
      counts[language] = (counts[language] || 0) + 1;
      changed = true;
    }
    if (changed) await writeFile(filename, JSON.stringify(words, null, 2) + '\n');
  }
}
await visit(root);
console.log('Added missing transcriptions:', counts);
