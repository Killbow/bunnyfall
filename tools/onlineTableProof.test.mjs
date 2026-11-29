import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROOF = fileURLToPath(new URL('./onlineTableProof.mjs', import.meta.url));
const CUT = fileURLToPath(new URL('./onlineTableCut.mjs', import.meta.url));
const O = 'src/net/online.js';
const F = 'src/net/onlineFrames/';

const ONLINE = `// @ts-check
import { helper, LIMIT } from './lib.js';   // a note on an import
import { onlyFrame } from './frameLib.js';
import { both, Q_MAX } from './wire.js';
/** A gap the frame reads. */
const GAP_MS = 500;
/** Two bounds. */
export const HALF_MS = 1000;
export const HALF_MAX_MS = 2000;
const RATE = Q_MAX * 2;
const pick = (m) => (typeof m.k === 'string' ? m.k : null);
/** The warning's words. */
export const warnText = () => helper('warn');

export class OnlineSession {
  constructor() { this.stats = { received: 0 }; this.room = 'r'; }
  _now() { return 1; }
  send() { return both(HALF_MS + HALF_MAX_MS); }
  /** A frame read. */
  _frame(m, room = this.room) {
    this.stats.received++;
    const now = this._now();
    const primary = room === this.room;   // a note on the pre-dispatch
    if (m.t === 'welcome') {
      // the welcome trap
      if (primary) this.w = HALF_MS + warnText().length;
      this.x = \`two
  lines\`;
    } else if (m.t === 'pose') {
      if (!onlyFrame(m)) return;
      this.p = pick(m) ?? now;
    } else if (m.t === 'chat' && m.ch === 'staff') {
      if (!this._lawIn(room, now)) return;
      this.staffOk = true;
    } else if (m.t === 'chat') {
      this.onChat?.(m.text, LIMIT);
    } else if (m.t === 'law' || m.t === 'banned' || m.t === 'slowed') {
      if (!this._lawIn(room, now)) return;
      if (m.t === 'law') this.onLaw?.(GAP_MS);
    } else if (m.t === 'rate') {
      this.r = RATE;
    } else if (m.t === 'error') {
      this.e = helper(m.m);
    }
  }
}
`;
const GROUPS = {
  groups: {
    'a.js': ['About a.', 'welcome', 'pose'],
    'chat.js': ['About chat.', 'chat'],
    'b.js': ['About b.', 'law', 'rate', 'error'],
  },
  keep: ['HALF_MS'],
};

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'online-table-'));
  const git = (...args) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' });
  const put = (rel, text) => { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), text); };
  git('init', '-q');
  put('package.json', '{"type":"module"}\n');
  put('.gitignore', 'groups.json\n');
  put(O, ONLINE);
  put('src/net/lib.js', 'export const helper = (x) => x;\nexport const LIMIT = 3;\n');
  put('src/net/wire.js', 'export const both = (x) => x;\nexport const Q_MAX = 4;\n');
  put('groups.json', JSON.stringify(GROUPS));
  git('add', '-A');
  git('commit', '-qm', 'base');
  const run = (tool, args) => { const r = spawnSync(process.execPath, [tool, '--tree', dir, ...args], { encoding: 'utf8' }); return (r.stdout.trim() || r.stderr.trim()); };
  return {
    dir, put, git,
    read: (rel) => readFileSync(join(dir, rel), 'utf8'),
    edit: (rel, from, to) => { const t = readFileSync(join(dir, rel), 'utf8'); assert.ok(t.includes(from), `${rel} lacks ${from}`); writeFileSync(join(dir, rel), t.replace(from, to)); },
    cut: () => run(CUT, ['--groups', join(dir, 'groups.json')]),
    prove: (base = 'HEAD', cand) => run(PROOF, ['--base', base, ...(cand ? ['--cand', cand] : [])]),
    done: () => rmSync(dir, { recursive: true, force: true }),
  };
}

test('onlineTableProof: an unchanged tree passes', () => {
  const r = repo();
  try { assert.match(r.prove(), /^ONLINETABLE: PASS no router change$/); } finally { r.done(); }
});

test('onlineTableCut: the cut passes the proof and writes the table the brief names', () => {
  const r = repo();
  try {
    assert.match(r.cut(), /^ONLINECUT: wrote 6 files$/);
    assert.match(r.prove(), /^ONLINETABLE: PASS \d+ types: 7 base arms, 8 types in ONLINE_FRAME_HANDLERS, 6 handlers, 7 arm bodies .* 8 types handled, 5 module constants moved; the rest of online.js unchanged$/);
    assert.match(r.read(O), /const primary = room === this\.room;   \/\/ a note on the pre-dispatch\n {4}const handler = ONLINE_FRAME_HANDLERS\.get\(m\.t\);\n {4}if \(handler\) handler\.call\(this, m, room, now, primary\);\n {2}\}\n/);
    assert.match(r.read(O), /^export \{ HALF_MS, warnText \} from '\.\/onlineFrames\/shared\.js';$/m);
    assert.match(r.read(O), /\/\*\* Two bounds\. \*\/\nexport const HALF_MAX_MS = 2000;/);
    assert.ok(!r.read(O).includes('onlyFrame') && !r.read(O).includes('GAP_MS'));
    assert.match(r.read(`${F}index.js`), /\['law', lawFrame\],\n {2}\['banned', lawFrame\],\n {2}\['slowed', lawFrame\],/);
    assert.match(r.read(`${F}chat.js`), /export function chatFrame\(m, room, now\) \{\n {2}if \(m\.ch === 'staff'\) \{\n {4}if \(!this\._lawIn\(room, now\)\) return;\n {4}this\.staffOk = true;\n {2}\} else \{\n {4}this\.onChat\?\.\(m\.text, LIMIT\);\n {2}\}\n\}\n$/);
    assert.match(r.read(`${F}a.js`), /export function welcomeFrame\(m, room, now, primary\) \{\n {2}\/\/ the welcome trap\n[^]*two\n {2}lines`;\n\}/);
    assert.match(r.read(`${F}shared.js`), /\/\*\* A gap the frame reads\. \*\/\nexport const GAP_MS = 500;\nexport const HALF_MS = 1000;\n/);
    assert.match(r.read(`${F}b.js`), /^import \{ helper \} from '\.\.\/lib\.js';\nimport \{ GAP_MS, RATE \} from '\.\/shared\.js';$/m);
    r.git('add', '-A'); r.git('commit', '-qm', 'cut');
    assert.match(r.prove('HEAD~1', 'HEAD'), /^ONLINETABLE: PASS /);
  } finally { r.done(); }
});

test('onlineTableProof: seeded faults in a handler, the table, or online.js fail', () => {
  const cases = [
    ['a missing key', `${F}index.js`, "  ['slowed', lawFrame],\n", '', /type "slowed": the base chain runs the arm at line \d+, and the table has no handler for it/],
    ['a handler imported and not listed', `${F}index.js`, "  ['rate', rateFrame],\n", '', /index\.js imports rateFrame but does not list it/],
    ['a mutated token in an arm', `${F}a.js`, 'HALF_MS + warnText()', 'HALF_MS - warnText()', /the handler body differs from the base arm/],
    ['a plain object for the Map', `${F}index.js`, 'new Map([', 'Object.fromEntries([', /must hold imports and export const ONLINE_FRAME_HANDLERS = new Map/],
    ['a staff chat frame falling through to the chat line', `${F}chat.js`, '  } else {\n', '  }\n  {\n', /type "chat": the base runs 2 arm\(s\) and chatFrame 1/],
    ['an import from online.js', `${F}a.js`, "import { onlyFrame } from '../frameLib.js';", "import { onlyFrame } from '../frameLib.js';\nimport { HALF_MAX_MS } from '../online.js';", /src\/net\/onlineFrames\/a\.js imports src\/net\/online\.js/],
    ['an altered pre-dispatch', O, 'this.stats.received++;', 'this.stats.received += 2;', /_frame's statement 1 differs from the base's pre-dispatch/],
    ['a prototype key in the table', `${F}index.js`, "  ['rate', rateFrame],\n", "  ['rate', rateFrame],\n  ['__proto__', rateFrame],\n", /type "__proto__": the table maps it to rateFrame, and the base chain runs nothing for it/],
    ['a swapped handler', `${F}index.js`, "['banned', lawFrame]", "['banned', rateFrame]", /type "banned": .* the handler body differs/],
    ['an arrow handler', `${F}b.js`, 'export function rateFrame() {', 'export const rateFrame = () => {', /b\.js:\d+ is not an exported function declaration/],
    ['a dropped comment', `${F}a.js`, '  // the welcome trap\n', '', /the handler body's comments differ/],
    ['a parameter the body reads dropped', `${F}b.js`, 'export function lawFrame(m, room, now) {', 'export function lawFrame(m, room) {', /now is global, at the base shared now/],
    ['a parameter the body never reads', `${F}b.js`, 'export function lawFrame(m, room, now) {', 'export function lawFrame(m, room, now, primary) {', /lawFrame must take \(m, room, now\)/],
    ['two parameters swapped', `${F}b.js`, 'export function lawFrame(m, room, now) {', 'export function lawFrame(room, m, now) {', /lawFrame must take \(m, room, now\)/],
    ['a moved constant changed', `${F}shared.js`, 'GAP_MS = 500', 'GAP_MS = 501', /shared\.js: GAP_MS differs from the base's declaration/],
    ['a re-export dropped', O, 'export { HALF_MS, warnText }', 'export { HALF_MS }', /exports warnText as nothing, at the base module warnText/],
    ['an import from another module', `${F}b.js`, "import { helper } from '../lib.js';", "import { both as helper } from '../wire.js';", /helper is import both from src\/net\/wire\.js, at the base import helper from src\/net\/lib\.js/],
    ['a lookup without primary', O, 'handler.call(this, m, room, now, primary)', 'handler.call(this, m, room, now)', /the lookup must read/],
    ['another client file', 'src/net/lib.js', 'LIMIT = 3', 'LIMIT = 4', /other server or client files changed: src\/net\/lib\.js/],
    ['an edit outside _frame', O, 'return both(HALF_MS + HALF_MAX_MS);', 'return both(HALF_MS);', /outside _frame and the imports differs/],
  ];
  for (const [what, file, from, to, want] of cases) {
    const r = repo();
    try {
      r.cut();
      assert.match(r.prove(), /^ONLINETABLE: PASS /, `${what}: the cut itself`);
      r.edit(file, from, to);
      assert.match(r.prove(), new RegExp(`^ONLINETABLE: FAIL .*${want.source}`), what);
    } finally { r.done(); }
  }
});

test('onlineTableProof: the CLI exits 1 on a failure and 2 without --base', () => {
  const r = repo();
  try {
    r.cut();
    r.edit(`${F}a.js`, 'HALF_MS + warnText()', 'HALF_MS - warnText()');
    assert.equal(spawnSync(process.execPath, [PROOF, '--tree', r.dir, '--base', 'HEAD']).status, 1);
    assert.equal(spawnSync(process.execPath, [PROOF, '--tree', r.dir]).status, 2);
  } finally { r.done(); }
});
