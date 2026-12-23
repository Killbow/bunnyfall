// The Embrace: a vampire player offers another player their bloodline over the coop frame (systems/vampire/embrace.js).
// Two managers in one process, joined by real coop frames through wire.js parseClient, each acting on its own
// character: the receiver's fever starts with the bloodline chosen, so the turn needs no Court.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmbrace, takeEmbrace, embraceRefusal, EMBRACE_RANGE_M, EMBRACE_ASK_TTL_MS } from '../src/systems/vampire/embrace.js';
import { INFECTION, VAMPIRE_CLANS, infectionStep, deployInfection, liveInfection } from '../src/afflictions/infection.js';
import { turnMayProceed } from '../src/systems/vampire/bloodlineLeaf.js';
import { createVampirismCurse } from '../src/afflictions/vampirism.js';
import { parseClient, validCoopData, relaySupportsEmbrace, RELAY_VERSION } from '../src/net/wire.js';
import { socialMenuRows } from '../src/ui/socialMenu.js';

const person = (over = {}) => ({ isPlayer: true, level: 5, activeEffects: [], ...over });

function pair({ gap = 2, relay = true, turnerClan = VAMPIRE_CLANS.Vraseth, receiver = person() } = {}) {
  let now = 1000;
  const turner = person();
  if (turnerClan) createVampirismCurse(turner, turnerClan);
  const sides = { A: { id: 'playerA1', ent: turner, said: [], sent: [] }, B: { id: 'playerB1', ent: receiver, said: [], sent: [] } };
  const mgrs = {};
  for (const [me, other] of [['A', 'B'], ['B', 'A']]) {
    const s = sides[me], o = sides[other];
    mgrs[me] = createEmbrace({
      send: (d) => { const f = parseClient(JSON.stringify({ t: 'coop', data: d }), { hasHello: true }); if (f.error) return false; s.sent.push(f.data); mgrs[other].receive(s.id, f.data); return true; },
      ready: () => relay,
      myClan: () => s.ent.racialOverride?.racial === 'vampirism' ? s.ent.racialOverride.clan : null,
      distance: (peer) => (peer === o.id ? gap : Infinity),
      take: (clan) => takeEmbrace(s.ent, clan, { day: 10, regionIndex: 17 }),
      refusal: () => embraceRefusal(s.ent),
      name: (id) => (id === 'playerA1' ? 'Ada' : 'Bo'), clanName: (c) => `clan${c}`,
      say: (l) => s.said.push(l), now: () => now,
    });
  }
  return { ...sides, mA: mgrs.A, mB: mgrs.B, wait: (ms) => { now += ms; } };
}

test('a vampire offers, the player accepts, and their fever carries the bloodline', () => {
  const p = pair();
  assert.deepEqual(p.mA.actionsFor('playerB1').embraceRow.enabled, true);
  assert.deepEqual(p.mB.actionsFor('playerA1'), {}, 'no row for a mortal with no offer');
  assert.equal(p.mA.offer('playerB1'), true);
  assert.deepEqual(p.A.sent[0], { to: 'playerB1', k: 'embrace', n: VAMPIRE_CLANS.Vraseth });
  assert.equal(p.mB.asks().length, 1, 'the prompt has the offer');
  assert.equal(p.mB.actionsFor('playerA1').embraceRow.k, 'embrace.accept');
  assert.equal(liveInfection(p.B.ent), null, 'nothing happens before the answer');
  assert.equal(p.mB.accept('playerA1'), true);
  const fever = liveInfection(p.B.ent);
  assert.equal(fever.infection, INFECTION.Vampirism);
  assert.equal(fever.chosenClan, VAMPIRE_CLANS.Vraseth, 'the turner\'s bloodline');
  assert.equal(fever.startingDay, 10);
  assert.equal(turnMayProceed(fever), true, 'no Court visit is needed');
  assert.equal(p.A.said.at(-1).includes('drinks from you'), true);
  assert.equal(p.mA.outgoing, null);
  assert.equal(p.mB.asks().length, 0);
});

test('the fever then turns the player into the turner\'s clan, on the classic schedule', () => {
  const p = pair({ turnerClan: VAMPIRE_CLANS.Selenu });
  p.mA.offer('playerB1'); p.mB.accept('playerA1');
  const fever = liveInfection(p.B.ent);
  assert.equal(infectionStep(fever, 11).kind, 'dream');
  fever.dreamPlayed = true;
  assert.equal(infectionStep(fever, 13).kind, 'idle', 'still in the fever');
  assert.equal(infectionStep(fever, 14).kind, 'death');
  const pending = deployInfection(fever, p.B.ent, { clanOf: () => VAMPIRE_CLANS.Lyrezi });
  assert.equal(pending.clan, VAMPIRE_CLANS.Selenu, 'the chosen bloodline wins over the region\'s clan');
});

test('declining, or letting the offer lapse, changes nothing and tells the turner', () => {
  const p = pair();
  p.mA.offer('playerB1');
  assert.equal(p.mB.decline('playerA1'), true);
  assert.equal(liveInfection(p.B.ent), null);
  assert.match(p.A.said.at(-1), /turned down/);
  p.mA.offer('playerB1');
  p.wait(EMBRACE_ASK_TTL_MS + 6000);
  p.mB.tick(); p.mA.tick();
  assert.equal(p.mB.asks().length, 0);
  assert.match(p.A.said.at(-1), /lapsed/);
  assert.equal(p.mB.accept('playerA1'), false, 'a lapsed offer cannot be taken');
});

test('only a vampire gets the row, only near, one offer at a time, and only on a new relay', () => {
  assert.deepEqual(pair({ turnerClan: null }).mA.actionsFor('playerB1'), {});
  const far = pair({ gap: EMBRACE_RANGE_M + 1 });
  assert.equal(far.mA.actionsFor('playerB1').embraceRow.enabled, false);
  assert.equal(far.mA.offer('playerB1'), false);
  const old = pair({ relay: false });
  assert.equal(old.mA.actionsFor('playerB1').embraceRow.enabled, false);
  assert.equal(old.mA.offer('playerB1'), false);
  const p = pair();
  p.mA.offer('playerB1');
  assert.equal(p.mA.actionsFor('playerB1').embraceRow.enabled, false, 'waiting for the answer');
  assert.equal(p.mA.offer('playerB1'), false);
});

test('the receiver refuses what their character cannot take, and says why', () => {
  const vamp = person(); createVampirismCurse(vamp, VAMPIRE_CLANS.Lyrezi);
  assert.equal(embraceRefusal(vamp), 'vampire');
  assert.equal(embraceRefusal(person({ level: 1 })), 'young');
  assert.equal(embraceRefusal(person({ racialOverride: { racial: 'lycanthropy' } })), 'cursed');
  const p = pair({ receiver: vamp });
  p.mA.offer('playerB1');
  assert.equal(p.mB.asks().length, 0, 'never asked');
  assert.deepEqual(p.B.sent.at(-1), { to: 'playerA1', k: 'noembrace', n: 3 });
  assert.match(p.A.said.at(-1), /a vampire already/);
});

test('a bitten player with no clan yet takes the bloodline on the fever they have; a promised one refuses', () => {
  const bitten = person();
  bitten.activeEffects.push({ kind: 'disease', infection: INFECTION.Vampirism, startingDay: 3, deployed: false });
  assert.equal(takeEmbrace(bitten, VAMPIRE_CLANS.Haarvenu), null);
  assert.equal(bitten.activeEffects.length, 1, 'no second fever');
  assert.equal(bitten.activeEffects[0].chosenClan, VAMPIRE_CLANS.Haarvenu);
  assert.equal(bitten.activeEffects[0].startingDay, 3, 'the fever keeps its own clock');
  assert.equal(embraceRefusal(bitten), 'promised');
});

test('the answer is checked again when given: walking away keeps the offer open', () => {
  const p2 = pair({ gap: EMBRACE_RANGE_M + 2 });
  p2.mB.receive('playerA1', { k: 'embrace', n: VAMPIRE_CLANS.Vraseth });
  assert.equal(p2.mB.accept('playerA1'), false);
  assert.equal(p2.mB.asks().length, 1, 'still there to answer up close');
  assert.equal(liveInfection(p2.B.ent), null);
});

test('the wire carries the Embrace bounded, and the menu shows its row', () => {
  assert.deepEqual(validCoopData({ to: 'playerB1', k: 'embrace', n: 150, x: 1 }), { to: 'playerB1', k: 'embrace', n: 150 });
  for (const bad of [{ to: 'playerB1', k: 'embrace' }, { to: 'playerB1', k: 'embrace', n: 149 }, { to: 'playerB1', k: 'embrace', n: 159 }, { to: 'playerB1', k: 'noembrace', n: 99 }])
    assert.equal(validCoopData(bad), null, JSON.stringify(bad));
  assert.deepEqual(validCoopData({ to: 'playerB1', k: 'embraced' }), { to: 'playerB1', k: 'embraced' });
  assert.equal(relaySupportsEmbrace('world310'), false, 'an older relay closes on unknown coop kinds');
  assert.equal(relaySupportsEmbrace(RELAY_VERSION), true);
  const rows = socialMenuRows({ peerId: 'playerB1', embraceRow: { label: 'Offer the Embrace', k: 'embrace.offer', enabled: true } });
  assert.deepEqual(rows.find((r) => r.key === 'embrace').act, { k: 'embrace.offer', peer: 'playerB1' });
});
