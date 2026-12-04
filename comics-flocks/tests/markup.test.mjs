import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readAsset = name => readFileSync(new URL('../public/' + name, import.meta.url), 'utf8');
const html = readAsset('index.html');

test('the reader module can find its controls during application startup', () => {
  const dialog = html.match(/<dialog id="reader"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(dialog, 'the reader dialog is closed');
  const ids = new Set([...dialog.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]));
  for (const [, id] of readAsset('reader.js').matchAll(/\bbyId\('([^']+)'\)/g)) {
    assert.ok(ids.has(id), 'reader dialog contains #' + id);
  }
  assert.doesNotMatch(dialog, /class="shell credits"/);
});
