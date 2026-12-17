#!/usr/bin/env node
// C5: the co-op moves seen on both screens. Two online players (tools/lib/onlinePair.mjs) form a party; one crouches,
// the other sees the springboard mark and jumps off them; then one throws the other. Each move's lines and sounds must
// reach both players, and the thrown player must fly. Cover is left to tools/coopMoves.test.mjs (it needs a shield,
// a drawn weapon and a held Guard button).
// Usage: ARENA2_PATH=<dir> node tools/coopPairProbe.mjs  (env: PORT SVC_PORT)
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { standPair, until, sleep, settleInput, gameKey } from './lib/onlinePair.mjs';

const ROOT = process.env.TREE || fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 5253);
const SVC_PORT = Number(process.env.SVC_PORT || 8876);

// Probe-only seams in the online host: the co-op lines and sounds as they are said and played, and a handle.
export const COOP_PAIR_EDITS = Object.freeze([{ file: 'src/scenes/world.js', edits: [
  ["  addEventListener('keydown', (e) => {\n", "  window.__inputState = () => ({ held: !!modes?.overlayHeld, talk: !!townTalk.overlayActive, live: !!_worldKeysLive, focus: document.hasFocus(), keys: [...keys] });\n  window.__gameKey = (code, down) => { if (down) { keys.add(code); noteKeyDown(latch.edge, code, false); } else { keys.delete(code); noteKeyUp(latch.edge, code); } return [...keys]; };\n  addEventListener('keydown', (e) => {\n"],
] }, { file: 'src/net/onlineWorld.js', edits: [
  ['    say: (l) => townTalk.say(l), sound: (kind) => playCoopSound(kind), now: () => performance.now() / 1000,',
    '    say: (l) => { (window.__coopSaid ??= []).push(l); townTalk.say(l); }, sound: (kind) => { (window.__coopSounds ??= []).push(kind); playCoopSound(kind); }, now: () => performance.now() / 1000,'],
  ['  let _noAccountSaid = false;\n', `  let _noAccountSaid = false;
  window.__coopProbe = {
    me: () => shared.online?.id ?? null,
    peers: () => (peersNear() ?? []).map((p) => ({ id: p.id, gd: p.gd ?? 0, feet: p.feet })),
    invite: (peer) => !!socialLink()?.sendSocial({ k: 'party.invite', peer }),
    accept: () => { const inv = shared.social?.liveInvites?.()[0]; return inv ? !!socialLink()?.sendSocial({ k: 'party.accept', party: inv.party }) : false; },
    mate: (id) => isPartyMate(id), throwAt: (id) => coopThrow().throwAt(id), marks: () => coopThrow().marks(guardState().up),
    crouching: () => !!player.crouching, pos: () => [...player.pos], said: () => window.__coopSaid ?? [], sounds: () => window.__coopSounds ?? [],
  };
`],
] }]);

async function main() {
  const pair = await standPair({ root: ROOT, port: PORT, svcPort: SVC_PORT, edits: [{ name: 'coop-pair-probe', table: COOP_PAIR_EDITS }] });
  const [a, b] = pair.players;
  const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
  const results = [];
  const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); results.push(!!ok); return !!ok; };
  try {
    const ids = { a: await ev(a, () => window.__coopProbe.me()), b: await ev(b, () => window.__coopProbe.me()) };
    await until(a.page, (id) => window.__coopProbe.peers().some((p) => p.id === id), ids.b, { what: 'the first sees the second', timeout: 300000 });
    await until(b.page, (id) => window.__coopProbe.peers().some((p) => p.id === id), ids.a, { what: 'the second sees the first', timeout: 300000 });
    console.log('== a party');
    await ev(a, (id) => window.__coopProbe.invite(id), ids.b);
    await until(b.page, () => window.__coopProbe.accept(), null, { what: 'the invite reaching the second', timeout: 120000, every: 2000 });
    await until(a.page, (id) => window.__coopProbe.mate(id), ids.b, { what: 'the first seeing a party mate', timeout: 120000 });
    await until(b.page, (id) => window.__coopProbe.mate(id), ids.a, { what: 'the second seeing a party mate', timeout: 120000 });
    check(true, 'party formed on both');

    for (const p of [a, b]) { const up = await settleInput(p.page); if (up) console.log(`   ${p.label}: still up: ${up}`); }
    console.log('== springboard');
    const at = await ev(a, () => window.__coopProbe.pos());
    await ev(b, (p) => window.__warpTo([p[0] + 0.7, p[1], p[2]], 0), at);
    await sleep(3000);
    await gameKey(b.page, 'KeyC');
    await until(b.page, () => window.__coopProbe.crouching(), null, { what: 'the second crouching', timeout: 60000 })
      .catch(async (e) => { console.log(`   the second: overlay ${await ev(b, () => window.__overlayKind?.() ?? null)}, focus ${await ev(b, () => document.activeElement?.tagName ?? null)}, input ${JSON.stringify(await ev(b, () => window.__inputState?.()))}`); throw e; });
    const spring = await until(a.page, () => window.__coopProbe.marks().spring, null, { what: 'the springboard mark on the first', timeout: 60000 }).catch(() => false);
    check(spring, 'the first sees the springboard mark (a crouching mate beside)');
    await gameKey(a.page, 'Space', 2500);
    const leapt = await until(a.page, () => window.__coopProbe.said().some((l) => /You leap off/.test(l)), null, { what: 'the leap', timeout: 60000 }).catch(() => false);
    check(leapt, 'the first leaps off the second');
    check(await until(b.page, () => window.__coopProbe.said().some((l) => /leaps off you/.test(l)), null, { what: 'the base told', timeout: 60000 }).catch(() => false), 'the second is told: leaps off you');
    check((await ev(a, () => window.__coopProbe.sounds())).includes('spring') && (await ev(b, () => window.__coopProbe.sounds())).includes('spring'), 'both hear the springboard');
    await gameKey(b.page, 'KeyC');
    await sleep(3000);

    console.log('== throw');
    let thrown = false;
    for (let k = 0; k < 8 && !thrown; k++) {
      const p = await ev(a, () => window.__coopProbe.pos());
      const yaw = (k * Math.PI) / 4;
      await ev(a, (y) => window.__look(y, 0), yaw);
      await ev(b, ([q, y]) => window.__warpTo([q[0] + Math.sin(y) * 0.8, q[1], q[2] + Math.cos(y) * 0.8], y), [p, yaw]);
      await sleep(3000);
      const before = await ev(b, () => window.__coopProbe.pos());
      await ev(a, (id) => window.__coopProbe.throwAt(id), ids.b);
      const word = await until(a.page, () => window.__coopProbe.said().find((l) => /You throw|can't be thrown/.test(l)) ?? null, null, { what: 'the answer', timeout: 60000 }).catch(() => null);
      if (word && /You throw/.test(word)) {
        thrown = true;
        await sleep(3000);
        const after = await ev(b, () => window.__coopProbe.pos());
        check(Math.hypot(after[0] - before[0], after[2] - before[2]) > 1, `the second flew ${Math.hypot(after[0] - before[0], after[2] - before[2]).toFixed(2)} m`);
      } else await ev(a, () => { window.__coopSaid = []; });
    }
    check(thrown, 'a throw the thrown player\'s game allowed');
    check(await ev(b, () => window.__coopProbe.said().some((l) => /throws you/.test(l))), 'the second is told: throws you');
    check((await ev(a, () => window.__coopProbe.sounds())).includes('throw') && (await ev(b, () => window.__coopProbe.sounds())).includes('throw'), 'both hear the throw');
    const errors = [...a.errors, ...b.errors];
    check(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 4).join(' | ')}` : ''}`);
    return results.every(Boolean);
  } finally { await pair.close(); }
}

if (isMain(import.meta.url)) {
  main().then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(`\nthe co-op pair probe failed: ${e?.stack ?? e}`); process.exit(2); });
}
