// "Read the guestbook" through the real account client (src/net/accountClient.js accountHomes), whose answer is
// { ok, data, status }: the service's lines are in `data` (src/homes/guestbook.js pressGuestbook). Before, the window read
// `r.lines`, threw, and the catch said the game was offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { accountHomes, SESSION_KEY, SERVICE_KEY } from '../src/net/accountClient.js';
import { pressGuestbook, GUESTBOOK_VERB } from '../src/homes/guestbook.js';

const storage = (seed) => { const m = new Map(Object.entries(seed)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const homesOver = (answer) => accountHomes({
  fetch: async () => new Response(JSON.stringify(answer), { status: 200, headers: { 'content-type': 'application/json' } }),
  storage: storage({ [SESSION_KEY]: JSON.stringify({ id: 'acct-ann', name: 'Ann', secret: 's'.repeat(32) }), [SERVICE_KEY]: 'https://accounts.example.invalid' }),
});
const press = (api) => new Promise((resolve) => {
  const said = [];
  pressGuestbook(GUESTBOOK_VERB.read, { api, mapId: 1, buildingKey: 2, name: 'Ann',
    show: (w) => resolve({ window: w, said }), say: (s) => { said.push(s); resolve({ window: null, said }); }, refusal: (w) => `refused:${w}` });
});

test('the owner reads the signatures the service sent', async () => {
  const { window, said } = await press(homesOver({ ok: true, lines: [{ name: 'Bea', text: 'Lovely hearth.', at: 1 }] }));
  assert.deepEqual(said, [], 'no refusal');
  assert.ok(window, 'the guestbook opens');
  assert.deepEqual(window.lines.slice(1), ['Bea: Lovely hearth.']);
});

test('an empty guestbook says so; a refusal is still a refusal', async () => {
  const empty = await press(homesOver({ ok: true, lines: [] }));
  assert.equal(empty.window.lines.length, 2);
  const api = { guestbookRead: async () => ({ ok: false, error: 'guestbook-not-yours' }) };
  assert.deepEqual((await press(api)).said, ['refused:guestbook-not-yours']);
});
