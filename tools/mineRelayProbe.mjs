// BUNNYFALL (2026-11-26, caverns): THE SHARED MINE, TWO PLAYERS, THE REAL RELAY - the owner: "make the mine shared". Both
// Workers stood in local workerd as the load harness stands them (tools/loadHarness.mjs standServices: a throwaway
// signing pair, every migration), two guest players with realm characters, each the client's own OnlineSession joined
// to one mine's room (net/mine/mineSites.js mineRoomKey), and the room's word checked as both hear it:
//
//   1. both say `hi` and hear the same fresh mine
//   2. A shores a wall; B hears the prop, and B shoring the same wall is refused `taken`
//   2b. A sets a drill (B sees it, cannot empty it), empties it; the signed haul is paid once into A's Stores, never B's
//   2c. the Cartographers' Society's desk: the day's offers, a contract taken, a turn-in short, a title too dear
//   3. both strike one section; the dust, creak and rumble come in order, to both, and the noise calls the same waves
//   4. the section gives: both hear the collapse, the mine reads sealed for an hour, and a strike after it is refused
//   5. a newcomer saying `hi` hears the seal (the client puts them out at once)
//   BUNNYFALL (2026-12-03, deep caverns) 2d. a cavern's rock wall: both swing at it, both hear it break; A reaches a hall
//   and B hears it reached (the rope's word)
//   BUNNYFALL (2026-12-03, cavern boss) 2a. Vaskarra (before any drill runs): both say `den`, she wakes; at her first `stuck` both mine a part
//   (`bp`) and both hear its hp fall; a `bp` once she is free is refused `not-stuck`
//
// The seal's hour and the reset it ends in are the brain's clock (net/mine/mineBrain.js, tools/mineBrain.test.mjs);
// nothing here waits an hour.
//
//   node tools/mineRelayProbe.mjs            (PORT=8870: the account service, the relay on the next port)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { standServices, stopAll, makeBot, setUp, localWebSocket, relayTally, poseAt, LOAD_SERVICE } from './loadHarness.mjs';
import { OnlineSession } from '../src/net/online.js';
import { mineRoomKey } from '../src/net/mine/mineSites.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { MINE_SEAL_S } from '../src/net/mine/mineBrain.js';
import { mineFirstReset } from '../src/net/mine/mineResets.js';
import { contentOn } from '../src/mods/contentOff.js';
import { MINE_CAVERN_PLAN } from '../src/net/mine/mineWire.js';
import { ROCK_SWING_MS } from '../src/net/mine/mineRocks.js';
import { MINE_DRILL } from '../src/net/mine/mineDrill.js';
import { readMineReceipt } from '../src/net/mine/mineReceipt.js';
import { widowDen, widowPartMax, WIDOW_PARTS, WIDOW } from '../src/net/mine/mineWidowLaw.js';
const WIDOW_ACT_MS = WIDOW.actMs + 100;

const PX = 616, PY = 398;
const PORT = Number(process.env.PORT ?? 8870);
const LOOK = Object.freeze({ race: 'Nord', gender: 'male', faceIndex: 0, items: [] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
async function until(fn, ms = 15000, step = 50) { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(step); } return fn(); }

const state = mkdtempSync(join(tmpdir(), 'mine-probe-'));
try {
  const svc = await standServices({ port: PORT }, state);
  const ctx = { svc, runTag: Date.now().toString(36).slice(-5), account: { byRoute: new Map(), at: [] } };
  const o = { cells: 1, edge: 0, registered: 1, fighters: 0, movers: 0, gatherers: 0 };   // registered: a drill's ore is an account's
  const WS = localWebSocket({ port: svc.relayPort, tally: relayTally() });
  const room = mineRoomKey(PX, PY);
  const layout = mineLayout(PY * 1000 + PX, mineFirstReset(contentOn('deepCaverns')));   // the room's first mine: a cavern with the switch on
  console.log(`== two players into ${room}`);
  const players = [];
  for (const n of [0, 1]) {
    const bot = await setUp(makeBot(n, o, ctx), o);
    const heard = [];
    const s = new OnlineSession({ url: `ws://127.0.0.1:${svc.relayPort}`, name: bot.account.name, look: LOOK, id: bot.id, secret: bot.secret, mintToken: bot.minter, WebSocketImpl: WS });
    s.onMine = (w) => heard.push(w);
    s.join(room, poseAt(bot, 0));
    players.push({ bot, s, heard });
  }
  const [A, B] = players;
  check(await until(() => A.s.status === 'open' && B.s.status === 'open' && A.s.mnOk && B.s.mnOk), 'both sessions open on a relay that keeps mines');
  await sleep(500);   // the welcome before the first word

  // 1. hi
  A.s.sendMine('hi', { r: 0, cv: MINE_CAVERN_PLAN }); B.s.sendMine('hi', { r: 0, cv: MINE_CAVERN_PLAN });
  const stA = await until(() => A.heard.find((w) => w.k === 'st')), stB = await until(() => B.heard.find((w) => w.k === 'st'));
  check(stA && stB && stA.st.reset === stB.st.reset && stA.st.stab.length === layout.sections.length, `both hear the mine: reset ${stA?.st.reset}, ${stA?.st.stab.length} sections`);

  // 2. shoring, shared and taken
  const ch = layout.sections[0].chambers[0];
  const w = ch.walls.findIndex((x) => x.weak) >= 0 ? ch.walls.findIndex((x) => x.weak) : 0;
  A.heard.length = 0; B.heard.length = 0;
  A.s.sendMine('prop', { s: 0, c: 0, w, wood: 'oak' });
  const propped = await until(() => B.heard.find((x) => x.k === 'st' && x.st.props.some((p) => p.s === 0 && p.c === 0 && p.w === w && p.wood === 'oak')));
  check(!!propped, `B hears A's oak prop on wall ${w} (section 0's cap ${propped?.st.cap[0]})`);
  B.s.sendMine('prop', { s: 0, c: 0, w, wood: 'pine' });
  check(!!(await until(() => B.heard.find((x) => x.k === 'no' && x.e === 'taken'))), 'B shoring the same wall is refused: taken');

  // 2a. VASKARRA, before any drill runs (a drill left running wears its section down and may seal the mine meanwhile):
  // both stand in her den (the page's `den` word, about once a second), she wakes, charges, sticks
  const den = contentOn('cavernBoss') ? widowDen(layout) : null;
  if (den) {
    check(A.s.widowOk && B.s.widowOk, 'both sessions know the relay keeps her fight');
    A.heard.length = 0; B.heard.length = 0;
    const evs = (h) => h.filter((x) => x.k === 'st').flatMap((x) => x.ev ?? []);
    const say = () => { A.s.sendMine('den', { x: den.c[0] + 2, z: den.c[2] }); B.s.sendMine('den', { x: den.c[0] - 2, z: den.c[2] }); };
    say();
    const beat = setInterval(say, 900);
    try {
      check(!!(await until(() => evs(A.heard).includes('w:wake') && evs(B.heard).includes('w:wake'), 10000)), 'both in the den: she wakes, and both hear it');
      const stuck = await until(() => evs(A.heard).includes('w:stuck') && evs(B.heard).includes('w:stuck'), 60000, 100);
      check(!!stuck, 'she charges and jams in the wall, and both hear it');
      const hp0 = widowPartMax(WIDOW_PARTS[0], 2);
      check([...A.heard].reverse().find((x) => x.k === 'st')?.st.boss?.hp[0] === hp0, 'her starting health scales for two miners in the den');
      A.s.sendMine('bp', { p: 0, n: 7 });
      await sleep(150);
      B.s.sendMine('bp', { p: 0, n: 7 });
      const fell = (h) => [...h].reverse().find((x) => x.k === 'st' && x.st.boss)?.st.boss.hp[0];
      check(!!(await until(() => fell(A.heard) === hp0 - 14 && fell(B.heard) === hp0 - 14, 5000)), `both mine her left leg plate, both hear it fall: ${hp0} -> ${fell(A.heard)}`);
      check([...A.heard].reverse().find((x) => x.k === 'st')?.st.boss?.rc === undefined, 'a fanned state carries no receipts');
      check(!!(await until(() => evs(A.heard).includes('w:free'), 12000)), `she tears free (heard: ${evs(A.heard).filter((e) => !e.startsWith('brood')).join(', ')})`);
      await sleep(WIDOW_ACT_MS);
      A.heard.length = 0;
      A.s.sendMine('bp', { p: 0, n: 7 });
      check(!!(await until(() => A.heard.find((x) => x.k === 'no' && x.e === 'not-stuck'), 5000)), 'mining her once she is free is refused: not-stuck');
    } finally { clearInterval(beat); }
  } else console.log('(no den, or the boss is switched off: 2e skipped)');

  // 2b. THE DRILL: A sets one, waits out two pieces, empties it; the signed receipt is paid once into A's Stores
  const hole = (() => { for (const [s, sec] of layout.sections.entries()) for (const [c, ch] of sec.chambers.entries()) if (ch.holes.length) return { s, c, h: 0, ore: ch.holes[0].ore }; return null; })();
  A.heard.length = 0; B.heard.length = 0;
  A.s.sendMine('drill', { s: hole.s, c: hole.c, h: hole.h });
  check(!!(await until(() => B.heard.find((x) => x.k === 'st' && x.st.drills?.some((d) => d.s === hole.s && d.c === hole.c && d.k === hole.h)))), `B sees A's drill on the ${hole.ore} seam`);
  B.s.sendMine('take', { s: hole.s, c: hole.c, h: hole.h });
  check(!!(await until(() => B.heard.find((x) => x.k === 'no' && x.e === 'not-yours'))), "B emptying A's hopper is refused: not-yours");
  await sleep(MINE_DRILL.perOreS * 2000 + 1500);
  A.s.sendMine('take', { s: hole.s, c: hole.c, h: hole.h });
  const rc = await until(() => A.heard.find((x) => x.k === 'rc'), 10000);
  const claims = readMineReceipt(rc?.r);
  check(!!claims?.signed && claims.n >= 2 && claims.o === hole.ore, `A's haul is signed: ${claims?.n} ${claims?.o}`);
  const pay = (body) => A.bot.fetch(`${LOAD_SERVICE}/v1/mine/haul`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${A.bot.account.secret}` }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json() }));
  const first = await pay({ receipt: rc?.r, character: A.bot.realm.id });
  check(first.status === 200 && first.body.paid === claims?.n, `the account service pays it into the Stores: ${JSON.stringify(first.body)}`);
  const again = await pay({ receipt: rc?.r, character: A.bot.realm.id });
  check(again.status === 200 && again.body.paid === 0 && again.body.why === 'claimed', `carried twice, it pays nothing: ${JSON.stringify(again.body)}`);
  const stolen = await B.bot.fetch(`${LOAD_SERVICE}/v1/mine/haul`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${B.bot.account.secret}` }, body: JSON.stringify({ receipt: rc?.r, character: B.bot.realm.id }) });
  check(stolen.status === 403, `B carrying A's receipt is refused (${stolen.status})`);

  // 2b2. A CREW: B sets a drill naming A as its crew; A empties it, and the haul is A's
  const hole2 = (() => { for (const [s2, sec] of layout.sections.entries()) for (const [c2, ch] of sec.chambers.entries()) for (const [k2] of ch.holes.entries()) if (!(s2 === hole.s && c2 === hole.c && k2 === hole.h)) return { s: s2, c: c2, h: k2 }; return null; })();
  if (hole2) {
    A.heard.length = 0;
    B.s.sendMine('drill', { ...hole2, crew: [A.bot.account.id] });
    await until(() => A.heard.find((x) => x.k === 'st' && x.st.drills?.some((d) => d.s === hole2.s && d.c === hole2.c && d.k === hole2.h)));
    await sleep(MINE_DRILL.perOreS * 1000 + 1500);
    A.s.sendMine('take', hole2);
    const crewRc = readMineReceipt((await until(() => A.heard.find((x) => x.k === 'rc'), 10000))?.r);
    check(!!crewRc?.signed && crewRc.u === A.bot.account.id, `B's crew (A) empties B's drill, the haul A's: ${crewRc?.n} ${crewRc?.o}`);
  }

  // 2b3. A LAMP, set by A, seen by B
  B.heard.length = 0;
  A.s.sendMine('lamp', { s: 0, c: 0 });
  check(!!(await until(() => B.heard.find((x) => x.k === 'st' && x.st.lamps?.some((l) => l.s === 0 && l.c === 0)))), 'B sees the lamp A hung in the first chamber');

  // 2b4. THE MINE KIT for gold, through the realm record: a bot's 100 gold buys no lamp (120); none held is none used
  const kitBuy = await A.bot.realm.session.transact(async (at) => {
    const r = await A.bot.fetch(`${LOAD_SERVICE}/v1/society/kit`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${A.bot.account.secret}` }, body: JSON.stringify({ character: A.bot.realm.id, kit: 'lamp', txn: `probe-kit-${Date.now()}`, id: at.id, lease: at.lease, seq: at.seq }) });
    return { ok: false, status: r.status, body: await r.json() };
  });
  check(kitBuy?.body?.error === 'gold-short', `a lamp the purse cannot pay for is refused by the record: ${JSON.stringify(kitBuy?.body ?? kitBuy)}`);

  // 2c. THE SOCIETY'S DESK on the real service: the day's offers, one taken, a turn-in short (its contract stands), a ware too dear
  const desk = (path, body = {}) => A.bot.fetch(`${LOAD_SERVICE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${A.bot.account.secret}` }, body: JSON.stringify({ character: A.bot.realm.id, ...body }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
  const d0 = await desk('/v1/society');
  check(d0.status === 200 && d0.body.offers?.length === 3 && d0.body.seals === 0, `the Society's desk offers ${d0.body.offers?.map((o) => `${o.n} ${o.ore}`).join(', ')}`);
  const took = await desk('/v1/society/take', { ore: d0.body.offers?.[0]?.ore });
  check(took.status === 200 && took.body.contract?.ore === d0.body.offers?.[0]?.ore, `a contract taken: ${JSON.stringify(took.body.contract)}`);
  const short = await desk('/v1/society/turnin');
  const after = await desk('/v1/society');
  check(short.body.error === 'short' && after.body.contract?.ore === took.body.contract?.ore, `turned in short, it stands (${short.body.held} of ${short.body.n})`);
  const dear = await desk('/v1/society/buy', { ware: 'title:prospector' });
  check(dear.status === 400 && dear.body.error === 'seals-short', `a title with no Seals is refused: ${dear.body.error}`);

  // 2d. A CAVERN'S ROCK WALL, broken by both; a hall reached
  if (layout.rocks?.length) {
    check(A.s.cavernOk && B.s.cavernOk, 'both sessions know the relay keeps caverns');
    A.heard.length = 0; B.heard.length = 0;
    const rock = layout.rocks[0];
    const broken = (h) => h.some((x) => x.k === 'st' && (x.ev ?? []).includes('rock:0'));
    for (let i = 0; i < 80 && !broken(A.heard); i++) {
      (i % 2 ? B : A).s.sendMine('smash', { r: 0, m: 9 });
      await sleep(ROCK_SWING_MS / 2 + 30);   // each socket swings every ROCK_SWING_MS + 60
    }
    await sleep(500);
    const lastA = [...A.heard].reverse().find((x) => x.k === 'st'), lastB = [...B.heard].reverse().find((x) => x.k === 'st');
    check(broken(A.heard) && broken(B.heard) && lastA?.st.rocks?.[0] === 0 && lastB?.st.rocks?.[0] === 0, `rock 0 (${rock.hp} hp) breaks under both, and both hear it`);
    A.s.sendMine('smash', { r: 0, m: 9 });
    check(!!(await until(() => A.heard.find((x) => x.k === 'no' && x.e === 'broken'))), 'a swing at the broken rock is refused: broken');
    A.s.sendMine('smash', { r: 0, m: 9 }); A.s.sendMine('smash', { r: 0, m: 9 });
    check(!!(await until(() => A.heard.find((x) => x.k === 'no' && x.e === 'slow'))), 'two swings at once: the second is refused, slow');
    B.heard.length = 0;
    A.s.sendMine('reach', { h: 0 });
    check(!!(await until(() => B.heard.find((x) => x.k === 'st' && x.st.reached?.includes(0) && (x.ev ?? []).includes('hall:0')))), 'A reaches hall 0, and B hears it reached');
  } else console.log('(this mine has no rock walls: 2d skipped)');


  // 3 and 4. strikes from both, warnings in order, the collapse. BUNNYFALL (2026-12-03, cavern shapes): in a section the
  // steps above left whole (they drill in section 0 and break rock 0), at its chamber with the fewest weak walls - each
  // unpropped weak wall makes a strike cost half again, and a chamber that rolled many gives way before the noise has
  // called three waves.
  const hit = layout.sections.flatMap((sec, s) => sec.chambers.map((ch, c) => ({ s, c, weak: ch.walls.filter((w) => w.weak).length })))
    .filter((t) => t.s !== 0 && t.s !== layout.rocks?.[0]?.s && !(t.s === layout.den?.s && t.c === layout.den?.c)).sort((a, b) => a.weak - b.weak || a.s - b.s || a.c - b.c)[0] ?? { s: 0, c: 0, weak: 0 };
  console.log(`(the collapse is struck at section ${hit.s}, chamber ${hit.c}: ${hit.weak} weak walls)`);
  A.heard.length = 0; B.heard.length = 0;
  const events = (h) => h.filter((x) => x.k === 'st').flatMap((x) => x.ev ?? []);
  for (let i = 0; i < 600 && !events(A.heard).includes('collapse'); i++) {
    (i % 2 ? B : A).s.sendMine('strike', { s: hit.s, c: hit.c });
    await sleep(90);   // two players at about 5.5 a second each: under the relay's gate (MINE_HZ)
  }
  await sleep(500);
  const evA = events(A.heard), evB = events(B.heard);
  const order = ['warn:dust', 'warn:creak', 'warn:rumble', 'collapse'];
  // in order as a run within what A hears (the drill left running in section 0 may warn of its own section in between)
  const inOrder = order.reduce((at, e) => (at < 0 ? -1 : evA.indexOf(e, at) < 0 ? -1 : evA.indexOf(e, at) + 1), 0) > 0;
  check(inOrder, `A hears ${evA.filter((e) => !e.startsWith('wave:')).join(', ')}`);
  check(order.every((e) => evB.includes(e)), `B hears the same: ${evB.filter((e) => !e.startsWith('wave:')).join(', ')}`);
  const wavesA = evA.filter((e) => e.startsWith('wave:')), wavesB = evB.filter((e) => e.startsWith('wave:'));
  check(wavesA.length >= 3 && wavesA.join() === wavesB.join(), `the noise called the same waves to both: ${wavesA.join(', ')}`);
  const last = [...A.heard].reverse().find((x) => x.k === 'st');
  const left = last ? last.st.sealedUntil - Math.floor(Date.now() / 1000) : 0;
  check(left > MINE_SEAL_S - 120 && left <= MINE_SEAL_S, `sealed for about an hour (${left} s left)`);
  A.heard.length = 0;
  A.s.sendMine('strike', { s: 0, c: 0 });
  check(!!(await until(() => A.heard.find((x) => x.k === 'no' && x.e === 'sealed'))), 'a strike on the sealed mine is refused: sealed');

  // 5. a newcomer hears the seal
  const C = { heard: [] };
  const cbot = await setUp(makeBot(2, o, ctx), o);
  C.s = new OnlineSession({ url: `ws://127.0.0.1:${svc.relayPort}`, name: cbot.account.name, look: LOOK, id: cbot.id, secret: cbot.secret, mintToken: cbot.minter, WebSocketImpl: WS });
  C.s.onMine = (x) => C.heard.push(x);
  C.s.join(room, poseAt(cbot, 0));
  await until(() => C.s.status === 'open'); await sleep(500);
  C.s.sendMine('hi', { r: 0, cv: MINE_CAVERN_PLAN });
  const cst = await until(() => C.heard.find((x) => x.k === 'st'));
  check(!!cst && cst.st.sealedUntil > Date.now() / 1000, 'a newcomer saying hi hears the seal');
  for (const p of [...players, C]) p.s.leave?.();
} catch (e) {
  console.error(e); failed++;
} finally {
  stopAll();
  // workerd lets go of its files a moment after it stops (Windows holds them): wait, and retry, so no state is left behind
  await sleep(1500);
  try { rmSync(state, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch (e) { console.warn(`left ${state}: ${e?.message ?? e}`); }
}
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
