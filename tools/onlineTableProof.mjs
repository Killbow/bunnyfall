#!/usr/bin/env node
// Proves OnlineSession._frame as a handler table. For every frame type, the handler in the Map is
// the base chain's arm, token-, AST-, comment-, and name-equal. The rest of online.js, its exports,
// and the moved constants are unchanged. Usage: onlineTableProof.mjs --base REF [--cand REF].
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export const ONLINE = 'src/net/online.js';
export const FRAMES_DIR = 'src/net/onlineFrames/';
export const TABLE = `${FRAMES_DIR}index.js`;
export const SHARED = `${FRAMES_DIR}shared.js`;
export const WIRE = 'src/net/wire.js';
export const PARAMS = ['m', 'room', 'now', 'primary'];
export const MAP_NAME = 'ONLINE_FRAME_HANDLERS';
export const LOOKUP = [`const handler = ${MAP_NAME}.get(m.t);`, 'if (handler) handler.call(this, m, room, now, primary);'];
export const ODD_TYPES = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', '', 'WELCOME', 'chat ', 'Law'];
const GUARDED = /^(server|server-account|src)\//;

class ProofError extends Error {}
const fail = (why) => { throw new ProofError(why); };

export function tools() {
  const req = createRequire(import.meta.url);
  return { acorn: req('acorn'), scope: req('eslint-scope') };
}

const tok = (t) => {
  const v = t.value;
  const s = v && typeof v === 'object' ? `${v.pattern}/${v.flags}` : v ?? '';
  return `${t.type.label}:${s}`;
};
const shape = (n) => JSON.stringify(n, (k, v) => (k === 'start' || k === 'end' || k === 'loc' || k === 'range' ? undefined : typeof v === 'bigint' ? `${v}n` : v));
const squash = (c) => `${c.type}:${c.value.split('\n').map((l) => l.trim()).join('\n')}`;
const fromFile = (file, spec) => (spec.startsWith('.') ? posix.normalize(posix.join(posix.dirname(file), spec)) : spec);
const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
const within = (list, n) => list.filter((t) => t.start >= n.start && t.end <= n.end);
const outsideAll = (list, ns) => list.filter((t) => !ns.some((n) => t.start >= n.start && t.end <= n.end));
const inner = (f, n) => (n.type === 'BlockStatement' ? within(f.tokens, n).slice(1, -1) : within(f.tokens, n));

/** @param {any} lib @param {string} path @param {string} text */
export function parseFile(lib, path, text) {
  const tokens = [];
  const comments = [];
  let ast;
  try {
    ast = lib.acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true, ranges: true, onToken: tokens, onComment: comments });
  } catch (e) { fail(`${path}: does not parse (${e.message})`); }
  tokens.pop();
  const sm = lib.scope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
  const refs = sm.scopes.flatMap((s) => s.references);
  const imports = new Map();
  for (const n of ast.body) {
    if (n.type !== 'ImportDeclaration') continue;
    for (const s of n.specifiers) {
      if (s.type !== 'ImportSpecifier') fail(`${path}:${n.loc.start.line}: only named imports are read`);
      imports.set(s.local.name, { from: fromFile(path, n.source.value), imported: s.imported.name, node: n });
    }
  }
  const locals = new Map();
  for (const n of ast.body) {
    const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
    if (d?.type === 'VariableDeclaration') for (const x of d.declarations) if (x.id.type === 'Identifier') locals.set(x.id.name, { stmt: n, decl: d, node: x });
    if (d?.type === 'FunctionDeclaration' || d?.type === 'ClassDeclaration') locals.set(d.id.name, { stmt: n, decl: d, node: d });
  }
  return { path, text, ast, tokens, comments, refs, imports, locals };
}

/** @returns {Generator<any>} */
function* nodes(n, top = true) {
  if (!n || typeof n.type !== 'string') return;
  yield n;
  for (const k of Object.keys(n)) {
    if (k === 'loc') continue;
    const v = n[k];
    if (Array.isArray(v)) for (const x of v) yield* nodes(x, false);
    else if (v && typeof v.type === 'string') yield* nodes(v, false);
  }
}

const isMT = (n) => n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' && n.object.name === 'm' && !n.property.computed && n.property.name === 't';
const typeLit = (n) => n.type === 'BinaryExpression' && n.operator === '===' && isMT(n.left) && n.right.type === 'Literal' && typeof n.right.value === 'string';

// Reads only `m.t === 'x'`, `||` of those, and `m.t === 'x' && <rest>`.
export function residual(n, t) {
  if (typeLit(n)) return { value: t.known && t.value === n.right.value };
  if (n.type === 'LogicalExpression' && n.operator === '||') {
    const l = residual(n.left, t), r = residual(n.right, t);
    if ('value' in l && 'value' in r) return { value: l.value || r.value };
  }
  if (n.type === 'LogicalExpression' && n.operator === '&&' && typeLit(n.left)) {
    if (!residual(n.left, t).value) return { value: false };
    if ([...nodes(n.right)].some(isMT)) fail(`a test reads m.t twice: line ${n.loc.start.line}`);
    return { rest: n.right };
  }
  fail(`an arm test has a shape the proof does not read: line ${n.loc.start.line}`);
}

function outside(f, n, sharedOf) {
  const map = new Map();
  for (const r of f.refs) {
    const id = r.identifier;
    if (id.start < n.start || id.end > n.end) continue;
    const v = r.resolved;
    const def = v?.defs[0];
    if (def && def.name.start >= n.start && def.name.end <= n.end) continue;
    let what;
    if (!v) what = 'global';
    else if (v.name === 'arguments' && !def) fail(`${f.path}:${id.loc.start.line}: a moved body uses arguments`);
    else if (def.type === 'ImportBinding') {
      const imp = f.imports.get(v.name);
      what = imp.from === SHARED && sharedOf ? `module ${imp.imported}` : `import ${imp.imported} from ${imp.from}`;
    } else if (PARAMS.includes(v.name) && (def.type === 'Parameter' || def.type === 'Variable') && v.scope.type === 'function') what = `shared ${v.name}`;
    else if (v.scope.type === 'module') what = `module ${v.name}`;
    else what = `${def.type} ${v.name}`;
    const prev = map.get(id.name);
    if (prev && prev !== what) fail(`${f.path}:${id.loc.start.line}: ${id.name} resolves two ways in one body`);
    map.set(id.name, what);
  }
  for (const x of nodes(n)) {
    if (x.type === 'Super') fail(`${f.path}:${x.loc.start.line}: a moved body uses super`);
    if (x.type === 'MetaProperty') fail(`${f.path}:${x.loc.start.line}: a moved body uses ${x.meta.name}.${x.property.name}`);
  }
  return map;
}

function baseRouter(f) {
  const fr = frameOf(f, 'base');
  const stmts = fr.value.body.body;
  const chain = stmts.at(-1);
  if (stmts.length !== 4 || chain.type !== 'IfStatement') fail(`base: ${ONLINE} _frame is not three statements and one if chain`);
  const arms = [];
  for (let s = chain; s; s = s.alternate) {
    if (s.type !== 'IfStatement') fail(`base: the chain ends in an else at line ${s.loc.start.line}`);
    if (s.consequent.type !== 'BlockStatement') fail(`base: the arm at line ${s.loc.start.line} is not a block`);
    arms.push(s);
  }
  return { fr, pre: stmts.slice(0, 3), arms };
}

/** @param {any} f @param {string} label */
function frameOf(f, label) {
  const cls = f.ast.body.map((n) => n.declaration ?? n).filter((n) => n.type === 'ClassDeclaration' && n.id?.name === 'OnlineSession');
  if (cls.length !== 1) fail(`${label}: ${ONLINE} has ${cls.length} OnlineSession classes`);
  const ms = cls[0].body.body.filter((m) => m.type === 'MethodDefinition' && !m.static && m.key.type === 'Identifier' && m.key.name === '_frame');
  if (ms.length !== 1) fail(`${label}: OnlineSession has ${ms.length} _frame methods`);
  const fn = ms[0].value;
  const p = fn.params;
  const ok = !fn.async && !fn.generator && p.length === 2 && p[0].type === 'Identifier' && p[0].name === 'm' && p[1].type === 'AssignmentPattern'
    && p[1].left.name === 'room' && f.text.slice(p[1].right.start, p[1].right.end) === 'this.room';
  if (!ok) fail(`${label}: _frame(m, room = this.room) changed its shape`);
  return ms[0];
}

function baseSteps(B, t) {
  const out = [];
  for (const a of B.router.arms) {
    const r = residual(a.test, t);
    if (r.value === false) continue;
    out.push({ rest: r.rest ?? null, body: a.consequent, arm: a });
    if (!r.rest) break;
  }
  return out;
}

function handlerSteps(h, n) {
  const st = n.body;
  if (st.length !== 1 || st[0].type !== 'IfStatement') return [{ rest: null, body: n, file: h.file }];
  const out = [];
  let s = st[0];
  for (;;) {
    if (s.consequent.type !== 'BlockStatement') return [{ rest: null, body: n, file: h.file }];
    out.push({ rest: s.test, body: s.consequent, file: h.file });
    if (!s.alternate) return out;
    if (s.alternate.type === 'IfStatement') { s = s.alternate; continue; }
    if (s.alternate.type !== 'BlockStatement') fail(`${h.file.path}:${s.alternate.loc.start.line}: an else that is not a block`);
    out.push({ rest: null, body: s.alternate, file: h.file });
    return out;
  }
}

/** @param {(p: string) => string|null} read */
function model(lib, read, label) {
  const files = new Map();
  const file = (p) => {
    if (!files.has(p)) {
      const text = read(p);
      if (text == null) fail(`${label}: ${p} is missing`);
      files.set(p, parseFile(lib, p, text));
    }
    return files.get(p);
  };
  return { label, file, files, d: file(ONLINE) };
}

function candRouter(C, B) {
  const fr = frameOf(C.d, 'cand');
  const stmts = fr.value.body.body;
  if (stmts.length !== 5) fail(`cand: _frame must be the three base statements and the two-line lookup (${stmts.length} statements)`);
  const pre = stmts.slice(0, 3);
  for (let i = 0; i < 3; i++) {
    if (!same(within(B.d.tokens, B.router.pre[i]).map(tok), within(C.d.tokens, pre[i]).map(tok))) fail(`cand: _frame's statement ${i + 1} differs from the base's pre-dispatch`);
  }
  const txt = (s) => C.d.text.slice(s.start, s.end).replace(/\s+/g, ' ');
  if (txt(stmts[3]) !== LOOKUP[0] || txt(stmts[4]) !== LOOKUP[1]) fail(`cand: the lookup must read ${LOOKUP.join(' ')}`);
  const imp = C.d.imports.get(MAP_NAME);
  if (!imp || imp.from !== TABLE || imp.imported !== MAP_NAME) fail(`cand: ${MAP_NAME} must be imported by name from ./onlineFrames/index.js`);
  const uses = C.d.refs.filter((r) => r.identifier.name === MAP_NAME && r.resolved?.defs[0]?.type === 'ImportBinding');
  if (uses.length !== 1 || uses[0].identifier.start < stmts[3].start || uses[0].identifier.end > stmts[3].end) fail(`cand: ${ONLINE} must name ${MAP_NAME} only in the lookup`);

  const t = C.file(TABLE);
  const tb = t.ast.body.filter((n) => n.type !== 'ImportDeclaration');
  const decl = tb[0]?.declaration;
  const init = decl?.declarations?.[0]?.init;
  const ok = tb.length === 1 && tb[0].type === 'ExportNamedDeclaration' && decl.type === 'VariableDeclaration' && decl.kind === 'const'
    && decl.declarations.length === 1 && decl.declarations[0].id.name === MAP_NAME && init?.type === 'NewExpression'
    && init.callee.type === 'Identifier' && init.callee.name === 'Map' && init.arguments.length === 1 && init.arguments[0].type === 'ArrayExpression';
  if (!ok) fail(`cand: ${TABLE} must hold imports and export const ${MAP_NAME} = new Map([...])`);
  if (t.refs.some((r) => r.identifier.name === 'Map' && r.resolved)) fail(`cand: ${TABLE} shadows Map`);
  const handlers = new Map();
  const handler = (path, name, where) => {
    const key = `${path}#${name}`;
    if (handlers.has(key)) return handlers.get(key);
    if (path === TABLE || path === SHARED || path === ONLINE || !path.startsWith(FRAMES_DIR)) fail(`cand: ${where} maps to ${name} from ${path}, not a handler module`);
    const f = C.file(path);
    for (const n of f.ast.body) {
      if (n.type === 'ImportDeclaration') continue;
      if (n.type !== 'ExportNamedDeclaration' || n.declaration?.type !== 'FunctionDeclaration') fail(`cand: ${path}:${n.loc.start.line} is not an exported function declaration`);
    }
    const h = f.ast.body.map((n) => n.declaration).find((d) => d?.id?.name === name);
    if (!h) fail(`cand: ${path} has no function ${name}`);
    if (h.async || h.generator) fail(`cand: ${path}: ${name} is async or a generator`);
    const reads = [...outside(f, h.body, true).entries()].filter(([, w]) => w.startsWith('shared ')).map(([n]) => PARAMS.indexOf(n) + 1);
    const want = PARAMS.slice(0, Math.max(0, ...reads));
    if (h.params.length !== want.length || h.params.some((p, i) => p.type !== 'Identifier' || p.name !== want[i])) fail(`cand: ${path}: ${name} must take (${want.join(', ')})`);
    for (const [local, im] of f.imports) {
      if (im.from === ONLINE || im.from === TABLE) fail(`cand: ${path} imports ${im.from}`);
      if (!f.refs.some((r) => r.identifier.name === local && r.resolved?.defs[0]?.type === 'ImportBinding')) fail(`cand: ${path} imports ${local}, which it does not use`);
    }
    if (f.refs.some((r) => r.resolved && r.resolved.scope.type === 'module' && f.locals.has(r.resolved.name) && r.resolved.defs[0]?.type === 'FunctionName')) fail(`cand: ${path}: a handler names a handler`);
    const out = { file: f, fn: h, path, name };
    handlers.set(key, out);
    return out;
  };
  const entries = new Map();
  for (const e of init.arguments[0].elements) {
    const ok2 = e?.type === 'ArrayExpression' && e.elements.length === 2 && e.elements[0].type === 'Literal' && typeof e.elements[0].value === 'string' && e.elements[1].type === 'Identifier';
    if (!ok2) fail(`cand: ${TABLE}:${e?.loc.start.line}: each entry is ['type', handler]`);
    const k = e.elements[0].value;
    if (entries.has(k)) fail(`cand: ${TABLE} lists ${k} twice`);
    const im = t.imports.get(e.elements[1].name);
    if (!im) fail(`cand: ${TABLE}: ${k} maps to ${e.elements[1].name}, which it does not import`);
    entries.set(k, handler(im.from, im.imported, `${TABLE} ${k}`));
  }
  for (const [local] of t.imports) if (!init.arguments[0].elements.some((e) => e.elements[1].name === local)) fail(`cand: ${TABLE} imports ${local} but does not list it`);
  return { fr, entries, handlers };
}

function sameStep(B, x, y, where) {
  if ((x.rest == null) !== (y.rest == null)) fail(`${where}: ${x.rest ? 'the base tests a field the handler does not' : 'the handler tests a field the base does not'}`);
  if (x.rest) {
    if (!same(within(B.d.tokens, x.rest).map(tok), within(y.file.tokens, y.rest).map(tok))) fail(`${where}: the handler's test differs from the base's`);
    if (shape(x.rest) !== shape(y.rest)) fail(`${where}: the handler's test AST differs`);
    sameNames(B, x.rest, y.file, y.rest, where);
  }
  if (!same(inner(B.d, x.body).map(tok), inner(y.file, y.body).map(tok))) fail(`${where}: the handler body differs from the base arm at line ${x.body.loc.start.line}`);
  if (!same(x.body.body.map(shape), y.body.body.map(shape))) fail(`${where}: the handler body's AST differs`);
  if (!same(within(B.d.comments, x.body).map(squash), within(y.file.comments, y.body).map(squash))) fail(`${where}: the handler body's comments differ`);
  sameNames(B, x.body, y.file, y.body, where);
}

function sameNames(B, xn, yf, yn, where) {
  const ox = outside(B.d, xn, false), oy = outside(yf, yn, true);
  for (const k of new Set([...ox.keys(), ...oy.keys()])) {
    if (ox.get(k) !== oy.get(k)) fail(`${where}: ${k} is ${oy.get(k) ?? 'not named'}, at the base ${ox.get(k) ?? 'not named'}`);
  }
  for (const [k, v] of oy) if (v.startsWith('module ') && !B.moved.has(k)) fail(`${where}: ${k} is a module name of online.js that did not move`);
  for (const [k, v] of ox) if (v.startsWith('module ')) B.used.add(k);
}

// A moved value runs earlier than before, so it must have no effect when it runs.
function pureInit(n) {
  switch (n.type) {
    case 'Literal': case 'Identifier': case 'ArrowFunctionExpression': case 'FunctionExpression': return true;
    case 'TemplateLiteral': return n.expressions.length === 0;
    case 'UnaryExpression': return n.operator === '-' && pureInit(n.argument);
    case 'BinaryExpression': return ['+', '-', '*', '/'].includes(n.operator) && pureInit(n.left) && pureInit(n.right);
    default: return false;
  }
}

/**
 * @param {{ tree: string, base: (p: string) => string|null, cand: (p: string) => string|null,
 *   changed: string[] }} o
 * @returns {string}
 */
export function proveOnlineTable({ tree, base, cand, changed }) {
  const lib = tools();
  try {
    for (const f of changed) {
      if (!GUARDED.test(f)) continue;
      if (f === ONLINE || (f.startsWith(FRAMES_DIR) && f.endsWith('.js'))) continue;
      fail(`other server or client files changed: ${f}`);
    }
    if (base(WIRE) !== cand(WIRE)) fail(`${WIRE} changed`);
    const B = model(lib, base, 'base');
    const C = model(lib, cand, 'cand');
    B.router = baseRouter(B.d);
    B.used = new Set();
    if (base(ONLINE) === cand(ONLINE) && !changed.some((f) => f.startsWith(FRAMES_DIR))) return 'ONLINETABLE: PASS no router change';
    const R = candRouter(C, B);

    const S = C.file(SHARED);
    B.moved = new Map();
    for (const n of S.ast.body) {
      if (n.type === 'ImportDeclaration') continue;
      const d = n.type === 'ExportNamedDeclaration' ? n.declaration : null;
      if (!d || d.type !== 'VariableDeclaration' || d.kind !== 'const' || d.declarations.length !== 1 || d.declarations[0].id.type !== 'Identifier') fail(`cand: ${SHARED}:${n.loc.start.line} is not one exported const`);
      const name = d.declarations[0].id.name;
      const was = B.d.locals.get(name);
      if (!was || was.decl.type !== 'VariableDeclaration' || was.decl.declarations.length !== 1) fail(`cand: ${SHARED} declares ${name}, not a one-name declaration of the base's online.js`);
      if (!same(within(B.d.tokens, was.decl).map(tok), within(S.tokens, d).map(tok)) || shape(was.decl) !== shape(d)) fail(`cand: ${SHARED}: ${name} differs from the base's declaration`);
      if (!pureInit(d.declarations[0].init)) fail(`cand: ${SHARED}: ${name}'s value is not a literal, a function, or arithmetic on names`);
      const ox = outside(B.d, was.decl, false), oy = outside(S, d, false);
      for (const k of new Set([...ox.keys(), ...oy.keys()])) {
        if (k === name) continue;
        if (ox.get(k) !== oy.get(k)) fail(`cand: ${SHARED}: ${name} reads ${k} as ${oy.get(k) ?? 'nothing'}, at the base ${ox.get(k) ?? 'nothing'}`);
      }
      B.moved.set(name, { was, exported: was.stmt.type === 'ExportNamedDeclaration' });
    }
    for (const [local, im] of S.imports) {
      if (im.from.startsWith(FRAMES_DIR) || im.from === ONLINE) fail(`cand: ${SHARED} imports ${im.from}`);
      if (!S.refs.some((r) => r.identifier.name === local && r.resolved?.defs[0]?.type === 'ImportBinding')) fail(`cand: ${SHARED} imports ${local}, which it does not use`);
    }

    const types = new Map();
    const add = (v) => { if (!types.has(v)) types.set(v, { known: true, value: v }); };
    for (const a of B.router.arms) for (const x of nodes(a.test)) if (typeLit(x)) add(x.right.value);
    for (const k of R.entries.keys()) add(k);
    for (const v of ODD_TYPES) add(v);
    const all = [...types.values(), { known: false, value: undefined }];

    let handled = 0;
    const pairs = new Set();
    const reached = new Set();
    for (const t of all) {
      const name = t.known ? JSON.stringify(t.value) : 'a non-string type';
      const xs = baseSteps(B, t);
      const h = t.known ? R.entries.get(t.value) : undefined;
      if (!xs.length) {
        if (h) fail(`type ${name}: the table maps it to ${h.name}, and the base chain runs nothing for it`);
        continue;
      }
      if (!h) fail(`type ${name}: the base chain runs the arm at line ${xs[0].arm.loc.start.line}, and the table has no handler for it`);
      reached.add(h);
      const ys = xs.length === 1 && xs[0].rest == null ? [{ rest: null, body: h.fn.body, file: h.file }] : handlerSteps(h, h.fn.body);
      if (xs.length !== ys.length) fail(`type ${name}: the base runs ${xs.length} arm(s) and ${h.name} ${ys.length}`);
      xs.forEach((x, i) => {
        const key = `${x.arm.loc.start.line} ${h.path}#${h.name}#${i}`;
        if (pairs.has(key)) return;
        sameStep(B, x, ys[i], `type ${name}: ${h.path}:${ys[i].body.loc.start.line}`);
        pairs.add(key);
      });
      handled++;
    }
    for (const h of R.handlers.values()) if (!reached.has(h)) fail(`cand: ${h.path}: ${h.name} is reached by no type`);
    for (const f of changed) {
      if (!f.startsWith(FRAMES_DIR) || !f.endsWith('.js') || cand(f) == null) continue;
      if (!C.files.has(f)) fail(`cand: ${f} is in ${FRAMES_DIR} but the router does not reach it`);
      const f2 = C.file(f);
      if (f !== SHARED && f !== TABLE && f2.ast.body.some((n) => n.type === 'ExportNamedDeclaration' && !R.handlers.has(`${f}#${n.declaration?.id?.name}`))) fail(`cand: ${f} exports a function no table entry lists`);
    }
    for (const k of B.used) if (!B.moved.has(k)) fail(`cand: the base router reads ${k} from online.js, and ${SHARED} does not declare it`);

    restOfOnline(B, C, R);
    const arms = B.router.arms.length;
    return `ONLINETABLE: PASS ${all.length} types: ${arms} base arms, ${R.entries.size} types in ${MAP_NAME}, ${R.handlers.size} handlers, ${pairs.size} arm bodies token-, AST-, comment-, and name-equal, ${handled} types handled, ${B.moved.size} module constants moved; the rest of online.js unchanged`;
  } catch (e) {
    if (e instanceof ProofError) return `ONLINETABLE: FAIL ${e.message}`;
    throw e;
  }
}

function restOfOnline(B, C, R) {
  const moved = [...B.moved.values()].map((x) => x.was.stmt);
  const reExport = C.d.ast.body.filter((n) => n.type === 'ExportNamedDeclaration' && n.source && fromFile(ONLINE, n.source.value) === SHARED);
  const bSkip = [B.router.fr.value.body, ...B.d.ast.body.filter((n) => n.type === 'ImportDeclaration'), ...moved];
  const cSkip = [R.fr.value.body, ...C.d.ast.body.filter((n) => n.type === 'ImportDeclaration'), ...reExport];
  if (!same(outsideAll(B.d.tokens, bSkip).map(tok), outsideAll(C.d.tokens, cSkip).map(tok))) {
    const bt = outsideAll(B.d.tokens, bSkip), ct = outsideAll(C.d.tokens, cSkip);
    const i = bt.findIndex((t, k) => !ct[k] || tok(t) !== tok(ct[k]));
    fail(`cand: ${ONLINE} outside _frame and the imports differs near base line ${bt[i]?.loc?.start?.line ?? 'end'}, cand line ${ct[i]?.loc?.start?.line ?? 'end'}`);
  }
  const lineOf = (f, ns) => new Set(ns.flatMap((n) => Array.from({ length: n.loc.end.line - n.loc.start.line + 1 }, (_, i) => n.loc.start.line + i)));
  const bImpLines = lineOf(B.d, B.d.ast.body.filter((n) => n.type === 'ImportDeclaration'));
  const cImpLines = lineOf(C.d, [...C.d.ast.body.filter((n) => n.type === 'ImportDeclaration'), ...reExport]);
  const lead = (f, stmt) => {
    const out = [];
    const after = f.comments.findIndex((c) => c.end > stmt.start);
    for (let i = (after < 0 ? f.comments.length : after) - 1; i >= 0; i--) {
      const c = f.comments[i];
      const next = out.at(-1)?.loc.start.line ?? stmt.loc.start.line;
      if (c.loc.end.line !== next - 1 || f.text.slice(f.text.lastIndexOf('\n', c.start - 1) + 1, c.start).trim()) break;
      out.push(c);
      if (c.type === 'Block') break;
    }
    return out;
  };
  const bMovedComments = new Set();
  for (const [name, m] of B.moved) {
    const S = C.file(SHARED);
    const sd = S.locals.get(name).stmt;
    const bl = lead(B.d, m.was.stmt), sl = lead(S, sd);
    if (sl.length && !same(bl.slice(0, sl.length).map(squash), sl.map(squash))) fail(`cand: ${SHARED}: ${name}'s comment is not the base's`);
    for (const c of bl.slice(0, sl.length)) bMovedComments.add(c);
    if (!sl.length && within(B.d.comments, m.was.stmt).length) fail(`cand: ${SHARED}: ${name} drops a comment inside it`);
  }
  const keepC = (f, skip, impLines, extra) => f.comments.filter((c) => !skip.some((n) => c.start >= n.start && c.end <= n.end) && !impLines.has(c.loc.start.line) && !extra.has(c)).map(squash);
  const bc = keepC(B.d, bSkip, bImpLines, bMovedComments), cc = keepC(C.d, cSkip, cImpLines, new Set());
  if (!same(bc, cc)) {
    const i = bc.findIndex((c, k) => c !== cc[k]);
    fail(`cand: ${ONLINE}: the comments outside _frame and the imports differ (${JSON.stringify((bc[i] ?? cc[i] ?? '').slice(0, 60))})`);
  }

  const resolve = (f, n) => {
    const v = n.resolved;
    const def = v?.defs[0];
    if (!v) return 'global';
    if (def?.type === 'ImportBinding') {
      const im = f.imports.get(v.name);
      return im.from === SHARED ? `module ${im.imported}` : `import ${im.imported} from ${im.from}`;
    }
    if (v.scope.type === 'module') return `module ${v.name}`;
    return 'local';
  };
  const refsOut = (M, skip) => M.d.refs.filter((r) => !skip.some((n) => r.identifier.start >= n.start && r.identifier.end <= n.end)).map((r) => `${r.identifier.name}=${resolve(M.d, r)}`);
  const rb = refsOut(B, bSkip), rc = refsOut(C, cSkip);
  if (!same(rb, rc)) {
    const i = rb.findIndex((x, k) => x !== rc[k]);
    fail(`cand: ${ONLINE}: a name outside _frame resolves differently (${rb[i]} at the base, ${rc[i]} at the cand)`);
  }
  for (const [local, im] of C.d.imports) {
    const was = B.d.imports.get(local);
    if (was && (was.from !== im.from || was.imported !== im.imported)) fail(`cand: ${ONLINE}: ${local} now comes from ${im.from}, at the base from ${was.from}`);
    if (!was && im.from !== TABLE && !(im.from === SHARED && B.moved.has(im.imported))) fail(`cand: ${ONLINE}: adds the import ${local} from ${im.from}`);
    if (!C.d.refs.some((r) => r.identifier.name === local && r.resolved?.defs[0]?.type === 'ImportBinding')) fail(`cand: ${ONLINE} imports ${local}, which it does not use`);
  }
  for (const r of C.d.refs) if (!r.resolved && !B.d.refs.some((q) => !q.resolved && q.identifier.name === r.identifier.name)) fail(`cand: ${ONLINE}:${r.identifier.loc.start.line}: ${r.identifier.name} is not declared`);

  const exportsOf = (f) => {
    const out = new Map();
    for (const n of f.ast.body) {
      if (n.type === 'ExportDefaultDeclaration' || n.type === 'ExportAllDeclaration') fail(`${f.path}: a default or star export`);
      if (n.type !== 'ExportNamedDeclaration') continue;
      if (n.declaration) {
        const d = n.declaration;
        const names = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : [d.id.name];
        for (const k of names) out.set(k, `module ${k}`);
      }
      for (const s of n.specifiers) {
        const local = s.local.name;
        if (n.source) out.set(s.exported.name, fromFile(f.path, n.source.value) === SHARED ? `module ${local}` : `import ${local} from ${fromFile(f.path, n.source.value)}`);
        else { const im = f.imports.get(local); out.set(s.exported.name, im ? (im.from === SHARED ? `module ${im.imported}` : `import ${im.imported} from ${im.from}`) : `module ${local}`); }
      }
    }
    return out;
  };
  const eb = exportsOf(B.d), ec = exportsOf(C.d);
  for (const k of new Set([...eb.keys(), ...ec.keys()])) if (eb.get(k) !== ec.get(k)) fail(`cand: ${ONLINE} exports ${k} as ${ec.get(k) ?? 'nothing'}, at the base ${eb.get(k) ?? 'nothing'}`);
  for (const [name, m] of B.moved) {
    const stillUsed = rc.some((x) => x === `${name}=module ${name}`);
    if (m.exported && !ec.has(name)) fail(`cand: ${ONLINE} no longer exports ${name}`);
    if (!m.exported && !stillUsed && !B.used.has(name)) fail(`cand: ${SHARED} moves ${name}, which the router never reads`);
  }
  B.exports = eb.size;
}

/** @param {string} tree @param {string} ref @returns {(p: string) => string|null} */
export function gitReader(tree, ref) {
  return (p) => {
    try { return execFileSync('git', ['-C', tree, 'show', `${ref}:${p}`], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
  };
}

function main() {
  const { values: o } = parseArgs({ options: { base: { type: 'string' }, cand: { type: 'string' }, tree: { type: 'string', default: process.cwd() } } });
  if (!o.base) { console.error('usage: onlineTableProof.mjs --base REF [--cand REF] [--tree DIR]   (no --cand: the working tree)'); process.exit(2); }
  const tree = o.tree;
  const git = (...args) => execFileSync('git', ['-C', tree, ...args], { encoding: 'utf8', maxBuffer: 1 << 30 });
  const base = gitReader(tree, o.base);
  let cand;
  let changed;
  if (o.cand) {
    cand = gitReader(tree, o.cand);
    changed = git('diff', '--name-only', o.base, o.cand).split('\n').filter(Boolean);
  } else {
    cand = (p) => (existsSync(join(tree, p)) ? readFileSync(join(tree, p), 'utf8') : null);
    changed = [...git('diff', '--name-only', o.base).split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean);
  }
  const line = proveOnlineTable({ tree, base, cand, changed });
  console.log(line);
  process.exit(line.startsWith('ONLINETABLE: PASS') ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) main();
