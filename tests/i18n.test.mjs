import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { getLang, t } from '../app/game/i18n.js';

test('all three locales share the same keys and translate', () => {
  // Node has no navigator/location/localStorage: default is English.
  assert.equal(getLang(), 'en');
  assert.equal(t('navVila'), 'Village');
  assert.equal(t('voteRecorded'), 'Vote recorded!');
  assert.match(t('genericError'), /Could not finish/);

  // Parity check: every key present in one locale must exist in the others.
  const src = readFileSync(new URL('../app/game/i18n.js', import.meta.url), 'utf8');
  const starts = {};
  for (const locale of ['pt-BR', 'en', 'zh-CN']) {
    const q = src.indexOf(`  '${locale}': {`);
    starts[locale] = q >= 0 ? q : src.indexOf(`  ${locale}: {`);
    assert.ok(starts[locale] >= 0, `locale block ${locale} found`);
  }
  const blocks = {};
  for (const locale of ['pt-BR', 'en', 'zh-CN']) {
    const later = Object.values(starts).filter((i) => i > starts[locale]);
    const end = later.length ? Math.min(...later) : src.length;
    const block = src.slice(starts[locale], end);
    blocks[locale] = new Set(
      [...block.matchAll(/^    ([A-Za-z0-9]+):/gm)].map((m) => m[1]),
    );
    assert.ok(blocks[locale].size > 100, `${locale} has a full catalog`);
  }
  assert.deepEqual(
    [...blocks['pt-BR']].sort(),
    [...blocks.en].sort(),
    'pt-BR keys must match en keys',
  );
  assert.deepEqual(
    [...blocks['zh-CN']].sort(),
    [...blocks.en].sort(),
    'zh-CN keys must match en keys',
  );
});
