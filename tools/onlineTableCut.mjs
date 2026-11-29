#!/usr/bin/env node
// Cuts OnlineSession._frame's if/else chain into handler modules under src/net/onlineFrames/,
// grouped by GROUPS, behind a Map lookup. The module constants the arms read move to shared.js.
// onlineTableProof.mjs proves the result. Usage: onlineTableCut.mjs [--tree DIR] [--groups JSON].
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FRAMES_DIR, LOOKUP, MAP_NAME, ONLINE, PARAMS, SHARED, TABLE, parseFile, tools } from './onlineTableProof.mjs';

// Each entry is a header line, then the first frame type of each arm the file holds.
export const GROUPS = {
  'welcome.js': ['The welcome frame: the roster, the host, the relay clock, and what the relay supports.', 'welcome'],
  'roomWorld.js': ['Room frames: the host, the world memory, blows, roster joins and leaves, and poses.',
    'host', 'world', 'foes', 'own', 'hit', 'act', 'join', 'leave', 'trav', 'pose', 'error'],
  'peers.js': ['Frames another player sent me: trades, casts, cards, pages, duels, weddings, and wild zones.',
    'trade', 'cast', 'card', 'page', 'duel', 'dref', 'wed', 'wild', 'wref'],
  'cells.js': ['Frames of cell and hub rooms: arenas, gates, sieges, raids, events, dungeons, mines, ships, and parks.',
    'arena', 'gate', 'siege', 'raid', 'sev', 'serpent', 'wdun', 'rite', 'star', 'sd', 'mn', 'kt', 'eg', 'watch', 'grant',
    'ow', 'park', 'parks', 'parkYeet', 'caravan'],
  'standing.js': ['Signed orders about a player\'s level and guild tag.', 'renown', 'guild'],
  'chat.js': ['The chat frame: a staff nudge or a chat line.', 'chat'],
  'tables.js': ['The relay\'s card, board, dice, and tune frames.', 'holdem', 'iliac', 'gambit', 'roll', 'bard'],
  'staff.js': ['Server and staff frames: messages, restarts, events, homes, freezes, mutes, bans, and leases.',
    'red', 'smsg', 'restart', 'event', 'home', 'dm', 'frozen', 'muted', 'law', 'lease'],
  'socialHub.js': ['Hub link frames: social rooms, staff tools, shards, counts, searches, settings, and pose judging.',
    'social', 'stp', 'fol', 'rf', 'hub', 'n', 'found', 'ldo', 'cfg'],
  'party.js': ['Party frames: members\' poses, revealed map rows, and shared quests.', 'party', 'amap', 'quest'],
};
// These comments head more than one declaration, so they stay in online.js.
export const KEEP_COMMENT = ['BACKOFF_MIN_MS'];
const INDENT = 4;
const HEADER = '// @ts-check\n';

/** @param {string} tree @param {{ groups?: Record<string, string[]>, keep?: string[] }} [o] @returns {string[]} */
export function cutOnline(tree, { groups = GROUPS, keep = KEEP_COMMENT } = {}) {
  const lib = tools();
  const text = readFileSync(join(tree, ONLINE), 'utf8');
  const f = parseFile(lib, ONLINE, text);
  if (existsSync(join(tree, TABLE))) throw new Error(`${TABLE} exists already`);
  const cls = f.ast.body.map((n) => n.declaration ?? n).find((n) => n.type === 'ClassDeclaration' && n.id?.name === 'OnlineSession');
  const fr = cls?.body.body.find((m) => m.key?.name === '_frame');
  if (!fr) throw new Error(`${ONLINE} has no OnlineSession._frame`);
  const stmts = fr.value.body.body;
  const arms = [];
  for (let s = stmts.at(-1); s; s = s.alternate) {
    if (s.type !== 'IfStatement' || s.consequent.type !== 'BlockStatement') throw new Error(`${ONLINE}:${s.loc.start.line}: not an if arm with a block`);
    arms.push(s);
  }
  const keysOf = (test) => {
    const t = text.slice(test.start, test.end);
    const m = /^m\.t === '([A-Za-z]+)'(?: && (.+))?$/s.exec(t);
    if (m) return { keys: [m[1]], rest: m[2] ? test.right : null };
    const ors = t.split(' || ').map((x) => /^m\.t === '([A-Za-z]+)'$/.exec(x)?.[1]);
    if (ors.every(Boolean)) return { keys: ors, rest: null };
    throw new Error(`${ONLINE}:${test.loc.start.line}: an arm test the cut does not read: ${t}`);
  };

  const lineStart = (pos) => text.lastIndexOf('\n', pos - 1) + 1;
  const inToken = (pos) => f.tokens.some((t) => t.start < pos && pos < t.end);
  const dedent = (start, end, by) => {
    let out = '';
    let i = start;
    while (i < end) {
      const nl = text.indexOf('\n', i);
      const stop = nl < 0 || nl >= end ? end : nl + 1;
      let line = text.slice(i, stop);
      if (i > start && !inToken(i)) {
        let k = 0;
        while (k < by && line[k] === ' ') k++;
        line = line.slice(k);
      }
      out += line;
      i = stop;
    }
    return out;
  };

  const handlers = [];
  for (let i = 0; i < arms.length; i++) {
    const a = arms[i];
    const { keys, rest } = keysOf(a.test);
    if (rest) {
      const b = arms[i + 1];
      const next = b && keysOf(b.test);
      if (!next || next.rest || next.keys.length !== 1 || next.keys[0] !== keys[0]) throw new Error(`${ONLINE}:${a.loc.start.line}: a guarded arm not followed by an unguarded arm for the same type`);
      const body = `{\n  if (${text.slice(rest.start, rest.end)}) ${dedent(a.consequent.start, a.consequent.end, 2)} else ${dedent(b.consequent.start, b.consequent.end, 2)}\n}`;
      handlers.push({ keys, name: `${keys[0]}Frame`, body, span: [a.consequent, b.consequent] });
      i++;
      continue;
    }
    handlers.push({ keys, name: `${keys[0]}Frame`, body: dedent(a.consequent.start, a.consequent.end, INDENT), span: [a.consequent] });
  }
  const placed = new Map(Object.entries(groups).flatMap(([file, [, ...ks]]) => ks.map((k) => [k, file])));
  for (const h of handlers) {
    h.file = placed.get(h.keys[0]);
    if (!h.file) throw new Error(`no group holds the ${h.keys[0]} frame`);
    placed.delete(h.keys[0]);
  }
  if (placed.size) throw new Error(`groups name types no arm tests: ${[...placed.keys()].join(', ')}`);

  const moduleNames = new Map();
  const imports = new Map();
  const uses = (n) => {
    const out = new Set();
    for (const r of f.refs) {
      const id = r.identifier;
      if (id.start < n.start || id.end > n.end) continue;
      const v = r.resolved;
      if (!v || v.scope.type !== 'module') continue;
      const def = v.defs[0];
      if (def.name.start >= n.start && def.name.end <= n.end) continue;
      out.add(v.name);
      if (def.type !== 'ImportBinding') moduleNames.set(v.name, f.locals.get(v.name));
    }
    return out;
  };
  for (const h of handlers) {
    const restTest = h.span.length === 2 ? arms.find((a) => a.consequent === h.span[0]).test.right : null;
    const scan = restTest ? [restTest, ...h.span] : h.span;
    h.uses = new Set(scan.flatMap((n) => [...uses(n)]));
    const shared = new Set();
    for (const n of scan) for (const r of f.refs) {
      const id = r.identifier;
      if (id.start < n.start || id.end > n.end || !PARAMS.includes(id.name)) continue;
      if (r.resolved?.scope.block === fr.value) shared.add(PARAMS.indexOf(id.name) + 1);
    }
    h.params = PARAMS.slice(0, Math.max(0, ...shared));
    for (const u of h.uses) if (u === h.name || Object.values(groups).some(([, ...ks]) => ks.some((k) => `${k}Frame` === u))) throw new Error(`${h.name} is a name an arm uses`);
  }
  for (const [name, l] of moduleNames) {
    if (!l || l.decl.type !== 'VariableDeclaration' || l.decl.kind !== 'const' || l.decl.declarations.length !== 1) throw new Error(`${ONLINE}: ${name} is not a one-name const the cut can move`);
  }

  const specFrom = (dir, from) => {
    const r = posix.relative(dir, from);
    return r.startsWith('.') ? r : `./${r}`;
  };
  const importDecls = f.ast.body.filter((n) => n.type === 'ImportDeclaration');
  const importLines = (names, dir) => {
    const bySource = new Map();
    for (const d of importDecls) {
      const specs = d.specifiers.filter((x) => names.has(x.local.name));
      if (!specs.length) continue;
      const from = d.source.value.startsWith('.') ? posix.normalize(posix.join(posix.dirname(ONLINE), d.source.value)) : d.source.value;
      if (!bySource.has(from)) bySource.set(from, []);
      bySource.get(from).push(...specs.map((x) => text.slice(x.start, x.end)));
    }
    return [...bySource].map(([from, specs]) => `import { ${specs.join(', ')} } from '${from.startsWith('src/') ? specFrom(dir, from) : from}';`);
  };

  const written = [];
  const put = (path, out) => {
    if (existsSync(join(tree, path))) throw new Error(`${path} exists already`);
    mkdirSync(dirname(join(tree, path)), { recursive: true });
    writeFileSync(join(tree, path), out);
    written.push(path);
  };
  const leadOf = (stmt) => {
    let from = lineStart(stmt.start);
    const after = f.comments.findIndex((c) => c.end > stmt.start);
    for (let i = (after < 0 ? f.comments.length : after) - 1; i >= 0; i--) {
      const c = f.comments[i];
      if (text.slice(c.end, from).trim() || text.slice(c.end, from).split('\n').length !== 2 || text.slice(lineStart(c.start), c.start).trim()) break;
      from = lineStart(c.start);
      if (c.type === 'Block') break;
    }
    return from;
  };
  const movedDecls = [...moduleNames.entries()].sort((x, y) => x[1].stmt.start - y[1].stmt.start);
  {
    const names = new Set();
    for (const [, l] of movedDecls) for (const r of f.refs) if (r.identifier.start >= l.stmt.start && r.identifier.end <= l.stmt.end && r.resolved?.defs[0]?.type === 'ImportBinding') names.add(r.resolved.name);
    const lines = importLines(names, FRAMES_DIR);
    const decls = movedDecls.map(([name, l]) => {
      const from = keep.includes(name) ? lineStart(l.stmt.start) : leadOf(l.stmt);
      const head = text.slice(from, lineStart(l.stmt.start));
      const body = text.slice(l.decl.start, l.stmt.end);
      return `${head}export ${body}`;
    });
    put(SHARED, `${HEADER}// Module constants of the online session that its frame handlers read too.\n${lines.join('\n')}\n\n${decls.join('\n')}\n`);
  }

  const files = [...new Set(handlers.map((h) => h.file))];
  for (const file of files) {
    const hs = handlers.filter((h) => h.file === file);
    const names = new Set(hs.flatMap((h) => [...h.uses]).filter((n) => !moduleNames.has(n)));
    const lines = importLines(names, FRAMES_DIR);
    const sharedNames = [...moduleNames.keys()].filter((n) => hs.some((h) => h.uses.has(n)));
    if (sharedNames.length) lines.push(`import { ${sharedNames.join(', ')} } from './shared.js';`);
    const fns = hs.map((h) => `export function ${h.name}(${h.params.join(', ')}) ${h.body}\n`);
    put(`${FRAMES_DIR}${file}`, `${HEADER}// ${groups[file][0]}\n// OnlineSession._frame calls each through ${MAP_NAME}, with the session as \`this\`.\n${lines.join('\n')}${lines.length ? '\n\n' : '\n'}${fns.join('\n')}`);
  }
  const table = `${HEADER}// The online session's frame handlers by frame type, looked up by OnlineSession._frame.\n`
    + files.map((file) => `import { ${handlers.filter((h) => h.file === file).map((h) => h.name).join(', ')} } from './${file}';`).join('\n')
    + `\n\nexport const ${MAP_NAME} = new Map([\n${handlers.flatMap((h) => h.keys.map((k) => `  ['${k}', ${h.name}],`)).join('\n')}\n]);\n`;
  put(TABLE, table);

  const edits = [];
  const chain = stmts.at(-1);
  const pad = ' '.repeat(INDENT);
  edits.push([lineStart(chain.start), lineStart(fr.value.body.end - 1), `${pad}${LOOKUP[0]}\n${pad}${LOOKUP[1]}\n`]);
  for (const [name, l] of movedDecls) {
    let to = l.stmt.end;
    if (text[to] === '\n') to++;
    else throw new Error(`${ONLINE}:${l.stmt.loc.start.line}: ${name}'s declaration does not end its line`);
    edits.push([keep.includes(name) ? lineStart(l.stmt.start) : leadOf(l.stmt), to, '']);
  }
  let next = '';
  let at = 0;
  for (const [from, to, putText] of edits.sort((x, y) => x[0] - y[0])) {
    next += text.slice(at, from) + putText;
    at = to;
  }
  next += text.slice(at);
  const exported = movedDecls.filter(([, l]) => l.stmt.type === 'ExportNamedDeclaration').map(([n]) => n);
  next = pruneImports(lib, next, [...moduleNames.keys()], exported);
  writeFileSync(join(tree, ONLINE), next);
  written.push(ONLINE);
  return written;
}

function pruneImports(lib, text, moved, exported) {
  const f = parseFile(lib, ONLINE, text);
  const used = new Set(f.refs.filter((r) => r.resolved?.defs[0]?.type === 'ImportBinding').map((r) => r.resolved.name));
  const stillMoved = moved.filter((n) => f.refs.some((r) => r.identifier.name === n && !r.resolved));
  let out = '';
  let at = 0;
  for (const d of f.ast.body.filter((n) => n.type === 'ImportDeclaration')) {
    const keep = d.specifiers.filter((x) => used.has(x.local.name));
    if (keep.length === d.specifiers.length) continue;
    const ls = text.lastIndexOf('\n', d.start - 1) + 1;
    const le = text.indexOf('\n', d.end);
    const tail = text.slice(d.end, le);
    if (text.slice(ls, d.start).trim()) throw new Error(`${ONLINE}:${d.loc.start.line}: an import that does not start its line`);
    if (keep.length) {
      out += text.slice(at, d.start) + `import { ${keep.map((x) => text.slice(x.start, x.end)).join(', ')} } from ${text.slice(d.source.start, d.source.end)};`;
      at = d.end;
    } else {
      if (tail.trim() && !/^\s*\/\/.*$/.test(tail)) throw new Error(`${ONLINE}:${d.loc.start.line}: code after an import on its line`);
      out += text.slice(at, ls);
      at = le + 1;
    }
  }
  out += text.slice(at);
  const f2 = parseFile(lib, ONLINE, out);
  const last = f2.ast.body.filter((n) => n.type === 'ImportDeclaration').at(-1);
  const eol = out.indexOf('\n', last.end);
  const adds = [];
  if (stillMoved.length) adds.push(`import { ${stillMoved.join(', ')} } from './onlineFrames/shared.js';`);
  adds.push(`import { ${MAP_NAME} } from './onlineFrames/index.js';`);
  if (exported.length) adds.push(`export { ${exported.join(', ')} } from './onlineFrames/shared.js';`);
  return `${out.slice(0, eol + 1)}${adds.join('\n')}\n${out.slice(eol + 1)}`;
}

function main() {
  const { values: o } = parseArgs({ options: { tree: { type: 'string', default: process.cwd() }, groups: { type: 'string' } } });
  const g = o.groups ? JSON.parse(readFileSync(o.groups, 'utf8')) : {};
  const written = cutOnline(o.tree, { groups: g.groups, keep: g.keep });
  console.log(`ONLINECUT: wrote ${written.length} files`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) main();
