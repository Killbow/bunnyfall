// @ts-check
import { GambitTableSession, gambitNightLeft, gambitPursesAfter, stakeOf, gambitCrownRestore, crownIndex, GAMBIT_CROWNS, GAMBIT_LOG_MAX, GAMBIT_STAKE_MULTS, GAMBIT_RESULT_MS } from './gambit/gambitTableSession.js';
import { tierFor, GAMBIT_TIERS } from './gambit/gambitPatrons.js';
import { KG_POINT_BUDGET, KG_COLS, KG_ROWS, KG_KING_CELL, armyRefusal, armyCost, canRecruit, autoFill, rosterUnit, pieceById, pieceAt, reachable, foesInRange } from '../net/kingsGambit.js';
import { gambitHudModel, createGambitTableHud, boardCursorStep, gambitBoardKey } from '../ui/gambitTableHud.js';
import {
  pieceName, unitJoined, unitLeft, unitTooDear, armyFull, refusalWords, logLine, resultGold,
  dealLine, barkInvite, barkEnd, onlineRefusal,
} from '../ui/gambitTableWords.js';
import { RemoteGambitTable, RemoteGambitSession } from './gambit/gambitRemoteTable.js';
import { GAMBIT_ONLINE_STAKES } from '../net/gambit/gambitStakes.js';
import { stakeShort, stakeDiffers, stakeChoose, stakeRefusal } from '../ui/gambitTableWords.js';
import { gambitPlaces, gambitPressCell, gambitLean, gambitCardHeight, GAMBIT_CARD_FOOT } from '../world/gambitCloth.js';
import { createGambitMotion } from '../world/gambitMotion.js';
import { prefersReducedMotion } from '../combat/hitFlash.js';
import { SOUND } from '../audio/soundClips.js';
import { createGambitTableDraw } from '../render/gambitTableDraw.js';
import { tablePoint } from '../world/cardHand.js';
import { BARK_MS } from '../world/cardRegulars.js';
import { rayDirFromScreen, projectToScreen } from '../player/tapRay.js';
import { goldAmount, deductGold, addGold } from '../justice/court.js';
import { getPref, setPref } from '../ui/uiPrefs.js';
import { KINGS_GAMBIT_KEY } from '../mods/features.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const gambitTableOn = () => !!getPref(KINGS_GAMBIT_KEY);
export const GAMBIT_ARM_MS = 4000;
export const GAMBIT_SNAP_PX = 22;
export const GAMBIT_LEAN_S = 0.6;
export const GAMBIT_TOUCH_TOP_PX = 64;
export const GAMBIT_CLEAR_MIN = 0.04;

/**
 * @param {{left: number, right: number, top: number, bottom: number, width: number, height: number}|null} box
 * @param {{w: number, h: number, rect?: {x: number, y: number, w: number, h: number}|null}} view
 * @param {boolean} [touch]
 */
export function gambitClear(box, { w, h, rect = null }, touch = false) {
  const R = rect ?? { x: 0, y: 0, w: 1, h: 1 };
  const fx = (/** @type {number} */ px) => Math.max(0, Math.min(1, (px / w - R.x) / R.w));
  const fy = (/** @type {number} */ py) => Math.max(0, Math.min(1, (py / h - (1 - R.y - R.h)) / R.h));
  const y0 = touch ? Math.min(0.3, fy(GAMBIT_TOUCH_TOP_PX)) : 0;
  if (!box || !(box.width > 0) || !(box.height > 0)) return { x0: 0, x1: 1, y0, y1: 1 };
  const area = (/** @type {any} */ c) => Math.max(0, c.x1 - c.x0) * R.w * w * Math.max(0, c.y1 - c.y0) * R.h * h;
  const options = [
    { x0: 0, x1: fx(box.left), y0, y1: 1 },
    { x0: fx(box.right), x1: 1, y0, y1: 1 },
    { x0: 0, x1: 1, y0, y1: fy(box.top) },
  ];
  const best = options.reduce((a, b) => (area(b) > area(a) ? b : a));
  return area(best) >= GAMBIT_CLEAR_MIN * R.w * w * R.h * h ? best : null;
}

/**
 * @param {number} seed
 * @param {string} mine
 */
export function regularCrown(seed, mine) {
  const i = (seed >>> 0) % GAMBIT_CROWNS.length;
  return GAMBIT_CROWNS[GAMBIT_CROWNS[i] === mine ? (i + 1) % GAMBIT_CROWNS.length : i];
}
/** @param {{name: string, seed: number, chair: number}[]} regulars */
export const gambitRegulars = (regulars) => regulars.map((r) => ({ ...r, tier: tierFor(r.seed) }))
  .sort((a, b) => GAMBIT_TIERS.indexOf(a.tier) - GAMBIT_TIERS.indexOf(b.tier) || a.chair - b.chair);

/** @param {{doc?: any, renderer: any, entity: any, say: (t: string) => void, holdCursor: () => (() => boolean), relock?: () => void, rand32: () => number, now: () => number, day: number|(() => number), key: string, friendly: boolean, regulars: {name: string, seed: number, chair: number}[], frame: any, mySeatFeet: number[], touch?: () => boolean, onHoldem: () => void, onIliac: () => void, onStand: () => void, play?: (clip: number, at: number[]) => void, online?: {send: (w: any) => boolean, myId: () => string|null, now: () => number, table: number, chairs: number, chair: number, chairFeet: (k: number) => number[]|null, welcomes?: () => number, gold?: boolean, stake?: (amount: number) => Promise<any>, purse?: () => (number|null), seated?: (id: string) => void, board?: () => Promise<any>, standDue?: (due: boolean) => void}|null}} d */
export function openGambitTableGame(d) {
  const today = () => (typeof d.day === 'function' ? d.day() : d.day);
  const touch = () => !!d.touch?.();
  const g = {
    phase: /** @type {'setup'|'army'|'battle'|'over'} */ ('setup'), closed: false,
    regs: gambitRegulars(d.regulars), regular: /** @type {number|null} */ (null), stakeMult: /** @type {number|null} */ (null),
    crown: gambitCrownRestore(d.entity?.gambitCrown), army: /** @type {number[]} */ ([]), pressed: /** @type {number|null} */ (null), said: /** @type {string|null} */ (null),
    session: /** @type {GambitTableSession|null} */ (null), game: /** @type {any} */ (null), settled: false,
    selected: /** @type {number|null} */ (null), staged: /** @type {any} */ (null), info: /** @type {any} */ (null), cursor: /** @type {number[]|null} */ (null),
    why: /** @type {string|null} */ (null), armed: /** @type {'forfeit'|'stand'|null} */ (null), armedAt: 0,
    wordsOpen: false, armiesOpen: false, more: false, log: /** @type {string[]} */ ([]),
    barks: new Map(), places: gambitPlaces(d.frame, d.mySeatFeet), look: /** @type {any} */ (null), cam: /** @type {any} */ (null),
    draw: createGambitTableDraw(d.renderer, { doc: d.doc }), hud: /** @type {any} */ (null), release: d.holdCursor(),
    motion: createGambitMotion({ pick: (n) => (d.rand32() >>> 0) % Math.max(1, n) }), leanK: 0, leanAt: /** @type {number|null} */ (null),
    mode: /** @type {'online'|'regulars'} */ (d.online ? 'online' : 'regulars'),
    remote: d.online ? new RemoteGambitTable({ myId: d.online.myId() }) : null, lastOp: /** @type {string|null} */ (null),
    welcomes: d.online?.welcomes?.() ?? 0, clockShown: /** @type {number|null} */ (null),
    stakePick: /** @type {number|null} */ (null), staking: false, stakeId: /** @type {string|null} */ (null),
    board: /** @type {any} */ (null), boardOpen: false,
    watcher: false, sitting: false,
    finger: false,
    lastCmd: /** @type {any} */ (null),
    clearShown: /** @type {any} */ (null),
  };
  g.motion.lay(g.places.end);
  // Sounds play at the cloth in the room's 3D sound, never the flat one-shot that tells the room of a strike.
  const sound = (/** @type {number} */ clip, after = 0) => g.motion.cue(clip, d.now() + after, null);
  const guideOpen = () => { const v = getPref('gambitGuideOpen'); return typeof v === 'boolean' ? v : !getPref('gambitPlayed'); };
  const purse = () => goldAmount(d.entity);
  const rows = () => g.regs.map((r) => {
    const nightLeft = d.friendly ? 0 : gambitNightLeft(d.entity.gambitPurses, d.key, today(), r.name, r.tier);
    return { ...r, nightLeft, forFun: !d.friendly && nightLeft < r.tier.stake };
  });
  const chosen = () => (g.regular != null ? rows()[g.regular] ?? null : null);
  const stakeNow = () => {
    const r = chosen();
    if (!r) return null;
    if (d.friendly || r.forFun) return 0;
    const gold = stakeOf(r.tier, g.stakeMult ?? 0);
    return gold > 0 && gold <= purse() && gold <= r.nightLeft ? gold : null;
  };
  const nameOf = (/** @type {number} */ id) => g.game?.names.get(id) ?? '?';
  const online = () => g.mode === 'online' && !!g.remote;
  const mySeat = () => (online() ? g.remote.seat() : -1);
  const watching = () => online() && !!g.session && g.watcher;
  const onlineModel = () => {
    if (!online()) return null;
    const st = g.remote.state, me = mySeat();
    const seats = [0, 1].map((k) => { const x = st?.seats?.[k]; return x ? { name: x.name, ready: !!x.ready, mine: k === me } : null; });
    const other = me >= 0 ? seats[1 - me] : null, ready = me >= 0 && !!seats[me]?.ready;
    const step = me < 0 ? (st?.game ? 'watch' : seats.every(Boolean) ? 'full' : 'sit')
      : ready ? (other ? (other.ready ? 'dealing' : 'readyWait') : 'aloneReady') : other ? (other.ready ? 'theirReady' : 'ready') : 'alone';
    const purse = d.online.purse?.() ?? 0, theirs = me >= 0 ? st?.seats?.[1 - me]?.stake ?? null : null;
    const stakes = d.online.gold ? GAMBIT_ONLINE_STAKES.map((n) => {
      const why = theirs !== null && theirs !== n ? stakeDiffers(other?.name ?? '', theirs) : (purse ?? 0) < n ? stakeShort(purse ?? 0) : null;
      return { n, enabled: !why && !ready, chosen: g.stakePick === n, why };
    }) : null;
    return {
      seats: seats.map((x, k) => (x ? { ...x, stake: st?.seats?.[k]?.stake ?? null } : null)), names: seats.map((x) => x?.name ?? ''), canSit: me < 0 && !st?.game && !seats.every(Boolean), ready, step,
      stepArgs: { name: other?.name ?? '', a: seats[0]?.name ?? '', b: seats[1]?.name ?? '' }, watching: watching(),
      clock: g.session && st?.game ? g.remote.clockLeft(d.online.now()) : null,
      gold: !!d.online.gold, stakes, staking: g.staking, canBoard: !!d.online.board,
    };
  };
  const model = () => {
    const s = g.session;
    return gambitHudModel({
      online: onlineModel(), canOnline: !!d.online, board: g.board, boardOpen: g.boardOpen,
      phase: g.phase, regulars: rows(), regular: g.regular, friendly: d.friendly, purse: purse(), stakeMult: g.stakeMult, crown: g.crown,
      army: g.army, pressed: g.pressed, said: g.said,
      game: s && g.game ? { state: s.state, crowns: g.game.crowns, name: g.game.name, stake: g.game.stake, pot: g.game.pot ?? 0, over: s.shown ? s.over : null, decided: !!s.over, dealt: g.game.dealt, nightSpent: g.game.nightSpent } : null,
      selected: g.selected, staged: g.staged, info: g.info, why: g.why, armed: g.armed,
      guideOpen: guideOpen(), wordsOpen: g.wordsOpen, armiesOpen: g.armiesOpen, log: g.log, touch: touch(), more: g.more,
    });
  };
  const lookOf = (/** @type {any} */ m) => {
    const st = g.session?.state;
    if (!st || !m.battle && !m.result) return st ? { layout: st.layout, tiles: st.tiles, hazards: st.hazards, pieces: st.pieces.map(pieceLook), selected: null, lit: [], range: [], targets: [], cursor: null, staged: null } : null;
    const b = m.battle;
    return {
      layout: st.layout, tiles: st.tiles, hazards: st.hazards, pieces: st.pieces.map(pieceLook),
      selected: b?.selected ?? null, lit: b?.lit ?? [], range: b?.range ?? [], targets: b?.targets ?? [],
      cursor: g.phase === 'battle' ? g.cursor : null, staged: b?.staged && b.staged.kind === 'move' ? { col: b.staged.col, row: b.staged.row } : null,
    };
  };
  const paint = () => {
    if (g.closed) return;
    const m = model();
    g.look = g.phase === 'battle' || g.phase === 'over' ? lookOf(m) : null;
    g.hud.render(m);
  };

  const bark = (/** @type {string} */ name, /** @type {string} */ text, /** @type {number} */ now) => { if (name && text) g.barks.set(name, { text, until: now + BARK_MS }); };
  // The stake leaves the purse at the deal and the table holds it.
  function deal(/** @type {number} */ now) {
    const r = chosen();
    const no = armyRefusal(g.army);
    if (!r) { g.phase = 'setup'; paint(); return; }
    if (no) { g.why = refusalWords(no); paint(); return; }
    const stake = stakeNow();
    if (stake === null) { g.phase = 'setup'; g.stakeMult = null; paint(); return; }
    const session = new GambitTableSession({ army: g.army.slice(), regular: { name: r.name, seed: r.seed, tier: r.tier }, stake, rand32: d.rand32, now });
    if (session.over) { g.why = refusalWords('rand'); paint(); return; }
    if (stake > 0) deductGold(d.entity, stake);
    const st = session.state;
    const crowns = [g.crown, regularCrown(r.seed, g.crown)];
    g.session = session;
    g.settled = false;
    g.game = {
      stake, regular: r.name, name: r.name, tier: r.tier, crowns,
      dealt: [0, 1].map((s) => st.pieces.filter((p) => p.side === s).length),
      names: new Map(st.pieces.map((p) => [p.id, pieceName(p, crowns)])),
      nightSpent: false,
    };
    g.phase = 'battle';
    g.selected = null; g.staged = null; g.info = null; g.why = null; g.armed = null; g.more = false; g.log = [];
    const king = st.pieces.find((p) => p.side === 0 && p.king);
    g.cursor = king ? [king.col, king.row] : KG_KING_CELL.slice();
    d.say(dealLine(r.name, stake));
    pump(now);
  }
  function pump(/** @type {number} */ now) {
    const s = g.session;
    if (!s) return false;
    const events = s.drain();
    if (events.length) g.motion.feed(events, now, s.state);
    const watched = watching();
    for (const e of events) {
      if (e.t === 'refused') { g.why = e.why === 'link' ? onlineRefusal(e.why) : refusalWords(e.why, { piece: e.cmd?.piece != null ? nameOf(e.cmd.piece) : '', target: e.cmd?.target != null ? nameOf(e.cmd.target) : '' }); continue; }
      const line = watched ? null : logLine(e, { regular: g.game.name, names: nameOf });
      if (line) g.log.push(line);
      if (e.t === 'decided') {
        settle(now);
        if (watched) continue;
        if (e.winner === 0) { sound(SOUND.ArenaFanfareLevelUp, GAMBIT_RESULT_MS); if (g.game?.stake > 0) sound(SOUND.GoldPieces, GAMBIT_RESULT_MS + 600); }
        else if (e.winner === 1 && e.by !== 'forfeit') sound(SOUND.Groan, GAMBIT_RESULT_MS);
      }
    }
    g.log = g.log.slice(-GAMBIT_LOG_MAX);
    if (events.length) {
      const st = s.state;
      const sel = g.selected != null ? pieceById(st, g.selected) : null;
      if (!sel || st.turn !== 0 || st.ending || st.over || s.over) { g.selected = null; g.staged = null; }
      if (g.info?.piece != null && !pieceById(st, g.info.piece)) g.info = null;
    }
    if (s.shown && g.phase === 'battle') { g.phase = 'over'; g.armed = null; g.staged = null; g.selected = null; g.more = false; }
    return events.length > 0;
  }
  // A win pays the stake back doubled, a loss or forfeit leaves it with the regular, and a void game hands it back.
  // The regular's net is booked in the character's night book, so a regular whose night is spent plays for fun.
  function settle(/** @type {number} */ now) {
    const s = g.session;
    if (!s?.over || g.settled) return;
    g.settled = true;
    if (s.over.winner === 0 && !watching()) noteAct('gambit-won');
    const r = g.game;
    const gold = s.settlement() ?? { pay: 0, net: 0 };
    if (gold.pay > 0) addGold(d.entity, gold.pay);
    if (!d.friendly && r.stake > 0 && gold.net !== 0) {
      d.entity.gambitPurses = gambitPursesAfter(d.entity.gambitPurses, d.key, today(), r.name, gold.net);
      r.nightSpent = gold.net > 0 && gambitNightLeft(d.entity.gambitPurses, d.key, today(), r.name, r.tier) < r.tier.stake;
    }
    if (online()) { if (s.over.by !== 'void' && !watching()) setPref('gambitPlayed', true); return; }
    if (s.over.by !== 'void') d.say(resultGold(s.over, r.stake, r.name));
    if (s.over.winner !== null) bark(r.name, barkEnd(s.over.winner === 1, (d.rand32() >>> 0) / 2 ** 32), now);
    if (s.over.by === 'king' || s.over.by === 'forfeit') setPref('gambitPlayed', true);
  }
  function act(/** @type {any} */ cmd, /** @type {number} */ now) {
    const s = g.session;
    if (!s?.playing()) return;
    const piece = cmd.piece != null ? nameOf(cmd.piece) : '';
    const target = cmd.target != null ? nameOf(cmd.target) : '';
    const no = s.act(cmd, now);
    g.staged = null;
    if (no) { g.why = no === 'link' ? onlineRefusal(no) : refusalWords(no, { piece, target }); return; }
    g.why = null;
    pump(now);
  }

  function cellPress(/** @type {number[]} */ cell, /** @type {boolean} */ stage, /** @type {number} */ now) {
    const s = g.session, st = s?.state;
    if (!st || g.phase !== 'battle') return;
    const [c, r] = cell;
    g.cursor = [c, r];
    const mine = s.playing() && st.turn === 0 && !st.ending && !watching();
    const sel = g.selected != null ? pieceById(st, g.selected) : null;
    const pc = pieceAt(st, c, r);
    if (pc && pc.side === 0) {
      g.info = { piece: pc.id }; g.staged = null;
      g.selected = mine ? pc.id : null;
      if (mine) sound(SOUND.ButtonClick);
      return;
    }
    if (pc && sel && mine && foesInRange(st, sel).some((x) => x.id === pc.id)) {
      g.info = { piece: pc.id };
      if (stage) g.staged = { kind: 'attack', target: pc.id };
      else act({ type: 'attack', piece: sel.id, target: pc.id }, now);
      return;
    }
    if (!pc && sel && mine && reachable(st, sel).some(([x, y]) => x === c && y === r)) {
      if (stage) { g.staged = { kind: 'move', col: c, row: r }; g.info = { cell: [c, r] }; }
      else act({ type: 'move', piece: sel.id, col: c, row: r }, now);
      return;
    }
    g.info = pc ? { piece: pc.id } : { cell: [c, r] };
    g.staged = null;
    g.selected = null;
  }
  /**
   * @param {string} id
   * @param {any} [value]
   */
  function press(id, value) {
    if (g.closed) return;
    const now = d.now();
    if (id !== 'say' && id !== g.armed) g.armed = null;
    if (id === 'say') { g.why = typeof value === 'string' ? value : null; paint(); return; }
    if (id === 'guide') { setPref('gambitGuideOpen', !!value); paint(); return; }
    if (id === 'words') { g.wordsOpen = !!value; paint(); return; }
    if (id === 'armies') { g.armiesOpen = !!value; paint(); return; }
    if (id === 'holdem') { d.onHoldem(); return; }
    if (id === 'iliac') { d.onIliac(); return; }
    if (id === 'stand') {
      // A press that ends a game in play asks twice, so a stray Escape cannot forfeit it.
      if (g.session?.playing() && !watching() && g.armed !== 'stand') { g.armed = 'stand'; g.armedAt = now; paint(); return; }
      d.onStand();
      return;
    }
    g.why = null;
    if (online() && onlinePress(id, value, now)) { paint(); return; }
    if (id === 'online' && d.online) { toOnline(); paint(); return; }
    if (g.phase === 'setup') setupPress(id, value, now);
    else if (g.phase === 'army') armyPress(id, value, now);
    else if (g.phase === 'battle') battlePress(id, value, now);
    else overPress(id, now);
    paint();
  }
  function setupPress(/** @type {string} */ id, /** @type {any} */ value, /** @type {number} */ now) {
    if (id === 'regular' && Number.isInteger(value) && g.regs[value]) {
      if (g.regular !== value) { g.regular = value; g.stakeMult = null; bark(g.regs[value].name, barkInvite(), now); }
    } else if (id === 'stake' && GAMBIT_STAKE_MULTS.includes(value)) { g.stakeMult = value; sound(SOUND.GoldPieces); }
    else if (id === 'crown' && Number.isInteger(value) && GAMBIT_CROWNS[value]) { g.crown = GAMBIT_CROWNS[value]; d.entity.gambitCrown = g.crown; }
    else if (id === 'next' && stakeNow() !== null) g.phase = 'army';
  }
  function armyPress(/** @type {string} */ id, /** @type {any} */ value, /** @type {number} */ now) {
    if (id === 'unit' && rosterUnit(value)) {
      g.pressed = value;
      if (canRecruit(g.army, value)) { g.army = [...g.army, value]; g.said = unitJoined(value); sound(SOUND.ButtonClick); return; }
      g.said = armyRefusal([...g.army, value]) === 'units' ? armyFull() : unitTooDear(value, KG_POINT_BUDGET - armyCost(g.army));
      g.why = g.said;
    } else if (id === 'remove' && Number.isInteger(value) && g.army[value] != null) {
      const gone = g.army[value];
      g.army = g.army.filter((_, k) => k !== value);
      g.said = unitLeft(gone);
    } else if (id === 'autofill') {
      const filled = autoFill(g.army, KG_POINT_BUDGET, d.rand32);
      if (filled) { g.army = filled; g.said = null; sound(SOUND.ButtonClick); } else g.why = refusalWords('rand');
    } else if (id === 'clear') { g.army = []; g.said = null; }
    else if (id === 'back') g.phase = 'setup';
    else if (id === 'start') deal(now);
  }
  function battlePress(/** @type {string} */ id, /** @type {any} */ value, /** @type {number} */ now) {
    const s = g.session, st = s?.state;
    if (!st) return;
    if (id === 'piece' && Number.isInteger(value)) {
      const pc = pieceById(st, value);
      if (pc) cellPress([pc.col, pc.row], true, now);
    } else if (id === 'cell' && Array.isArray(value)) cellPress(value, touch(), now);
    else if (id === 'move' && g.staged?.kind === 'move' && g.selected != null) act({ type: 'move', piece: g.selected, col: g.staged.col, row: g.staged.row }, now);
    else if (id === 'strike' && g.staged?.kind === 'attack' && g.selected != null) act({ type: 'attack', piece: g.selected, target: g.staged.target }, now);
    else if (id === 'cancel') { if (g.staged) g.staged = null; else { g.selected = null; g.info = null; } }
    else if (id === 'drink' && g.selected != null) act({ type: 'potion', piece: g.selected }, now);
    else if (id === 'end') { if (s.playing() && st.turn === 0 && !st.ending) sound(SOUND.ButtonClick); act({ type: 'end' }, now); }
    else if (id === 'more') g.more = !g.more;
    else if (id === 'forfeit') {
      if (!s.playing()) return;
      if (g.armed !== 'forfeit') { g.armed = 'forfeit'; g.armedAt = now; return; }
      g.armed = null;
      s.forfeit(now);
      pump(now);
    }
  }
  function overPress(/** @type {string} */ id, /** @type {number} */ now) {
    if (id === 'again') { g.phase = 'army'; deal(now); if (g.phase === 'army') g.phase = 'setup'; }
    else if (id === 'army') { g.phase = 'army'; g.session = null; g.game = null; g.look = null; }
    else if (id === 'regulars') { g.phase = 'setup'; g.session = null; g.game = null; g.look = null; g.stakeMult = null; }
  }

  /** @param {any} w */
  function send(w) {
    if (!d.online) return false;
    g.lastOp = w.op;
    if (w.op === 'act') g.lastCmd = w.cmd;
    const ok = d.online.send({ ...w, table: d.online.table });
    if (!ok && w.op !== 'look' && w.op !== 'stand') g.why = onlineRefusal('link');
    if (w.op === 'stand' || (ok && w.op === 'sit')) d.online.standDue?.(w.op === 'stand' && !ok);
    return ok;
  }
  const sitDown = () => { g.sitting = send({ op: 'sit', chair: d.online.chair, chairs: d.online.chairs, crown: crownIndex(g.crown) }); };
  const standUp = () => { if (mySeat() >= 0 || g.sitting) send({ op: 'stand', gameNo: g.remote.state?.gameNo ?? 0 }); g.sitting = false; };
  function onlinePress(/** @type {string} */ id, /** @type {any} */ value, /** @type {number} */ now) {
    const me = mySeat();
    if (id === 'regulars') { toRegulars(); return true; }
    if (id === 'board' && d.online.board) { readBoard(); return true; }
    if (g.phase === 'setup') {
      if (id === 'sit') { if (me < 0) sitDown(); return true; }
      if (id === 'crown' && Number.isInteger(value) && GAMBIT_CROWNS[value]) { g.crown = GAMBIT_CROWNS[value]; d.entity.gambitCrown = g.crown; return true; }
      return id === 'next' || id === 'regular' || id === 'stake';
    }
    if (g.phase === 'army') {
      const ready = me >= 0 && g.remote.ready(me);
      if (id === 'leave') { standUp(); g.phase = 'setup'; return true; }
      if (id === 'ready') {
        const no = armyRefusal(g.army);
        if (no) { g.why = refusalWords(no); return true; }
        if (me < 0 || g.staking || ready || g.stakeId) return true;
        if (d.online.gold) {
          const pick = onlineModel()?.stakes?.find((/** @type {any} */ x) => x.chosen) ?? null;
          if (!pick?.enabled) { g.why = pick?.why ?? stakeChoose(); return true; }
          readyStaked();
          return true;
        }
        send({ op: 'ready', army: g.army.slice(), crown: crownIndex(g.crown) });
        return true;
      }
      if (id === 'stake' && d.online.gold && GAMBIT_ONLINE_STAKES.includes(value)) {
        const pick = onlineModel()?.stakes?.find((/** @type {any} */ x) => x.n === value);
        if (pick && !pick.enabled) { g.why = pick.why; return true; }
        g.stakePick = value;
        return true;
      }
      if (id === 'unready') { if (ready) send({ op: 'unready' }); return true; }
      if (ready && ['unit', 'remove', 'autofill', 'clear'].includes(id)) send({ op: 'unready' });
      if (id === 'start' || id === 'back') return true;
      return false;
    }
    if (g.phase === 'battle' && watching()) return true;
    if (g.phase === 'over') {
      if (id === 'again') { g.phase = 'army'; g.session = null; g.game = null; g.look = null; g.motion.reset?.(); return true; }
      if (id === 'sit') { if (me < 0) { g.phase = 'setup'; g.session = null; g.game = null; g.look = null; g.motion.reset?.(); sitDown(); } return true; }
      return id === 'army';
    }
    return false;
  }
  async function readyStaked() {
    const amount = g.stakePick;
    if (amount === null || !d.online?.stake) { g.why = onlineRefusal('stake needed'); return; }
    g.staking = true;
    g.why = null;
    paint();
    let r;
    try { r = await d.online.stake(amount); } catch { r = { ok: false, error: 'offline' }; }
    g.staking = false;
    if (g.closed) return;
    if (!r?.ok) { g.why = stakeRefusal(r); paint(); return; }
    g.stakeId = mySeat() >= 0 && send({ op: 'ready', army: g.army.slice(), crown: crownIndex(g.crown), stake: r.stake }) ? r.id ?? null : null;
    paint();
  }
  async function readBoard() {
    if (g.boardOpen && g.board && g.board !== 'reading') { g.boardOpen = false; return; }
    g.boardOpen = true;
    g.board = 'reading';
    let b;
    try { b = await d.online?.board?.(); } catch { b = null; }
    if (g.closed) return;
    g.board = b?.ok ? (b.data ?? b) : 'failed';
    paint();
  }
  function toRegulars() {
    standUp();
    g.mode = 'regulars';
    g.phase = 'setup'; g.session = null; g.game = null; g.look = null; g.armed = null;
    g.places = gambitPlaces(d.frame, d.mySeatFeet);
    g.motion.lay(g.places.end);
  }
  function toOnline() {
    if (g.session?.playing()) return;
    g.mode = 'online';
    g.phase = 'setup'; g.session = null; g.game = null; g.look = null;
    send({ op: 'look' });
  }
  /**
   * @param {any} st
   * @param {number} now
   */
  function openOnline(st, now, dealt) {
    const me = mySeat(), side = me === 1 ? 1 : 0;
    g.watcher = me < 0;
    const host = st.seats[0], guest = st.seats[1];
    g.places = gambitPlaces(d.frame, d.online.chairFeet(host?.chair ?? d.online.chair) ?? d.mySeatFeet, { flip: side === 1 });
    g.motion.reset?.();
    g.motion.lay(g.places.end);
    const session = new RemoteGambitSession({
      side, game: st.game, gameNo: st.gameNo, now, watch: me < 0, midway: !dealt,
      send: (cmd) => send({ op: 'act', gameNo: st.gameNo, cmd }), forfeit: () => send({ op: 'forfeit', gameNo: st.gameNo }),
    });
    const crownOf = (/** @type {any} */ x) => GAMBIT_CROWNS[x?.crown] ?? GAMBIT_CROWNS[0];
    const crowns = side === 1 ? [crownOf(guest), crownOf(host)] : [crownOf(host), crownOf(guest)];
    const name = (side === 1 ? host?.name : guest?.name) ?? '?';
    const view = session.state;
    g.session = /** @type {any} */ (session);
    g.settled = false;
    g.game = {
      stake: me >= 0 && st.pot ? Math.floor(st.pot / 2) : 0, regular: name, name, tier: null, crowns,
      pot: st.pot ?? 0,
      dealt: [0, 1].map((k) => view.pieces.filter((p) => p.side === k).length),
      names: new Map(view.pieces.map((p) => [p.id, pieceName(p, crowns)])), nightSpent: false,
    };
    g.phase = 'battle';
    g.selected = null; g.staged = null; g.info = null; g.why = null; g.armed = null; g.more = false; g.log = [];
    const king = view.pieces.find((p) => p.side === 0 && p.king);
    g.cursor = king ? [king.col, king.row] : KG_KING_CELL.slice();
    if (me >= 0) d.say(dealLine(name, g.game.stake));
    pump(now);
  }
  /** @param {any} f */
  function relay(f) {
    if (g.closed || !d.online || f?.table !== d.online.table) return;
    const now = d.now();
    const events = g.remote.apply(f, d.online.now());
    if (typeof f.error === 'string') {
      const c = g.lastCmd;
      g.why = g.lastOp === 'act' && !['stale', 'no game', 'not seated'].includes(f.error)
        ? refusalWords(f.error, { piece: c?.piece != null ? nameOf(c.piece) : '', target: c?.target != null ? nameOf(c.target) : '' })
        : onlineRefusal(f.error);
      if (g.session instanceof RemoteGambitSession) g.session.sentAt = null;
      g.stakeId = null;
      if (mySeat() < 0) g.sitting = false;
      if (online()) paint();
      return;
    }
    if (!online()) return;
    const st = g.remote.state;
    const me = mySeat();
    if (me >= 0) g.sitting = false;
    if (g.stakeId && me >= 0 && st?.seats?.[me]?.stake) { d.online.seated?.(g.stakeId); g.stakeId = null; }
    const dealt = events.some((/** @type {any} */ e) => e.t === 'game');
    const s = g.session instanceof RemoteGambitSession ? g.session : null;
    if (st?.game && (dealt || !s || s.gameNo !== st.gameNo)) openOnline(st, now, dealt);
    else if (s && s.gameNo === (st?.game ? st.gameNo : st?.last?.gameNo)) s.feed(events, st);
    else if (s && !s.over && !st?.game) { g.session = null; g.game = null; g.look = null; g.phase = 'setup'; g.motion.reset?.(); }
    if (!g.session) {
      if (me >= 0 && g.phase === 'setup') g.phase = 'army';
      else if (me < 0 && g.phase === 'army') g.phase = 'setup';
    }
    paint();
  }

  function pointer(/** @type {number[]} */ at, /** @type {{w: number, h: number, rect?: any}} */ view, /** @type {{touch?: boolean, button?: number}} */ how = {}) {
    if (g.closed || g.phase !== 'battle' || !g.cam || !g.session) return false;
    const { w, h, rect = null } = view, cam = g.cam;
    const ray = rayDirFromScreen(at[0], at[1], w, h, cam.proj, cam.view, cam.eye, rect);
    const p = ray ? tablePoint(cam.eye, ray, g.places.top) : null;
    const built = ray ? gambitPressCell(g.places, g.session.state, cam.eye, ray, g.selected) : null;
    if (!built && (!p || !onFelt(p))) return false;
    if (how.touch) g.finger = true;
    const now = d.now();
    g.armed = null;
    if ((how.button ?? 0) !== 0) { press('cancel'); return true; }
    let cell = built;
    const pressed = built ? pieceAt(g.session.state, built[0], built[1]) : null;
    if (how.touch && pressed?.side !== 1) {
      const m = model();
      const st = g.session.state;
      const candidates = [...st.pieces.filter((x) => x.side === 0).map((x) => [x.col, x.row, 1]), ...(m.battle?.lit ?? []).map((c) => [c[0], c[1], 0]), ...(m.battle?.targets ?? []).map((id) => { const x = pieceById(st, id); return x ? [x.col, x.row, 1] : null; }).filter(Boolean)];
      let best = null, bestD = GAMBIT_SNAP_PX;
      const mid = GAMBIT_CARD_FOOT + gambitCardHeight(g.places.cell) / 2;
      for (const c of candidates) {
        const o = g.places.at(c[0], c[1]);
        const s = projectToScreen(c[2] ? [o[0], o[1] + mid, o[2]] : o, w, h, cam.proj, cam.view, rect);
        const dist = s.front ? Math.hypot(s.x - at[0], s.y - at[1]) : Infinity;
        if (dist <= bestD) { bestD = dist; best = [c[0], c[1]]; }
      }
      cell = best ?? cell;
    }
    if (!cell) { paint(); return true; }
    g.why = null;
    cellPress(cell, !!how.touch, now);
    paint();
    return true;
  }
  const onFelt = (/** @type {number[]} */ p) => {
    const f = d.frame, a = [Math.sin(f.axisYaw), Math.cos(f.axisYaw)];
    const dx = p[0] - f.centre[0], dz = p[2] - f.centre[2];
    return Math.abs(dx * a[0] + dz * a[1]) <= f.halfLong && Math.abs(dx * a[1] - dz * a[0]) <= f.halfShort;
  };
  function key(/** @type {string} */ code) {
    if (g.closed || g.phase !== 'battle' || !g.session) return false;
    const st = g.session.state;
    const k = gambitBoardKey(code);
    if (k?.startsWith('Arrow')) {
      g.cursor = boardCursorStep(g.cursor ?? KG_KING_CELL.slice(), k);
      const pc = pieceAt(st, g.cursor[0], g.cursor[1]);
      g.info = pc ? { piece: pc.id } : { cell: g.cursor.slice() };
      g.armed = null;
      paint();
      return true;
    }
    if (k === 'press') {
      g.armed = null;
      g.why = null;
      if (g.staged) press(g.staged.kind === 'move' ? 'move' : 'strike');
      else { cellPress(g.cursor ?? KG_KING_CELL.slice(), false, d.now()); paint(); }
      return true;
    }
    if (k === 'cancel') {
      if (g.staged || g.selected != null) press('cancel');
      else press('stand');
      return true;
    }
    return false;
  }

  function frame(/** @type {number} */ now) {
    if (g.closed) return;
    let changed = false;
    if (g.armed && now - g.armedAt >= GAMBIT_ARM_MS) { g.armed = null; changed = true; }
    if (g.session) { g.session.tick(now); changed = pump(now) || changed; }
    if (online()) {
      const w = d.online?.welcomes?.() ?? 0;
      if (w !== g.welcomes) { g.stakeId = null; g.sitting = false; if (send({ op: 'look' })) g.welcomes = w; }
      const c = g.remote.state?.game ? g.remote.clockLeft(d.online.now()) : null;
      if (c !== g.clockShown) { g.clockShown = c; changed = true; }
    }
    for (const c of g.motion.sounds(now)) d.play?.(c.clip, c.cell ? g.places.at(c.cell[0], c.cell[1]) : g.places.at((KG_COLS - 1) / 2, (KG_ROWS - 1) / 2));
    if (changed) paint();
  }

  const pieceLook = (/** @type {any} */ p) => ({ id: p.id, side: p.side, col: p.col, row: p.row, king: p.king, unit: p.unit });
  g.hud = createGambitTableHud({ onPress: press, doc: d.doc });
  sound(SOUND.DiceRoll);
  if (online()) send({ op: 'look' });
  paint();
  return {
    g, press, frame, pointer, key, relay,
    draw(/** @type {number} */ _now, /** @type {{proj: any, view: any, eye: number[]}} */ cam) {
      if (g.closed) return;
      if (cam) g.cam = { proj: cam.proj, view: Float32Array.from(cam.view), eye: cam.eye.slice() };
      if (!g.look) return;
      const now = typeof _now === 'number' ? _now : d.now();
      const poses = g.session ? g.motion.poses(g.session.state, now, { reduced: prefersReducedMotion() }) : null;
      g.draw.draw({ places: g.places, look: g.look, crowns: g.game ? g.game.crowns.map(crownIndex) : [3, 0], poses, eye: g.cam?.eye, now });
    },
    lean(now, view, seat) {
      if (g.closed) return null;
      const want = g.phase === 'battle' && !watching() ? 1 : 0;
      const dt = g.leanAt === null ? 0 : Math.max(0, (now - g.leanAt) / 1000);
      g.leanAt = now;
      g.leanK = prefersReducedMotion() ? want : want > g.leanK ? Math.min(want, g.leanK + dt / GAMBIT_LEAN_S) : Math.max(want, g.leanK - dt / GAMBIT_LEAN_S);
      if (g.leanK <= 0) return null;
      const clear = gambitClear(g.hud?.root?.getBoundingClientRect?.() ?? null, view, touch()) ?? g.clearShown ?? undefined;
      g.clearShown = clear ?? null;
      const L = gambitLean(g.places, { aspect: view.aspect, fovY: view.fovY, clear });
      const k = g.leanK * g.leanK * (3 - 2 * g.leanK);
      const eye = [0, 1, 2].map((i) => seat.eye[i] + (L.eye[i] - seat.eye[i]) * k);
      const f = [0, 1, 2].map((i) => seat.fwd[i] + (L.fwd[i] - seat.fwd[i]) * k), m = Math.hypot(f[0], f[1], f[2]) || 1;
      return { eye, fwd: [f[0] / m, f[1] / m, f[2] / m] };
    },
    regularsNow(/** @type {number} */ now) {
      return g.regs.map((r) => { const b = g.barks.get(r.name); return { name: r.name, seed: r.seed, chair: r.chair, say: b && now < b.until ? b.text : null }; });
    },
    box: () => g.hud?.root?.getBoundingClientRect?.() ?? null,
    playing: () => !g.closed && !!g.session?.playing(),
    fingerHeld: () => !g.closed && g.finger,
    fingerUp() { g.finger = false; },
    boardUp: () => !g.closed && g.phase === 'battle',
    staked: () => !g.closed && !!g.session?.playing() && (g.game?.stake ?? 0) > 0,
    seatedOnline: () => !g.closed && mySeat() >= 0,
    // Every road off the seat while a game is under way is a forfeit.
    // `concede` false is a load's road: no concession is made, because the save it loaded predates the deal.
    close({ concede = true } = {}) {
      if (g.closed) return;
      if (online()) standUp();
      else if (concede && g.session?.playing()) { g.session.forfeit(d.now()); pump(d.now()); }
      g.closed = true;
      g.hud?.destroy();
      g.draw?.destroy();
      if (g.release?.()) d.relock?.();
    },
  };
}
