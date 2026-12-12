// @ts-check
import { t } from '../../ui/textManager.js';
import { MINE_WOOD_STRENGTH, MINE_ROT_WOOD } from '../../net/mine/mineBrain.js';
import { drillReading, mineOreKey, mineOreLeft, oreRunsLeft } from '../../net/mine/mineDrill.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { MINE_TRAIT_WORDS } from './mineTraitText.js';
import { mineFindPaid, MINE_SIT_TEXT } from './mineSituationStand.js';

export const HAUL_RETRY_MS = Object.freeze([1500, 4000, 10000]);

export const MINE_SHAKE = Object.freeze({ 'warn:dust': 0.02, 'warn:creak': 0.05, 'warn:rumble': 0.1, collapse: 0.3 });
export const MINE_COLLAPSE_S = 2.5;
/** How long a second press on your own drill's empty hopper counts as taking the drill up. */
export const MINE_STOP_CONFIRM_MS = 5000;
const RICH = Object.freeze(['a thin seam', 'a good seam', 'a rich seam']);

export const MINE_CLIENT_TEXT = Object.freeze({
  hole: (/** @type {string} */ ore, /** @type {number} */ rich, /** @type {number} */ stab, /** @type {number} */ cap = 100, /** @type {number} */ left = 0) => t('mine.hole', '{ore} below: {seam}, about {left} ore for a drill. The rock here holds at {stab} of {cap}.', { ore, seam: RICH[Math.max(0, Math.min(2, rich - 1))], left, stab: Math.round(stab), cap: Math.round(cap) }),
  sound: () => t('mine.wallSound', 'Sound rock'),
  weak: () => t('mine.wallWeak', 'Weak rock'),
  shored: () => t('mine.wallShored', 'Shored'),
  shore: (/** @type {string} */ wood) => t('mine.shore', 'Shore this wall with {wood}', { wood }),
  noPlanks: () => t('mine.noPlanks', 'You have no planks in your Stores to shore the wall with. Saw some at a workbench.'),
  shoredWith: (/** @type {string} */ wood) => t('mine.shoredWith', 'You shore the wall with {wood}.', { wood }),
  // BUNNYFALL (2026-12-12, mine traits batch B): an Abandoned dig's old shoring
  rotten: () => t('mine.rottenShoring', 'Rotten shoring'),
  rotGave: () => t('mine.rotGave', 'Old rotten shoring cracks and gives way nearby.'),
  taken: () => t('mine.wallTaken', 'Someone has already shored that wall.'),
  dust: () => t('mine.dust', 'Dust sifts down from the roof.'),
  creak: () => t('mine.creak', 'The timbers creak and pebbles rattle down.'),
  rumble: () => t('mine.rumble', 'The whole mine rumbles. Get out, or shore it up.'),
  collapsed: () => t('mine.collapsed', 'The mine came down behind you. It reopens in about an hour.'),
  sealed: () => t('mine.sealedInside', 'The mine is sealed.'),
  wave: () => t('mine.wave', 'Something stirs in the dark. The noise has drawn them.'),
  setDrill: () => t('mine.setDrill', 'Set your drill here'),
  drillSet: (/** @type {string} */ ore) => t('mine.drillSet', 'Your drill bites into the {ore} seam and roars. It will draw attention.', { ore }),
  myDrill: (/** @type {number} */ n, /** @type {number} */ left) => (left > 0
    ? t('mine.myDrill', 'Your drill: {n} in the hopper, {m}:{s} left', { n, m: Math.floor(left / 60), s: String(left % 60).padStart(2, '0') })
    : t('mine.myDrillDone', 'Your drill has stopped: {n} in the hopper', { n })),
  theirDrill: () => t('mine.theirDrill', "Someone else's drill"),
  // BUNNYFALL (2026-12-09): a drill taken up before its shift ends (mineBrain.js `stopped`)
  stopHint: () => t('mine.stopHint', 'Press twice on an empty hopper to take the drill up'),
  stopAsk: () => t('mine.stopAsk', 'The hopper is empty. Press again to stop your drill and take it up. Its fuel is spent, and the ore it has not reached stays in the seam.'),
  drillTakenUp: () => t('mine.drillTakenUp', 'You stop your drill and take it up.'),
  crewDrill: () => t('mine.crewDrill', "Your party's drill"),
  needDrill: () => t('mine.needDrill', 'You need a Mining Drill. The Cartographers’ Society sells them.'),
  needFuel: () => t('mine.needFuel', 'You have no Drill Fuel. The Cartographers’ Society sells it.'),
  depleted: () => t('mine.oreDepleted', 'This ore deposit is depleted.'),
  rockWall: () => t('mine.rockWall', 'Rock wall'),
  rodHint: () => t('mine.rodHint', 'A Survey Rod would tell sound rock from weak'),
  lampSpot: () => t('mine.lampSpot', 'A dark chamber'),
  lampSet: () => t('mine.lampSet', 'Set a Mine Lamp here'),
  lampLit: () => t('mine.lampLit', 'A Mine Lamp burns here. Strays keep away.'),
  needLamp: () => t('mine.needLamp', 'You have no Mine Lamps. The Cartographers’ Society sells them.'),
  lampHung: () => t('mine.lampHung', 'You hang a Mine Lamp. Its light keeps strays from this chamber.'),
  hauled: (/** @type {number} */ n, /** @type {string} */ ore) => t('mine.hauled', 'You haul {n} {ore} into your Stores.', { n, ore }),
  haulFailed: () => t('mine.haulFailed', 'The haul could not be banked. Try again in a moment.'),
  haulClaimed: () => t('mine.haulClaimed', 'That haul is already in your Stores.'),
  haulSlip: (/** @type {string} */ why) => t('mine.haulSlip', 'The haul slip could not be checked ({why}), so its ore was not banked.', { why }),
  haulRefused: (/** @type {string} */ words) => t('mine.haulRefused', 'The haul was not banked. {words}', { words }),
  // BUNNYFALL (2026-12-03, cavern boss): Vaskarra's hoard, paid at her kill
  widowHoard: (/** @type {number} */ n, /** @type {string} */ ore, /** @type {number} */ xp) => t('mine.widowHoard', "Vaskarra's hoard: you haul {n} {ore} into your Stores and learn {xp} Mining XP.", { n, ore, xp }),
  widowMech: () => t('mine.widowMech', 'Under the ore of her core you find a strange mechanism, and keep it.'),
  // BUNNYFALL (2026-12-03, deep caverns): a rock wall broken through
  rockBroke: () => t('mine.rockBroke', 'The rock gives way. The tunnel is open.'),
  refused: (/** @type {string} */ e) => ({
    'one-each': t('mine.oneEach', 'You already have a drill running in this mine.'),
    taken: t('mine.drillTaken', 'A drill already stands on this seam.'),
    'not-yours': t('mine.notYours', "That drill and its hopper are someone else's."),
    lit: t('mine.lit', 'A lamp already burns in this chamber.'),
    empty: t('mine.hopperEmpty', 'The hopper is empty. Give the drill time.'),
    guest: t('mine.drillGuest', 'Only a registered account can run a drill.'),
    depleted: t('mine.oreDepleted', 'This ore deposit is depleted.'),
    full: t('mine.drillsFull', 'There is no room for another drill in this mine.'),
    // BUNNYFALL (2026-12-03, cavern shapes; review I5): this page builds an older plan of the cavern than the relay's
    update: t('mine.update', 'This mine has changed since the game was loaded. Reload the page to work it.'),
    // BUNNYFALL (2026-12-12, depth tiers): a Society seal swung at without its tier's upgrade
    seal: t('mine.sealRefused', 'The seal will not give for you. A miner with the Society upgrade named on it can open it for everyone.'),
  })[e] ?? null,
  // BUNNYFALL (2026-12-12, depth tiers): a Society seal opened, into tier 1 (Deep) or 2 (the Abyss or the den)
  sealOpened: (/** @type {number} */ tier) => tier >= 2
    ? t('mine.sealAbyss', 'The Society seal swings open. The Abyss lies below.')
    : t('mine.sealDeep', 'The Society seal swings open. The Deep workings lie open.'),
});

const WARN_WORDS = Object.freeze({ 'warn:dust': MINE_CLIENT_TEXT.dust, 'warn:creak': MINE_CLIENT_TEXT.creak, 'warn:rumble': MINE_CLIENT_TEXT.rumble });
const woodOf = (/** @type {string} */ key) => key.slice('plank:'.length);
const WOODS = Object.freeze(Object.keys(MINE_WOOD_STRENGTH).sort((a, b) => MINE_WOOD_STRENGTH[/** @type {keyof typeof MINE_WOOD_STRENGTH} */ (b)] - MINE_WOOD_STRENGTH[/** @type {keyof typeof MINE_WOOD_STRENGTH} */ (a)]));

/** @param {{ layout: any, say: (text: string) => void, send: (k: string, fields?: any) => boolean, planks: (material: string) => number, spend: (material: string) => Promise<boolean>, shake: (k: number) => void, fade: (on: boolean) => void, closeWindows: () => void, leave: () => void, woodName?: (wood: string) => string, nowMs?: () => number, foes?: ((kind: 'wave'|'stray', s: number, c: number, n: number) => void) | null, drillOk?: (() => boolean) | null, me?: (() => (string|null)) | null, claim?: ((receipt: string) => Promise<any>) | null, claimWidow?: ((receipt: string) => Promise<any>) | null, claimFind?: ((receipt: string) => Promise<any>) | null, kit?: ((id: string) => number) | null, useKit?: ((id: string) => Promise<boolean>) | null, crew?: (() => string[]) | null, sound?: ((name: string) => void) | null, warnS?: number }} deps */
export function createMineClient(deps) {
  const nowMs = deps.nowMs ?? (() => performance.now());
  const L = deps.layout;
  /** @type {any} */
  let st = null;
  let fall = /** @type {number|null} */ (null);
  let left = false, shoring = false;
  const chamber = (/** @type {number} */ s, /** @type {number} */ c) => L.sections[s]?.chambers[c] ?? null;
  const propped = (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ w) => !!st?.props?.some((/** @type {any} */ p) => p.s === s && p.c === c && p.w === w && p.wood !== MINE_ROT_WOOD);
  const rotten = (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ w) => !!st?.props?.some((/** @type {any} */ p) => p.s === s && p.c === c && p.w === w && p.wood === MINE_ROT_WOOD);
  const woodName = deps.woodName ?? ((/** @type {string} */ w) => `${w[0].toUpperCase()}${w.slice(1)}`);
  const bestPlank = () => WOODS.map((w) => `plank:${w}`).find((k) => deps.planks(k) > 0) ?? null;

  let lastAsk = '';
  let stopAsked = /** @type {{ key: string, at: number } | null} */ (null);
  const nowS = () => Math.floor(Date.now() / 1000);
  const lit = (/** @type {number} */ s, /** @type {number} */ c) => !!st?.lamps?.some((/** @type {any} */ l) => l.s === s && l.c === c);
  const depleted = (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ k) =>
    oreRunsLeft(st?.oreWork, mineOreKey(s, c, k)) <= 0;
  const drillAt = (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ k) => st?.drills?.find((/** @type {any} */ d) => d.s === s && d.c === c && d.k === k) ?? null;
  // Transient claim errors are retried because a haul receipt pays at most once and stays valid for a day, so a
  // retry never double-pays.
  const TRANSIENT = new Set(['offline', 'server', 'busy', 'maintenance', 'no-gate-key', 'seq', 'lease']);
  async function haul(/** @type {string} */ r) {
    // BUNNYFALL (2026-12-03, cavern boss): a receipt of Vaskarra's (b1.) is paid at her route, said as her hoard
    // BUNNYFALL (2026-12-12, mine situations): a find's share (f1.) at its own route
    const widow = r.startsWith('b1.'), find = r.startsWith('f1.'), claim = widow ? deps.claimWidow : find ? deps.claimFind : deps.claim;
    try {
      let a = await claim?.(r);
      for (let i = 0; i < HAUL_RETRY_MS.length && a && !a.ok && TRANSIENT.has(String(a.error)); i++) {
        await new Promise((go) => setTimeout(go, HAUL_RETRY_MS[i]));
        a = await claim?.(r);
      }
      const paid = a?.data?.paid ?? 0;
      if (a?.ok && find && a.data?.why !== 'claimed') { deps.say(mineFindPaid(a.data ?? {}, oreName)); deps.sound?.('haul'); }
      else if (a?.ok && paid > 0 && widow) {
        deps.say(MINE_CLIENT_TEXT.widowHoard(paid, oreName(a.data.ore), Number(a.data.xp ?? 0)));
        if (a.data.mech > 0) deps.say(MINE_CLIENT_TEXT.widowMech());
        deps.sound?.('haul');
      } else if (a?.ok && paid > 0) { deps.say(MINE_CLIENT_TEXT.hauled(paid, oreName(a.data.ore))); deps.sound?.('haul'); }
      else if (a?.ok) deps.say(MINE_CLIENT_TEXT.haulClaimed());
      else if (!a) deps.say(MINE_CLIENT_TEXT.haulFailed());
      else if (a.error === 'receipt') deps.say(MINE_CLIENT_TEXT.haulSlip(String(a.why ?? 'unknown')));
      else deps.say(MINE_CLIENT_TEXT.haulRefused(a.error === 'not-yours' ? t('mine.haulNotYours', 'That haul slip belongs to another account.') : accountRefusalText(a.error)));
    } catch { deps.say(MINE_CLIENT_TEXT.haulFailed()); }
  }

  function collapse() {
    if (fall !== null) return;
    fall = nowMs();
    deps.closeWindows();
  }

  return {
    heard(/** @type {any} */ m) {
      if (m?.k === 'rc' && typeof m.r === 'string') { void haul(m.r); return; }
      if (m?.k === 'no' && (m.e === 'spent' || m.e === 'no-gas')) return;   // a gas pocket's blast is sent unasked
      if (m?.k === 'no' && MINE_SIT_TEXT.refused(m.e)) { deps.say(/** @type {string} */ (MINE_SIT_TEXT.refused(m.e))); return; }
      if (m?.k === 'no') { const said = m.e === 'sealed' ? MINE_CLIENT_TEXT.sealed() : lastAsk === 'prop' && m.e === 'taken' ? MINE_CLIENT_TEXT.taken() : MINE_CLIENT_TEXT.refused(m.e); if (said) deps.say(said); return; }
      if (m?.k !== 'st' || !m.st) return;
      st = m.st;
      for (const e of m.ev ?? []) {
        if (e === 'collapse') { deps.sound?.('collapse'); collapse(); continue; }
        if (e.startsWith('drill:')) { deps.sound?.('drillStart'); continue; }
        if (e.startsWith('lamp:')) { deps.sound?.('lamp'); continue; }
        if (e.startsWith('rock:')) { if (!deps.layout?.rocks?.[Number(e.slice(5))]?.seal) deps.say(MINE_CLIENT_TEXT.rockBroke()); deps.sound?.('rock-break'); continue; }
        if (e.startsWith('rot:')) { deps.shake(0.35); deps.say(MINE_CLIENT_TEXT.rotGave()); deps.sound?.('rock-break'); continue; }
        if (e.startsWith('seal:')) { deps.say(MINE_CLIENT_TEXT.sealOpened(Number(e.split(':')[2]))); continue; }
        const call = /^(wave|stray):(\d):(\d):(\d)$/.exec(e);
        if (call) {
          const kind = /** @type {'wave'|'stray'} */ (call[1]), s = Number(call[2]), c = Number(call[3]), n = Number(call[4]);
          // BUNNYFALL (2026-12-12, mine traits): in an Echoing mine a wave is heard `warnS` seconds before it comes
          const early = kind === 'wave' && (deps.warnS ?? 0) > 0;
          if (kind === 'wave') { deps.say(early ? MINE_TRAIT_WORDS.heard() : MINE_CLIENT_TEXT.wave()); deps.sound?.('wave'); }
          if (fall === null && early) setTimeout(() => { if (fall === null && !left) deps.foes?.(kind, s, c, n); }, /** @type {number} */ (deps.warnS) * 1000);
          else if (fall === null) deps.foes?.(kind, s, c, n);
          continue;
        }
        const shake = MINE_SHAKE[/** @type {keyof typeof MINE_SHAKE} */ (e)];
        if (shake) { deps.shake(shake); deps.say(WARN_WORDS[/** @type {keyof typeof WARN_WORDS} */ (e)]()); deps.sound?.(e); }
      }
      if (st.sealedUntil > 0 && fall === null && !left) collapse();
    },
    frame() {
      if (fall === null || left) return;
      const s = (nowMs() - fall) / 1000;
      deps.shake(MINE_SHAKE.collapse * Math.min(1, s / MINE_COLLAPSE_S));
      if (s >= MINE_COLLAPSE_S * 0.6) deps.fade(true);
      if (s >= MINE_COLLAPSE_S) { left = true; deps.leave(); deps.say(MINE_CLIENT_TEXT.collapsed()); }
    },
    struck(/** @type {{ s: number, c: number }} */ node) { if (node && fall === null) deps.send('strike', { s: node.s, c: node.c }); },
    /** BUNNYFALL (2026-12-03, deep caverns): a melee swing at rock wall `r` with a weapon of material `m`. */
    smash: (/** @type {number} */ r, /** @type {number} */ m) => fall === null && deps.send('smash', { r, m }),
    name(/** @type {string} */ key) {
      const p = parseKey(key);
      if (!p) return null;
      if (p.kind === 'hole') {
        const h = chamber(p.s, p.c)?.holes[p.k], d = drillAt(p.s, p.c, p.k), me = deps.me?.() ?? null;
        if (depleted(p.s, p.c, p.k) && !d) return null;
        const mineOrCrew = d && (d.by === me || (me && d.crew?.includes(me)));
        const drill = !deps.drillOk?.() ? null : !d ? MINE_CLIENT_TEXT.setDrill() : mineOrCrew ? (() => { const r = drillReading(d, nowS()); return d.by === me ? MINE_CLIENT_TEXT.myDrill(r.n, r.left) : `${MINE_CLIENT_TEXT.crewDrill()}: ${MINE_CLIENT_TEXT.myDrill(r.n, r.left).split(': ').slice(1).join(': ')}`; })() : MINE_CLIENT_TEXT.theirDrill();
        // the hover plaque reads `subs` (src/player/worldHover.js): the ore under the hole shows before a drill is set
        const stoppable = !!d && d.by === me && deps.drillOk?.() && drillReading(d, nowS()).running;
        return { title: depleted(p.s, p.c, p.k) ? t('mine.hopperTitle', 'Drill hopper') : t('mine.holeTitle', 'Minable Ore'), ...(h ? { subs: [drill ? `${oreName(h.ore)} - ${drill}` : oreName(h.ore), ...(stoppable ? [MINE_CLIENT_TEXT.stopHint()] : [])] } : {}) };
      }
      if (p.kind === 'lamp') return chamber(p.s, p.c) ? { title: lit(p.s, p.c) ? MINE_CLIENT_TEXT.lampLit() : MINE_CLIENT_TEXT.lampSpot(), ...(lit(p.s, p.c) ? {} : { subs: [MINE_CLIENT_TEXT.lampSet()] }) } : null;
      const w = chamber(p.s, p.c)?.walls[p.k];
      if (!w) return null;
      if (propped(p.s, p.c, p.k)) return { title: MINE_CLIENT_TEXT.shored() };
      const plank = bestPlank();
      const rod = (deps.kit?.('rod') ?? 1) > 0;
      const title = rotten(p.s, p.c, p.k) ? MINE_CLIENT_TEXT.rotten() : rod ? (w.weak ? MINE_CLIENT_TEXT.weak() : MINE_CLIENT_TEXT.sound()) : MINE_CLIENT_TEXT.rockWall();
      return { title, ...(plank ? { subs: [MINE_CLIENT_TEXT.shore(woodName(woodOf(plank)))] } : !rod ? { subs: [MINE_CLIENT_TEXT.rodHint()] } : {}) };
    },
    async press(/** @type {string} */ key, mode = 'grab') {
      const p = parseKey(key);
      if (!p || fall !== null) return false;
      const ch = chamber(p.s, p.c);
      if (!ch) return false;
      if (p.kind === 'hole') {
        const h = ch.holes[p.k];
        if (!h) return false;
        if (mode === 'info' || !deps.drillOk?.()) { deps.say(MINE_CLIENT_TEXT.hole(oreName(h.ore), h.rich, st?.stab?.[p.s] ?? 100, st?.cap?.[p.s] ?? 100, mineOreLeft(st?.oreWork, mineOreKey(p.s, p.c, p.k), h.rich))); return true; }
        const d = drillAt(p.s, p.c, p.k), me = deps.me?.() ?? null;
        if (d && d.by !== me && !(me && d.crew?.includes(me))) { deps.say(MINE_CLIENT_TEXT.refused('not-yours') ?? ''); return true; }
        // your own running drill with nothing in its hopper: a second press within MINE_STOP_CONFIRM_MS takes it up
        if (d && d.by === me && drillReading(d, nowS()).running && drillReading(d, nowS()).n <= 0) {
          if (stopAsked?.key === key && nowMs() - stopAsked.at <= MINE_STOP_CONFIRM_MS) {
            stopAsked = null; lastAsk = 'stop';
            if (deps.send('stop', { s: p.s, c: p.c, h: p.k })) deps.say(MINE_CLIENT_TEXT.drillTakenUp());
            return true;
          }
          stopAsked = { key, at: nowMs() };
          deps.say(MINE_CLIENT_TEXT.stopAsk());
          return true;
        }
        stopAsked = null;
        if (d) { lastAsk = 'take'; deps.send('take', { s: p.s, c: p.c, h: p.k }); return true; }
        if (depleted(p.s, p.c, p.k)) { deps.say(MINE_CLIENT_TEXT.depleted()); return true; }
        // Run the local refusals before `useKit('fuel')`, so a refused drill never spends fuel.
        if (st?.drills?.some((/** @type {any} */ x) => x.by === me && drillReading(x, nowS()).running)) { deps.say(MINE_CLIENT_TEXT.refused('one-each') ?? ''); return true; }
        if (deps.kit && deps.kit('drill') <= 0) { deps.say(MINE_CLIENT_TEXT.needDrill()); return true; }
        if (deps.useKit && !(await deps.useKit('fuel'))) { deps.say(MINE_CLIENT_TEXT.needFuel()); return true; }
        lastAsk = 'drill';
        if (deps.send('drill', { s: p.s, c: p.c, h: p.k, crew: deps.crew?.() ?? [] })) deps.say(MINE_CLIENT_TEXT.drillSet(oreName(h.ore)));
        return true;
      }
      if (p.kind === 'lamp') {
        if (lit(p.s, p.c)) { deps.say(MINE_CLIENT_TEXT.lampLit()); return true; }
        if (!deps.drillOk?.()) return true;
        if (deps.useKit && !(await deps.useKit('lamp'))) { deps.say(MINE_CLIENT_TEXT.needLamp()); return true; }
        lastAsk = 'lamp';
        if (deps.send('lamp', { s: p.s, c: p.c })) deps.say(MINE_CLIENT_TEXT.lampHung());
        return true;
      }
      if (!ch.walls[p.k] || shoring) return false;
      if (propped(p.s, p.c, p.k)) { deps.say(MINE_CLIENT_TEXT.taken()); return true; }
      const plank = bestPlank();
      if (!plank) { deps.say(MINE_CLIENT_TEXT.noPlanks()); return true; }
      shoring = true;
      try {
        if (!(await deps.spend(plank))) return true;
        lastAsk = 'prop';
        if (deps.send('prop', { s: p.s, c: p.c, w: p.k, wood: woodOf(plank) })) { deps.say(MINE_CLIENT_TEXT.shoredWith(woodName(woodOf(plank)))); deps.sound?.('shore'); }
      } finally { shoring = false; }
      return true;
    },
    state: () => st,
    holeAvailable: (/** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ k) => !depleted(s, c, k) || !!drillAt(s, c, k),
    falling: () => fall !== null,
  };
}

export const mineKey = (/** @type {'hole'|'wall'|'lamp'} */ kind, /** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ k) => `mine:${kind}:${s}:${c}:${k}`;
const KEY_RE = /^mine:(hole|wall|lamp):(\d):(\d):(\d{1,2})$/;
function parseKey(/** @type {string} */ key) {
  const m = KEY_RE.exec(String(key ?? ''));
  return m ? { kind: m[1], s: Number(m[2]), c: Number(m[3]), k: Number(m[4]) } : null;
}
export function mineSurveyLine(/** @type {{ sections: Array<{ chambers: Array<{ holes: Array<{ ore: string }> }> }> }} */ layout) {
  const seen = [...new Set(layout.sections.flatMap((s) => s.chambers.flatMap((c) => c.holes.map((h) => h.ore))))];
  if (!seen.length) return '';
  return t('mine.survey', 'Your survey of the rock: {ores}.', { ores: seen.map(oreName).join(', ') });
}
const oreName = (/** @type {string} */ key) => { const id = String(key).split(':')[1] ?? key; return `${id[0].toUpperCase()}${id.slice(1)}`; };
