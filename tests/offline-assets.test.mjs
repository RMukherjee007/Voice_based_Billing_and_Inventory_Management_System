import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

test('the offline cache includes the intact, locally shipped voice pack', async () => {
  const site = new URL('../public/', import.meta.url);
  const context = {self:{}};
  runInNewContext(await readFile(new URL('voice-assets.js', site), 'utf8'), context);
  const {version, files} = context.self.voicePack;
  assert.ok(files.some(path => path.endsWith('.wasm')));
  assert.ok(files.some(path => path.includes('encoder_model')));
  assert.ok(files.some(path => path.includes('decoder_model')));
  const digest = createHash('sha256');
  for (const path of files) {
    const url = new URL(path, site);
    assert.ok(url.href.startsWith(site.href));
    digest.update(path).update('\0').update(await readFile(url));
  }
  assert.equal(version, digest.digest('hex'));
});
