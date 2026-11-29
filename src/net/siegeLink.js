// @ts-check
import { SIEGE_THRONE, SIEGE_BANNER_NAMES, SIEGE_SPECTATORS_MAX, SIEGE_NPC_KINDS, siegeNextWave, siegeWaveMs, siegeNpcAt, isSiegeNpcId } from './siegeRef.js';
import { heraldryOf } from './heraldryLaw.js';
import { marksText } from './marksLaw.js';
import { heraldryByTag } from './heraldryIndex.js';

/**
 * @typedef {{ hp: number, max: number, down: boolean, side: 'attack'|'defend'|null }} SiegeFighter
 * @typedef {{ banners: ReadonlyArray<ReadonlyArray<number>>, throne: number, startMs: number, endMs: number,
 *   counts: ReadonlyArray<number>, roll: Readonly<Record<string, SiegeFighter>>, end: { r: string, a: number }|null,
 *   receipt: string|null, no: string|null, heardAt: number, fellAt: Readonly<Record<string, number>>,
 *   gate: ReadonlyArray<number>|null, ram: ReadonlyArray<number>|null, walls: number,
 *   npcs: ReadonlyArray<SiegeNpc>, revolt: boolean }} SiegeState
 * @typedef {{ id: string, kind: string, hp: number, max: number, x: number, z: number, tx: number, tz: number, at: number,
 *   down: boolean, atk: number, hurtAt: number }} SiegeNpc
 */
/** @type {Readonly<SiegeState>} */
export const SIEGE_STATE_EMPTY = Object.freeze({
  banners: Object.freeze([]), throne: 0, startMs: 0, endMs: 0, counts: Object.freeze([0, 0, 0]), roll: Object.freeze({}),
  end: null, receipt: null, no: null, heardAt: 0, fellAt: Object.freeze({}), gate: null, ram: null, walls: 0,
  npcs: Object.freeze([]), revolt: false,
});
const stopped = (n, now) => { const [x, z] = siegeNpcAt(n, now); return { x, z, tx: x, tz: z, at: now }; };
const npcMoved = (s, id, f) => s.npcs.map((n) => (n.id === id ? { ...n, ...f(n) } : n));
export const siegeNpcShown = (n, now) => siegeNpcAt(n, now);
/** @type {ReadonlyArray<'attack'|'defend'|null>} */
const SIDE = [null, 'attack', 'defend'];

/**
 * @param {Readonly<SiegeState>} s
 * @param {any} g
 * @param {number} now
 * @returns {Readonly<SiegeState>}
 */
export function foldSiege(s, g, now) {
  if (!g) return s;
  switch (g.k) {
    case 'st': {
      /** @type {Record<string, SiegeFighter>} */
      const roll = {};
      for (const [id, hp, max, down, side] of g.f) roll[id] = { hp, max, down: down === 1, side: SIDE[side ?? 0] ?? null };
      return { ...s, roll, heardAt: now };
    }
    case 'hp': {
      if (isSiegeNpcId(g.id)) return { ...s, npcs: npcMoved(s, g.id, (n) => ({ hp: g.h, max: g.m, down: g.h > 0 ? n.down : true, hurtAt: g.h < n.hp ? now : n.hurtAt })), heardAt: now };
      const was = s.roll[g.id];
      return { ...s, roll: { ...s.roll, [g.id]: { hp: g.h, max: g.m, down: g.h > 0 ? false : (was?.down ?? false), side: was?.side ?? null } }, heardAt: now };
    }
    case 'fell': {
      if (isSiegeNpcId(g.id)) return { ...s, npcs: npcMoved(s, g.id, (n) => ({ ...stopped(n, now), hp: 0, down: true, atk: 0 })), heardAt: now };
      const was = s.roll[g.id];
      return { ...s, roll: { ...s.roll, [g.id]: { hp: 0, max: was?.max ?? 0, down: true, side: was?.side ?? null } }, fellAt: { ...s.fellAt, [g.id]: now }, heardAt: now };
    }
    case 'up': {
      const was = s.roll[g.id];
      return { ...s, roll: { ...s.roll, [g.id]: { hp: was?.max ?? 0, max: was?.max ?? 0, down: false, side: was?.side ?? null } }, heardAt: now };
    }
    case 'f': return { ...s, banners: g.b, throne: g.th, startMs: g.s, endMs: g.e, counts: g.n, gate: g.g ?? null, ram: g.r ?? null, walls: g.w ?? 0, heardAt: now,
      npcs: (g.np ?? []).map(([id, code, hp, max, x, z, tx, tz, down, atk]) => {
        const was = s.npcs.find((n) => n.id === id) ?? null;
        // A fighter already down keeps its fall time, since every frame carries the fallen and would replay it.
        if (was?.down && down === 1) return { ...was, hp, max };
        return { id, kind: SIEGE_NPC_KINDS[code] ?? '', hp, max, x, z, tx, tz, at: now, down: down === 1, atk, hurtAt: was?.hurtAt ?? -Infinity };
      }),
      revolt: g.v === 1 };
    case 'end': return { ...s, end: { r: g.r, a: g.a }, receipt: g.rc ?? s.receipt, heardAt: now };
    case 'no': return { ...s, no: g.m, heardAt: now };
    default: return s;
  }
}

const tagOf = (g) => (g?.tag ? g.tag : g?.name ?? '');
export const siegeClockText = (ms) => {
  const t = Math.max(0, Math.ceil(ms / 1000)), ss = String(t % 60).padStart(2, '0');
  return t >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${ss}` : `${Math.floor(t / 60)}:${ss}`;
};
export function bannerMark(b, att, def) {
  const [held, raise, by] = b;
  if (by && by !== held && raise > 0) return `~ ${raise}/20`;
  return held === 1 ? `^ ${tagOf(att)}` : held === 2 ? `o ${tagOf(def)}` : '-';
}
export function siegeBarLines(s, battle, now) {
  const revolt = battle.kind === 'revolt' || s.revolt;
  const head = `${String(battle.seat ?? '').toUpperCase()}   ${battle.defender?.name ?? ''} <${tagOf(battle.defender)}>   vs   ${revolt ? 'THE RISING' : `${battle.attacker?.name ?? ''} <${tagOf(battle.attacker)}>`}`;
  const clock = !s.startMs ? '' : now < s.startMs ? `joined in ${siegeClockText(s.startMs - now)}` : siegeClockText(s.endMs - now);
  if (revolt) return [`${head}   ${clock}`.trimEnd(), siegeRisingLine(s)];
  const names = SIEGE_BANNER_NAMES.slice(0, s.banners.length);
  const marks = s.banners.map((b, i) => `${names[i].toUpperCase()} [${bannerMark(b, battle.attacker, battle.defender)}]`).join('    ');
  let throne = '';
  if (battle.kind === 'siege') {
    const rule = SIEGE_THRONE[battle.tier] ?? SIEGE_THRONE.palace;
    const held = s.banners.filter((b) => b[0] === 1).length;
    const pct = Math.min(100, Math.floor((100 * s.throne) / rule.holdS));
    const barred = !!s.gate && s.gate[0] > 0;
    throne = `THRONE ${held >= rule.banners && !barred ? 'OPEN ' : ''}${pct}% (${rule.banners} of ${s.banners.length}${s.gate ? ' + the Gatehouse' : ''})`;
  }
  return [`${head}   ${clock}`.trimEnd(), `${marks}${throne ? `    ${throne}` : ''}`];
}
export function siegeRisingLine(s) {
  const cap = s.npcs.find((n) => n.kind === 'captain');
  const rebels = s.npcs.filter((n) => n.kind === 'rebel');
  const capText = !cap ? 'THE CAPTAIN' : cap.down ? 'THE CAPTAIN HAS FALLEN' : `THE CAPTAIN ${cap.hp} / ${cap.max}`;
  return `${capText}    REBELS ${rebels.filter((n) => !n.down).length} of ${rebels.length} stand`;
}
export function siegeGuardsText(s) {
  const guards = s.npcs.filter((n) => n.kind === 'guard');
  return guards.length ? `GUARDS ${guards.filter((n) => !n.down).length} of ${guards.length} stand` : '';
}
export function siegeWorksLine(s) {
  const out = [];
  if (s.gate) out.push(s.gate[0] > 0 ? `GATEHOUSE ${s.gate[0].toLocaleString('en-US')} / ${s.gate[1].toLocaleString('en-US')}` : 'GATEHOUSE BREACHED');
  if (s.gate && s.gate[0] > 0 && s.ram) {
    const [hp, max, charge, left] = s.ram;
    const behind = left > 0 ? `, ${left} more in the camp` : '';
    out.push(max > 0 ? `RAM ${hp.toLocaleString('en-US')} / ${max.toLocaleString('en-US')}  ${charge}/10 s${behind}` : `RAM coming at the next wave${behind}`);
  }
  if (s.walls > 0) out.push(`WALLS ${s.walls}`);
  const guards = siegeGuardsText(s);
  if (guards) out.push(guards);
  return out.join('    ');
}
export function siegeSidesLine(s, battle) {
  const n = { attack: [0, 0], defend: [0, 0] };
  for (const f of Object.values(s.roll)) if (f.side) n[f.side][f.down ? 1 : 0]++;
  if (battle.kind === 'revolt' || s.revolt) return `${tagOf(battle.defender)}  ${n.defend[0]} up / ${n.defend[1]} down`;
  return `${tagOf(battle.defender)}  ${n.defend[0]} up / ${n.defend[1]} down      ${tagOf(battle.attacker)}  ${n.attack[0]} up / ${n.attack[1]} down`;
}
export function siegeSelfLines(s, me, now, { tier = 'palace', watching = false } = {}) {
  if (watching) return [`Spectating: ${s.counts[2] ?? 0} of ${SIEGE_SPECTATORS_MAX}`];
  const f = s.roll[me];
  if (!f) return [];
  const bars = f.max > 0 ? Math.round((10 * f.hp) / f.max) : 0;
  const out = [`vitality  ${'|'.repeat(bars)}${'.'.repeat(10 - bars)}  ${f.hp} / ${f.max}`];
  if (f.down) out.push(`next wave in ${Math.max(0, Math.ceil((siegeNextWave(s.fellAt[me] ?? now, siegeWaveMs({ tier, works: { walls: s.walls } }, f.side)) - now) / 1000))} s`);
  return out;
}
export function siegeResultTitle(end, battle) {
  const seat = String(battle.seat ?? '').toUpperCase();
  const D = String(battle.defender?.name ?? '').toUpperCase(), A = String(battle.attacker?.name ?? '').toUpperCase();
  if (battle.kind === 'tourney') {
    if (end.r === 'attack') return `${A} WINS THE TOURNEY FOR ${seat}`;
    if (end.r === 'defend') return `${D} WINS THE TOURNEY FOR ${seat}`;
    return `A DEAD HEAT AT ${seat} - THE GREATER INFLUENCE TAKES IT`;
  }
  if (battle.kind === 'revolt') return end.r === 'defend' ? `${D} PUTS DOWN THE REVOLT AT ${seat}` : `THE REVOLT STANDS - ${seat} IS LOST TO ${D}`;
  if (end.r === 'attack') return `${A} TAKES THE THRONE OF ${seat}`;
  if (end.r === 'forfeit') return `${A} NEVER CAME. ${D} HOLDS ${seat}`;
  if (end.r === 'absent') return `NEITHER SIDE CAME - ${D} KEEPS ${seat}`;
  return `${D} HOLDS THE THRONE OF ${seat}`;
}
export function siegeResultLine(s) {
  const t = Math.max(0, Math.round(((s.heardAt || s.startMs) - s.startMs) / 1000));
  const names = SIEGE_BANNER_NAMES.slice(0, s.banners.length);
  const marks = s.banners.map((b, i) => `${names[i]} ${b[0] === 1 ? '^' : b[0] === 2 ? 'o' : '-'}`).join('  ');
  return `${Math.floor(t / 60)} minutes ${t % 60} seconds.  ${marks}`.trimEnd();
}
export const SIEGE_CLAIM_REFUSED = Object.freeze({
  'honours-twice': 'Your Honors from this battle are claimed already.',
  'battle-none': 'No Honors this battle: the battle was void.',
  receipt: 'No Honors this battle: your receipt from it could not be read.',
});
export const siegeClaimRefusal = (a) => SIEGE_CLAIM_REFUSED[a?.error] ?? SIEGE_CLAIM_REFUSED.receipt;
export function siegeHonourLine(honours) {
  if (typeof honours === 'string') return honours;
  if (!honours) return 'No Honors this battle: they are earned by standing half the battle or felling a foe.';
  if (honours.spent) return 'Your Honor: these two guilds\' Honors were earned already this Season.';
  return `Your Honor: ${marksText(Number(honours.marks))}, ${Number(honours.xp).toLocaleString('en-US')} Renown, one Spoils of War roll`;
}

export const SIEGE_REVOLT_HONOUR = 'A revolt earns no Honors. Putting it down is its own reward.';
export function siegeHudModel(s, battle, me, now, { watching = false, honours = undefined, claimable = false } = {}) {
  const card = s.end ? {
    title: siegeResultTitle(s.end, battle),
    line: siegeResultLine(s),
    honour: watching ? '' : battle.kind === 'revolt' ? SIEGE_REVOLT_HONOUR : honours === undefined ? (claimable ? 'Your receipt is saved. Claim it for your Honors.' : '') : siegeHonourLine(honours),
    claim: !watching && honours === undefined && claimable,
  } : null;
  return {
    bar: siegeBarLines(s, battle, now),
    works: siegeWorksLine(s),
    sides: siegeSidesLine(s, battle),
    self: siegeSelfLines(s, me, now, { tier: battle.tier, watching }),
    card,
    arms: { defend: heraldryOf(battle.defender?.heraldry), attack: battle.kind === 'revolt' || s.revolt ? null : heraldryOf(battle.attacker?.heraldry) },
  };
}

export function fightArmed(fight, seat) {
  if (!fight) return fight;
  const arms = heraldryByTag(seat);
  const dress = (g) => (g && !heraldryOf(g.heraldry) && arms.has(g.tag) ? { ...g, heraldry: arms.get(g.tag) } : g);
  return { ...fight, attackerGuild: dress(fight.attackerGuild), defenderGuild: dress(fight.defenderGuild) };
}
