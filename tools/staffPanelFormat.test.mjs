// The staff panel's words for numbers, times, field names, audit acts and server errors (src/tools/staff/fmt.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { ago, span, gold, num, plural, pretty, dayDate, why, actWords, isReadAct, detailWords, isStamp, ACT_WORDS } from '../src/tools/staff/fmt.js';
import { readFileSync, readdirSync } from 'node:fs';

const NOW = 1_796_000_000_000;

test('times read relative, past and future', () => {
  assert.equal(ago(NOW / 1000 - 10, NOW), 'just now');
  assert.equal(ago(NOW / 1000 - 600, NOW), '10 min ago');
  assert.equal(ago(NOW / 1000 - 3 * 3600, NOW), '3 h ago');
  assert.equal(ago(NOW / 1000 - 5 * 86400, NOW), '5 days ago');
  assert.equal(ago(NOW / 1000 + 2 * 3600, NOW), 'in 2 h');
  assert.equal(ago(null, NOW), '-');
  assert.equal(ago(42, NOW), '-', 'a small number is not a time');
  assert.equal(isStamp(1796167797), true);
  assert.equal(isStamp(20782), false);
});

test('lengths, gold and counts', () => {
  assert.equal(span(45), '45 s');
  assert.equal(span(3600 * 2 + 60 * 13), '2 h 13 min');
  assert.equal(span(86400 * 3), '3 days');
  assert.equal(gold(37929), '37,929 g');
  assert.equal(gold(null), '-');
  assert.equal(num(1234567), '1,234,567');
  assert.equal(plural(1, 'report'), '1 report');
  assert.equal(plural(3, 'copy', 'copies'), '3 copies');
});

test('field names become words', () => {
  assert.equal(pretty('bannedUntil'), 'Banned until');
  assert.equal(pretty('lead_time'), 'Lead time');
  assert.equal(pretty('sid'), 'Trade ID');
  assert.equal(dayDate(20782).length > 3, true);
  assert.equal(dayDate('x'), 'x');
});

test('server errors read as sentences, never as codes', () => {
  assert.equal(why({ error: 'staff-admin' }), 'Only an Admin can do that.');
  assert.equal(why({ error: 'bad-reason' }), 'Write a reason: they see it.');
  assert.equal(why({ error: 'event-bad-bossname' }), "The event's boss name is not right.");
  assert.equal(why({ error: 'some-new-thing' }), 'Some new thing.');
  assert.equal(why({}), 'Something went wrong.');
});

test('every act the server audits has words', () => {
  const src = readdirSync('server-account/src').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`server-account/src/${f}`, 'utf8')).join('\n');
  const acts = new Set([...src.matchAll(/audit\('([a-z0-9-]+)'/g)].map((m) => m[1]));
  const missing = [...acts].filter((a) => !isReadAct(a) && !(a in ACT_WORDS));
  assert.deepEqual(missing, [], `acts without words in ACT_WORDS: ${missing.join(', ')}`);
  assert.equal(actWords('mute'), 'muted');
  assert.equal(actWords('brand-new-act'), 'brand new act');
  assert.equal(isReadAct('player-read'), true);
  assert.equal(isReadAct('ban'), false);
});

test('audit details read as a short line', () => {
  assert.equal(detailWords({ name: 'Wren', minutes: 60 }), '60 min', 'the name shows in its own column');
  assert.equal(detailWords({ to: 'seedP02', gold: 5000, nyx: 0 }), '5,000 gold');
  assert.equal(detailWords({ days: 7, subject: 'Restart' }), '7 days · "Restart"');
  assert.equal(detailWords(null), '');
});
