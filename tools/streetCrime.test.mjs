// Street crimes: mugging, protection money and moon sugar. The law's numbers and save record, the item law, and the
// host's Steal-mode clicks with the world stubbed out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STREET, wealthOf, muggingChance, purseOf, reportChance, settleMugging, racketChance, duesPerDay, informChance,
  sugarPrice, peddleReportChance, witnessRadius, createStreetBook, questPay, createGiddy,
} from '../src/justice/street/streetLaw.js';
import { createStreetCrimeHost } from '../src/justice/street/streetCrimeHost.js';
import { CRIMES } from '../src/justice/crimes.js';
import { MOON_SUGAR_TEMPLATE, mintMoonSugar, moonSugarHeld } from '../src/items/moonSugar.js';
import { lawTemplate, itemFindings } from '../src/items/itemLaw.js';
import { templateByIndex } from '../src/items/itemTemplates.js';
import { useItem } from '../src/items/useItem.js';

const fixed = (v) => () => v;
const seq = (...vs) => { let i = 0; return () => vs[Math.min(i++, vs.length - 1)]; };

test('mugging chance follows level gap and strength, inside 10..90', () => {
  assert.equal(muggingChance({ level: 10, targetLevel: 10, strength: 50 }), 35);
  assert.equal(muggingChance({ level: 12, targetLevel: 10, strength: 70 }), 35 + 6 + 10);
  assert.equal(muggingChance({ level: 10, targetLevel: 10, strength: 50, giddy: true }), 60);
  assert.equal(muggingChance({ level: 1, targetLevel: 40, strength: 20 }), 10);
  assert.equal(muggingChance({ level: 60, targetLevel: 1, strength: 100 }), 90);
  assert.equal(muggingChance({ level: 7 }), 35, 'an unknown victim counts as the player\'s level');
});

test('purses and moon sugar prices go by how well off the work is', () => {
  assert.equal(wealthOf('noble'), 'rich');
  assert.equal(wealthOf('farmer'), 'common');
  assert.equal(wealthOf('smith'), 'trade');
  assert.equal(wealthOf(null), 'common');
  assert.equal(purseOf('noble', 5, fixed(0)), 30 + 10);
  assert.equal(purseOf('noble', 5, fixed(0.999)), 90 + 10);
  assert.equal(purseOf('beggar', 20, fixed(0.999)), 25);
  assert.equal(purseOf('smith', 3, fixed(0)), 15 + 3);
  for (const job of ['noble', 'smith', 'farmer']) {
    const [lo, hi] = STREET.sugar.price[wealthOf(job)];
    assert.equal(sugarPrice(job, fixed(0)), lo);
    assert.equal(sugarPrice(job, fixed(0.99999)), hi);
  }
});

test('the watch hears of a failed threat always, of a seen one mostly, of an unseen one rarely', () => {
  assert.equal(reportChance({ witnesses: 0, failed: true }), 100);
  assert.equal(reportChance({ witnesses: 0 }), 10);
  assert.equal(reportChance({ witnesses: 1 }), 45);
  assert.equal(reportChance({ witnesses: 3 }), 75);
  assert.equal(reportChance({ witnesses: 50 }), 95);
  assert.equal(peddleReportChance(0), 0);
  assert.equal(peddleReportChance(2), 40);
  assert.ok(witnessRadius(true) < witnessRadius(false));
});

test('settleMugging: a win pays the purse, a loss is reported', () => {
  const win = settleMugging({ level: 10, targetLevel: 10, job: 'smith', witnesses: 0, rng: seq(0.1, 0, 0.9, 0.5) });
  assert.deepEqual(win, { chance: 35, success: true, gold: 25, sugar: 0, reported: false });
  const sweet = settleMugging({ level: 10, targetLevel: 10, job: 'smith', witnesses: 0, rng: seq(0.1, 0, 0.1, 0.05) });
  assert.equal(sweet.sugar, 1);
  assert.equal(sweet.reported, true);
  const loss = settleMugging({ level: 10, targetLevel: 10, rng: seq(0.9, 0.99) });
  assert.equal(loss.success, false);
  assert.equal(loss.gold, 0);
  assert.equal(loss.reported, true);
});

test('protection money: chance, dues, and the risk of holding many shops', () => {
  assert.equal(racketChance({ level: 10, quality: 10, strength: 50 }), 30);
  assert.equal(racketChance({ level: 1, quality: 20, strength: 30 }), 10);
  assert.equal(racketChance({ level: 40, quality: 1, strength: 90 }), 85);
  assert.equal(duesPerDay(1), 6);
  assert.equal(duesPerDay(20), 44);
  assert.equal(duesPerDay(99), 44);
  assert.equal(informChance(1), 8);
  assert.equal(informChance(2), 8);
  assert.equal(informChance(6), 24);
});

test('the street book keeps rackets and spiked kegs, caps a week of dues, and survives a save', () => {
  const b = createStreetBook(null);
  assert.ok(b.start({ key: '123:45', name: 'The Gilded Stall', quality: 10, sugar: false }, 100));
  assert.equal(b.start({ key: '123:45', name: 'again', quality: 1, sugar: false }, 100), null);
  assert.equal(b.start({ key: 'bad key', name: 'x', quality: 1, sugar: false }, 100), null);
  assert.deepEqual(b.collect('123:45', 100), { days: 0, gold: 0, sugar: 0 });
  assert.equal(b.owedDays('123:45', 130), STREET.racket.daysHeld);
  assert.deepEqual(b.collect('123:45', 130), { days: 7, gold: 7 * 24, sugar: 0 });
  assert.equal(b.owedDays('123:45', 130), 0);
  for (let i = 0; i < 10; i++) b.start({ key: `9:${i}`, name: `S${i}`, quality: 5, sugar: i === 0 }, 1);
  assert.equal(b.count, STREET.racket.most);
  assert.ok(b.full());
  assert.ok(b.spike('7:7', 50));
  assert.ok(b.spikedToday('7:7', 50));
  assert.ok(!b.spikedToday('7:7', 51));
  const again = createStreetBook(JSON.parse(JSON.stringify(b.snapshot())));
  assert.deepEqual(again.snapshot(), b.snapshot());
  assert.equal(again.racket('9:0').sugar, true);
  const junk = createStreetBook({ v: 1, rackets: [['1:1', 5, 'x', 0, 'no', 2], ['2:2', 'ok', 999, 1, 3, 4], 'nope'], spiked: [['x', 1], ['3:3', 9]] });
  assert.equal(junk.count, 1);
  assert.equal(junk.racket('2:2').quality, 20);
  assert.ok(junk.spikedToday('3:3', 9));
  assert.equal(createStreetBook({ v: 2, rackets: [['1:1', 'a', 1, 0, 1, 1]] }).count, 0);
});

test('giddiness wears off', () => {
  const g = createGiddy();
  g.set('a', 1000);
  assert.ok(g.is('a', 1000 + STREET.sugar.giddyMinutes - 1));
  assert.ok(!g.is('a', 1000 + STREET.sugar.giddyMinutes));
  assert.ok(!g.is('b', 0));
});

test('moon sugar is a lawful stackable item', () => {
  assert.equal(lawTemplate(MOON_SUGAR_TEMPLATE)?.index, MOON_SUGAR_TEMPLATE);
  assert.equal(templateByIndex(MOON_SUGAR_TEMPLATE)?.name, 'Moon Sugar');
  const it = mintMoonSugar(3);
  assert.deepEqual(itemFindings(it), []);
  assert.equal(moonSugarHeld([it, mintMoonSugar()]), 4);
});

function world(over = {}) {
  const said = [];
  const crimes = [];
  const w = {
    player: { level: 10, items: [], goldPieces: 0, stats: {} },
    drawn: true, night: false, minutes: 10 * 1440 + 600, today: 20_000, tavern: null, inTown: true, answer: true,
    said, crimes, saves: 0,
    ...over,
  };
  const host = createStreetCrimeHost({
    playerEntity: w.player,
    on: () => true,
    drawn: () => w.drawn,
    night: () => w.night,
    now: () => w.minutes,
    say: (t) => said.push(t),
    confirm: async () => w.answer,
    crime: (c) => crimes.push(c),
    tavernHere: () => w.tavern,
    inTown: () => w.inTown,
    saveSoon: () => { w.saves++; },
    today: () => w.today,
    rng: over.rng ?? fixed(0),
  });
  return { w, host };
}
const flush = () => new Promise((r) => setTimeout(r, 0));
const townsperson = (job = 'smith', level = 10, extra = {}) => ({ person: { nameNPC: 'Aldo Vance', pos: [0, 0, 0], ...extra, living: extra.living ?? null, }, pos: [0, 0, 0], job, level });
const living = (job, level, opts = {}) => {
  const struck = [];
  const town = { witnesses: () => opts.witnesses ?? [], pool: [], struck: (p) => struck.push(p), caught: () => {} };
  const person = { nameNPC: 'Mira Hale', pos: [0, 0, 0] };
  person.living = { id: 'L1.h2', town, res: { name: 'Mira Hale', job, level, guard: !!opts.guard } };
  return { target: { person, pos: [0, 0, 0] }, struck };
};

test('mugging with a weapon out takes the purse; sheathed, the click is a pickpocket', async () => {
  const { w, host } = world({ drawn: false });
  const { target } = living('smith', 10);
  assert.equal(host.lean(target, []), false, 'sheathed: townTalk goes on to pickpocket');
  w.drawn = true;
  const { target: t2, struck } = living('smith', 10);
  assert.equal(host.lean(t2, []), true);
  await flush();
  assert.equal(w.player.goldPieces, 900, 'a quest\'s worth at level 10: 150..200 x 6');
  assert.equal(struck.length, 1, 'the victim remembers the threat');
  assert.deepEqual(w.crimes, [CRIMES.Assault], 'rng 0 rolls every chance, the report too');
  assert.ok(host.lean(t2, []));
  await flush();
  assert.equal(w.player.goldPieces, 900, 'one try per person');
});

test('a refused mugging calls the watch, and the watch itself is never mugged', async () => {
  const { w, host } = world({ rng: fixed(0.99) });
  const { target } = living('farmer', 10);
  host.lean(target, []);
  await flush();
  assert.equal(w.player.goldPieces, 0);
  assert.deepEqual(w.crimes, [CRIMES.Assault]);
  const guard = living('guard', 10, { guard: true });
  host.lean(guard.target, []);
  await flush();
  assert.equal(w.crimes.length, 1);
  const cancel = world({ answer: false });
  const t3 = living('smith', 10);
  cancel.host.lean(t3.target, []);
  await flush();
  assert.equal(cancel.w.player.goldPieces, 0);
  assert.equal(t3.target.person.muggedAttempted, undefined, 'saying no keeps the try');
});

test('protection money: lean once, collect each day up to a week, and a shop can talk', async () => {
  const { w, host } = world();
  const shop = { id: 's1', name: 'Keeper', merchant: true, tavern: false, shopKey: '500:7', shopName: 'The Gilded Stall', quality: 10, alchemist: true, others: 0 };
  assert.equal(host.atStaticNpc({ ...shop, merchant: false }), false, 'a plain patron is no shop');
  assert.ok(host.atStaticNpc(shop));
  await flush();
  assert.equal(host.rackets().length, 1);
  assert.equal(w.player.goldPieces, 900, 'the first visit pays a quest\'s worth at once');
  assert.equal(moonSugarHeld(w.player.items), 1, 'an alchemist pays part in moon sugar');
  host.atStaticNpc(shop);
  await flush();
  assert.equal(w.player.goldPieces, 900, 'nothing more the same day');
  w.minutes += 3 * 1440;
  w.drawn = false;
  const safe = world({ rng: fixed(0.5) });
  safe.host.restore(host.snapshot());
  safe.w.minutes = w.minutes;
  safe.w.today = w.today;
  safe.w.drawn = false;
  assert.ok(safe.host.atStaticNpc(shop), 'collecting needs no weapon');
  await flush();
  assert.equal(safe.w.player.goldPieces, 900 + Math.floor(0.5 * 301));
  w.minutes += 1440;
  assert.ok(host.atStaticNpc(shop));
  await flush();
  assert.equal(host.rackets().length, 0, 'rng 0: the keeper went to the watch');
  assert.deepEqual(w.crimes, [CRIMES.Criminal_Conspiracy]);
});

test('moon sugar: palmed and sold in town, offered to the watch, stirred into a keg', async () => {
  const { w, host } = world({ rng: fixed(0.5) });
  w.player.items.push(mintMoonSugar(3));
  w.inTown = false;
  assert.match(host.useSugar(), /town|tavern/);
  w.inTown = true;
  assert.match(host.useSugar(), /Steal mode/);
  const { target } = living('noble', 5);
  assert.ok(host.lean(target, []));
  assert.equal(w.player.goldPieces, Math.round((900 + Math.floor(0.5 * 301)) * 1.25), 'a noble buyer pays a quarter more');
  assert.equal(moonSugarHeld(w.player.items), 2);
  assert.equal(w.crimes.length, 0, 'nobody saw');
  w.drawn = false;
  const { target: t2 } = living('farmer', 5);
  assert.equal(host.lean(t2, []), false, 'the palm is spent after one sale');
  host.useSugar();
  host.lean(living('guard', 9, { guard: true }).target, []);
  assert.deepEqual(w.crimes, [CRIMES.Smuggling]);
  assert.equal(moonSugarHeld(w.player.items), 1);
  host.useSugar();
  const robbed = living('smith', 5);
  robbed.target.person.muggedAttempted = true;
  const goldBefore = w.player.goldPieces;
  assert.ok(host.lean(robbed.target, []));
  assert.equal(w.player.goldPieces, goldBefore, 'a robbed victim will not buy from the robber');
  assert.equal(moonSugarHeld(w.player.items), 1, 'and the sugar stays in the pack');
  w.tavern = { key: '500:9', name: 'The Laughing Goat' };
  assert.equal(host.useSugar(), '');
  assert.equal(moonSugarHeld(w.player.items), 0);
  assert.equal(host.useSugar(), host.useSugar(), 'a keg takes sugar once a day');
  const gold = w.player.goldPieces;
  assert.ok(host.atStaticNpc({ id: 'p1', name: 'Tobin', merchant: false, tavern: true, shopKey: '500:9', shopName: 'x', quality: 5, alchemist: false, others: 3 }));
  assert.ok(w.player.goldPieces > gold);
  const after = w.player.goldPieces;
  host.atStaticNpc({ id: 'p1', name: 'Tobin', merchant: false, tavern: true, shopKey: '500:9', shopName: 'x', quality: 5, alchemist: false, others: 3 });
  assert.equal(w.player.goldPieces, after, 'one purse a patron');
  w.minutes += STREET.sugar.giddyMinutes;
  assert.equal(host.atStaticNpc({ id: 'p2', name: 'Ena', merchant: false, tavern: true, shopKey: '500:9', shopName: 'x', quality: 5, alchemist: false, others: 3 }), false, 'the giggles wear off');
});

test('using moon sugar from the pack reaches the host', () => {
  const { w } = world({ rng: fixed(0.5) });
  const it = mintMoonSugar(1);
  w.player.items.push(it);
  const out = useItem(it, w.player.items, { entity: w.player });
  assert.match(JSON.stringify(out), /Steal mode/);
});

test('street jobs pay a quest\'s worth three times a UTC day, then their small amounts', async () => {
  assert.equal(questPay(1, fixed(0)), 150);
  assert.equal(questPay(1, fixed(0.99999)), 200);
  assert.equal(questPay(4, fixed(0)), 450);
  assert.equal(questPay(60, fixed(0.99999)), 2000, 'the multiplier stops at 10, as for quests');
  assert.equal(questPay(1, fixed(0), 'beggar'), Math.round(150 * 0.75));
  const { w, host } = world({ rng: fixed(0.5) });
  w.player.level = 1;
  const purse = () => { const before = w.player.goldPieces; return () => w.player.goldPieces - before; };
  for (let i = 0; i < 3; i++) {
    w.player.items.push(mintMoonSugar(1));
    host.useSugar();
    const got = purse();
    host.lean(living('smith', 1).target, []);
    assert.equal(got(), 175, `sale ${i + 1} pays a quest's worth`);
  }
  w.player.items.push(mintMoonSugar(1));
  host.useSugar();
  let got = purse();
  host.lean(living('smith', 1).target, []);
  assert.equal(got(), sugarPrice('smith', fixed(0.5)), 'the fourth pays the small price');
  assert.ok(w.said.some((t) => /pay much less until tomorrow/.test(t)));
  const again = world({ rng: fixed(0.5) });
  again.w.player.level = 1;
  again.host.restore(host.snapshot());
  again.w.player.items.push(mintMoonSugar(1));
  again.host.useSugar();
  got = (() => { const b = again.w.player.goldPieces; return () => again.w.player.goldPieces - b; })();
  again.host.lean(living('smith', 1).target, []);
  assert.equal(got(), sugarPrice('smith', fixed(0.5)), 'the count survives a reload');
  again.w.today += 1;
  again.w.player.items.push(mintMoonSugar(1));
  again.host.useSugar();
  got = (() => { const b = again.w.player.goldPieces; return () => again.w.player.goldPieces - b; })();
  again.host.lean(living('smith', 1).target, []);
  assert.equal(got(), 175, 'a new UTC day brings them back');
});
