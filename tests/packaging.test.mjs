import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('deployment scripts bump versions, package ZIPs, rebuild, list and remove a release in an isolated repository', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'vocab-package-test-'));
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Packaging Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Packaging Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' };
  const run = (command, args) => execFileSync(command, args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const json = async file => JSON.parse(await readFile(path.join(root,file),'utf8'));
  try {
    await mkdir(path.join(root,'scripts'));
    for (const name of ['utils','build','rebuild','tag-remove','versions']) await copyFile(new URL(`../scripts/package-${name}.mjs`,import.meta.url),path.join(root,'scripts',`package-${name}.mjs`));
    await writeFile(path.join(root,'package.json'),JSON.stringify({ name:'daily-vocab-flashcard',version:'0.1.0',private:true,type:'module',scripts:{build:'node build.mjs'}}));
    await writeFile(path.join(root,'package-lock.json'),JSON.stringify({ name:'daily-vocab-flashcard',version:'0.1.0',lockfileVersion:3,packages:{'':{name:'daily-vocab-flashcard',version:'0.1.0'}}}));
    await writeFile(path.join(root,'manifest.json'),JSON.stringify({manifest_version:3,version:'0.1.0'}));
    await writeFile(path.join(root,'.gitignore'),'dist/\n');
    await writeFile(path.join(root,'build.mjs'),`import fs from 'node:fs';fs.mkdirSync('dist',{recursive:true});fs.copyFileSync('manifest.json','dist/manifest.json');fs.writeFileSync('dist/build.txt',String(Date.now()));`);
    run('git',['init','-b','main']);run('git',['add','.']);run('git',['commit','-m','Initial fixture']);
    assert.match(run('node',['scripts/package-versions.mjs']),/No release tags/);
    for (const [bump,version] of [['patch','0.1.1'],['minor','0.2.0'],['major','1.0.0']]) {
      run('node',['scripts/package-build.mjs',bump]);
      for (const file of ['package.json','package-lock.json','manifest.json']) assert.equal((await json(file)).version,version);
      assert.equal((await json('package-lock.json')).packages[''].version,version);
      const zip=path.join('releases',`daily-vocab-flashcard_v${version}.zip`);
      assert.match(run('unzip',['-Z1',zip]),/^manifest\.json$/m);
      assert.equal(run('git',['status','--porcelain']),'');
    }
    run('node',['scripts/package-rebuild.mjs']);
    assert.match(run('git',['log','-1','--format=%s']),/Rebuild release v1\.0\.0/);
    assert.match(run('node',['scripts/package-versions.mjs']),/Total: 3/);
    run('node',['scripts/package-tag-remove.mjs']);
    assert.equal((await json('package.json')).version,'0.2.0');
    assert.equal(run('git',['tag','--list','v1.0.0']),'');
    assert.equal(run('git',['status','--porcelain']),'');
    await writeFile(path.join(root,'manifest.json'),'{}\n');
    assert.throws(()=>run('node',['scripts/package-build.mjs','patch']),/Working tree must be clean/);
  } finally { await rm(root,{recursive:true,force:true}); }
});
