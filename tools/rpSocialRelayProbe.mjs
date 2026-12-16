#!/usr/bin/env node
// Three online clients on a local relay and account service check the roleplay lane end to end. RP1 D3: Ann contests
// Bea while Cid, who blocked Ann, looks on; Cid sees nothing of either. RP5: Ann sits and kneels; Bea's drawn pose of Ann
// carries the ground pose and loses it when Ann stands.
// Each client is the real OnlineSession and the real /contest handler (rp/rolls/rpRolls.js) over a ChatLog whose
// block list is Cid's. Usage: node tools/rpSocialRelayProbe.mjs (env SVC_PORT). Exit 1 on a failed check.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { standServices, stopAll, localFetch, localWebSocket, relayTally, botStorage, LOAD_SERVICE } from './loadHarness.mjs';
import { OnlineSession } from '../src/net/online.js';
import { ChatLog } from '../src/net/chat.js';
import { accountTokenMinter, SESSION_KEY, SERVICE_KEY } from '../src/net/accountClient.js';
import { realmIo, realmCreate } from '../src/saves/realmSaves.js';
import { ACCEPTED } from '../src/net/legalLaw.js';
import { installRpRolls } from '../src/rp/rolls/rpRolls.js';

const SVC_PORT = Number(process.env.SVC_PORT || 8874);
const ROOM = 'interior:m1001.1';
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const LOOK = Object.freeze({ race: 'Nord', gender: 'male', faceIndex: 0, items: [] });

async function until(fn, what, ms = 30000) {
  const t0 = Date.now();
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`${what}: not within ${ms / 1000} s`);
    await sleep(100);
  }
}

async function main() {
  const state = mkdtempSync(join(tmpdir(), 'rp-block-probe-'));
  let failed = 0;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
  try {
    const svc = await standServices({ port: SVC_PORT }, state);
    const WS = localWebSocket({ port: svc.relayPort, tally: relayTally() });
    const client = async (label, n) => {
      const fetch = localFetch({ port: svc.accountPort, ip: `10.7.0.${n}` });
      const made = await fetch(`${LOAD_SERVICE}/v1/auth/guest`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label, ...ACCEPTED }) }).then((r) => r.json());
      if (!made?.secret) throw new Error(`no guest for ${label} (${JSON.stringify(made)})`);
      const storage = botStorage({ [SESSION_KEY]: JSON.stringify({ secret: made.secret, id: made.id, name: made.name }), [SERVICE_KEY]: LOAD_SERVICE });
      const c = await realmCreate(realmIo({ fetch, storage }), label, null);
      if (!c.ok) throw new Error(`no realm character for ${label} (${c.error})`);
      const minter = accountTokenMinter({ fetch, storage, character: () => c.data.id });
      const id = `probe${label}${n}`.padEnd(12, 'x');
      const online = new OnlineSession({ url: `ws://127.0.0.1:${svc.relayPort}`, name: label, look: LOOK, id, secret: `probesecret${label}`.padEnd(24, 'q'), mintToken: minter, WebSocketImpl: WS });
      const chatLog = new ChatLog();
      const shared = { online, chatLog, peersNear: () => [...online.peers.keys()].map((pid) => ({ id: pid, feet: [1, 0, 1] })), player: { feetAt: () => [1, 0, 1] } };
      online.join(ROOM, { x: 1, y: 0, z: 1, yaw: 0 });
      installRpRolls(shared);
      await until(() => online.status === 'open' && online.rprOk, `${label}'s session open`);
      return { label, account: made.id, online, chatLog, shared };
    };
    const ann = await client('Ann', 1), bea = await client('Bea', 2), cid = await client('Cid', 3);
    await until(() => [ann, bea, cid].every((c) => c.online.peers.size >= 2), 'everyone in the room');
    const lines = (c) => c.chatLog.tab('local').messages.map((m) => m.text);

    console.log('== control: Ann rolls a check, Cid not blocking yet');
    cid.chatLog.hears = null;
    ann.online._send({ t: 'rpr', k: 'check', s: 0, v: 50, md: 0 });
    await until(() => lines(cid).length, 'Cid hearing Ann\'s check');
    check(true, 'unblocked, Cid hears Ann\'s check (the room reaches Cid)');
    cid.chatLog.tab('local').messages.length = 0;
    cid.chatLog.hears = (sub) => sub !== ann.account;
    await sleep(1500);
    console.log('== Ann contests Bea');
    ann.online._send({ t: 'rpr', k: 'ask', to: bea.online.id, s: 0, v: 50, md: 0, ts: 1 });
    await until(() => lines(bea).some((l) => /challenges/.test(l)), 'Bea hearing the ask');
    await sleep(500);
    check(!lines(cid).length, `Cid (blocked Ann) sees no ask: ${JSON.stringify(lines(cid))}`);
    console.log('== Bea accepts');
    bea.online._send({ t: 'rpr', k: 'ans', to: ann.online.id, ok: true, v: 40, md: 0 });
    await until(() => lines(ann).some((l) => /contests/.test(l)), 'Ann hearing the result');
    await until(() => lines(bea).some((l) => /contests/.test(l)), 'Bea hearing the result');
    await sleep(500);
    check(lines(ann).some((l) => /contests/.test(l)), 'Ann sees the result');
    check(lines(bea).some((l) => /contests/.test(l)), 'Bea sees the result');
    check(!lines(cid).length, `Cid sees no result: ${JSON.stringify(lines(cid))}`);
    console.log('== RP5: Ann sits on the ground, then kneels, then stands');
    const seen = () => bea.online.peers.get(ann.online.id)?.shown?.gp;
    const pose = { x: 1, y: 0, z: 1, yaw: 0, pitch: 0, mv: 0 };
    for (const [gp, want] of [[0, undefined], [1, 1], [2, 2], [0, undefined]]) {
      const t0 = Date.now();
      const sent = () => { if (Date.now() - t0 < 3000) ann.online.sendPose({ ...pose }, gp ? { gp } : {}); bea.online.tick(); return seen() === want; };
      try { await until(sent, `Bea drawing Ann with gp ${want}`, 10000); check(true, `Bea draws Ann with gp ${want}`); } catch (e) { check(false, `${e.message} (saw ${seen()})`); }
    }
    for (const c of [ann, bea, cid]) c.online.leave?.();
  } catch (e) {
    console.log(`FAIL ${e.message}`);
    failed++;
  } finally {
    stopAll();
    try { rmSync(state, { recursive: true, force: true }); } catch { }
  }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
}
main();
