// Probes notes in the world for Dungeon Masters and storytellers on an isolated local stack with a temporary data
// directory: who may sign a note with another name, who sees the author, and who may remove anyone's note.
// Run: node --test tools/dmNotesServerProbe.mjs (needs `npm --prefix server ci` once).

import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const freePort = () => new Promise((ok) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = /** @type {any} */ (s.address()); s.close(() => ok(port)); }); });
const ROOM = 'interior:m5.1';

let child, data, base;
const out = [];

async function call(path, { token = null, body = {} } = {}) {
  const h = { accept: 'application/json', 'content-type': 'application/json' };
  if (token) h.authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, { method: 'POST', headers: h, body: JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, json, text };
}

before(async () => {
  data = mkdtempSync(join(tmpdir(), 'bunnyfall-dmprobe-'));
  const [accounts, relay, updater] = [await freePort(), await freePort(), await freePort()];
  base = `http://127.0.0.1:${accounts}`;
  child = spawn(process.execPath, [join(root, 'selfhost', 'start.mjs')], {
    cwd: root,
    env: { ...process.env, BUNNYFALL_DATA: data, ACCOUNT_PORT: String(accounts), RELAY_PORT: String(relay), UPDATER_PORT: String(updater), BUNNYFALL_UPDATES: join(data, 'updates'),
      BUNNYFALL_ACCOUNT_VARS: 'DUNGEON_MASTER_HANDLES=probedm,DEVELOPER_HANDLES=probedev' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => out.push(String(d)));
  child.stderr.on('data', (d) => out.push(String(d)));
  const t0 = Date.now();
  for (;;) {
    if (child.exitCode !== null) throw new Error(`the stack stopped:\n${out.join('').slice(-2000)}`);
    try { if ((await fetch(`${base}/v1/health`)).ok) break; } catch { }
    if (Date.now() - t0 > 240_000) throw new Error(`the stack did not start:\n${out.join('').slice(-2000)}`);
    await new Promise((r) => setTimeout(r, 1000));
  }
});

after(() => {
  try { child?.kill('SIGTERM'); } catch { }
  setTimeout(() => { try { rmSync(data, { recursive: true, force: true }); } catch { } }, 3500).unref();
});

async function account(handle) {
  const g = await call('/v1/auth/guest', { body: { label: 'probe', terms: true, privacy: true } });
  assert.equal(g.status, 200, g.text);
  const r = await call('/v1/auth/register', { token: g.json.secret, body: { handle, password: 'probe-password-1', set: true, terms: true, privacy: true } });
  assert.equal(r.status, 200, r.text);
  return g.json.secret;
}
const leave = (token, name, text, extra = {}) => call('/v1/notes/leave', { token, body: { room: ROOM, pos: [1, 0, 2], text, name, signed: true, ...extra } });
const here = (token) => call('/v1/notes/here', { token, body: { room: ROOM } });

test('Dungeon Masters keep the notes; storytellers sign as others; players do neither', async () => {
  const dm = await account('probedm');
  const dev = await account('probedev');
  const lent = await account('probelent');
  const player = await account('probeplayer');
  const reader = await account('probereader');

  // A player cannot sign a note with another name.
  const refused = await leave(player, 'Mira Ashdown', 'Not mine to sign.', { as: 'J.' });
  assert.equal(refused.status, 403, refused.text);
  assert.equal(refused.json?.error, 'note-as-teller');

  // A Dungeon Master can, and a filtered or empty name is refused.
  assert.equal((await leave(dm, 'Old Tam', 'x', { as: '' })).json?.error, 'note-as-name');
  const npc = await leave(dm, 'Old Tam', 'On the dark moon the bars come off. Burn this.', { as: 'J.' });
  assert.equal(npc.status, 200, npc.text);

  // A player's unsigned note.
  const anon = await leave(player, 'Mira Ashdown', 'I saw who opened the gate.', { signed: false });
  assert.equal(anon.status, 200, anon.text);

  // An ordinary reader sees "J." as signed and nobody behind the unsigned note.
  const seen = await here(reader);
  assert.equal(seen.status, 200, seen.text);
  assert.equal(seen.json.staff, false);
  const jr = seen.json.notes.find((n) => n.id === npc.json.id);
  assert.deepEqual([jr.name, jr.signed, jr.npc, 'by' in jr], ['J.', true, true, false]);
  const ar = seen.json.notes.find((n) => n.id === anon.json.id);
  assert.deepEqual([ar.name, ar.signed, 'by' in ar], [null, false, false]);

  // The Dungeon Master keeps them: sees the authors behind both.
  const kept = await here(dm);
  assert.equal(kept.json.staff, true);
  assert.equal(kept.json.notes.find((n) => n.id === npc.json.id).by, 'Old Tam');
  assert.equal(kept.json.notes.find((n) => n.id === anon.json.id).by, 'Mira Ashdown');

  // A storyteller lent the tools may sign as an NPC, but does not keep the notes.
  const grant = await call('/v1/staffcmd/storyteller', { token: dev, body: { to: 'probelent', hours: 2 } });
  assert.equal(grant.status, 200, grant.text);
  const lentNote = await leave(lent, 'Bran', 'A stranger\'s scrawl.', { as: 'A dying courier' });
  assert.equal(lentNote.status, 200, lentNote.text);
  assert.equal((await here(lent)).json.staff, false);
  const lentRemove = await call('/v1/notes/remove', { token: lent, body: { id: anon.json.id } });
  assert.equal(lentRemove.status, 403, lentRemove.text);

  // A player cannot remove another's note; the Dungeon Master can.
  assert.equal((await call('/v1/notes/remove', { token: reader, body: { id: anon.json.id } })).status, 403);
  const removed = await call('/v1/notes/remove', { token: dm, body: { id: anon.json.id } });
  assert.equal(removed.status, 200, removed.text);
  assert.equal((await here(reader)).json.notes.some((n) => n.id === anon.json.id), false);
});
