// The pause window's page barrel and the loader that binds it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as tabs from '../src/ui/enhancedPauseTabs.js';
import { ensurePauseTabs } from '../src/ui/enhancedMenu.js';

test('every name the barrel exports is defined', () => {
  const names = Object.keys(tabs);
  assert.ok(names.length > 50);
  const undef = names.filter((n) => tabs[n] === undefined);
  assert.deepEqual(undef, []);
});

test('every name ensurePauseTabs binds is exported by the barrel', () => {
  const src = readFileSync(new URL('../src/ui/enhancedMenu.js', import.meta.url), 'utf8');
  const m = src.match(/\(\{([^}]+)\} = mod\)/);
  assert.ok(m, 'the destructuring of the loaded module was not found');
  const bound = m[1].split(',').map((s) => s.trim()).filter(Boolean);
  assert.ok(bound.length > 50);
  assert.deepEqual(bound.filter((n) => !(n in tabs)), []);
});

test('ensurePauseTabs resolves and a second call does nothing', async () => {
  assert.equal(await ensurePauseTabs(), undefined);
  const again = ensurePauseTabs();
  assert.ok(again instanceof Promise);
  assert.equal(await again, undefined);
});
