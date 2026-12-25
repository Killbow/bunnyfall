// @ts-check
// BUNNYFALL: the Duty Finder host (systems/duty/dutyHost.js) put into the world: the account service, the party, the
// town's voice, the run's dungeon and the pack. One line in bootWorld (scenes/world.js) registers it, online (and ?shot);
// the Hunters' Lodge clerk opens its window through `open`. Card: tools/codex/cards/duty-finder.md.
import { createDutyHost } from './dutyHost.js';
import { DUTY_TEXT, dutyName } from './dutyWords.js';
import { dutyOf } from '../../net/duty/dutyLaw.js';
import { dutyLocation, isDutyRun } from '../../world/duty/dutyLocation.js';
import { accountDuty } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { kitEnemyName } from '../../bestiary/kitNames.js';
import { eliteLoot } from '../../characters/eliteFoes.js';
import { generateItems } from '../../items/loot.js';
import { addItem } from '../../items/inventory.js';
import { contentOn } from '../../mods/contentOff.js';
import { toast } from '../../ui/kit/kit.js';
import { openDutyReady } from '../../ui/duty/dutyReady.js';
import { openDutyFinderWindow } from '../../ui/dutyFinderWindow.js';
import { createDutyStage } from './dutyStage.js';
import { hurtPlayer } from '../../characters/playerEntity.js';
import { flashPlayerDamage } from '../../ui/damageFlash.js';

/**
 * A boss's drops: one elite roll at the duty's level (or the player's, if higher), two for the last boss, which also
 * rolls the duty's loot table. Numbers are in docs/notes/duty-finder.md for review.
 * @param {any} duty @param {boolean} last @param {{ level?: number, gender?: number }} who @param {() => number} [rolls]
 */
export function dutySpoilItems(duty, last, who, rolls = Math.random) {
  const level = Math.max(duty.level, who.level ?? 1);
  const out = [...eliteLoot(level, rolls)];
  if (last) out.push(...eliteLoot(level, rolls), ...generateItems(duty.table, { level, gender: who.gender ?? 0 }, rolls));
  return out;
}

/**
 * @param {{ townTalk: any, playerEntity: any, modes: () => any, social: () => any, templates: Map<string, any> | null,
 *   feet: () => number[]|null, present?: () => number, peers?: () => any[] | null, saved?: () => void,
 *   renderer?: any, shake?: (k: number) => void, hidden?: () => boolean }} w
 */
export function createDutyWiring(w) {
  const storage = appStorage();
  const api = accountDuty({ fetch: (u, i) => globalThis.fetch(u, i), storage });
  const templateOf = (/** @type {any} */ duty) => w.templates?.get(duty.key) ?? null;
  const runLoc = () => { const m = w.modes(); return m?.mode === 'dungeon' && isDutyRun(m.dungeonLocation) ? m.dungeonLocation : null; };
  const party = () => {
    const s = w.social();
    if (!s?.party) return null;
    return { leads: s.leads(), members: s.party.members.map((/** @type {any} */ m) => String(m.acct)) };
  };
  /** @type {any} */ let host = null;
  const nameOf = (/** @type {string} */ slug) => kitEnemyName(slug) ?? slug;
  const stage = createDutyStage({
    renderer: w.renderer, say: (text) => { if (text) w.townTalk.say(text); }, shake: w.shake, hidden: w.hidden, nameOf,
    peers: () => (w.peers?.() ?? []).map((/** @type {any} */ p) => p?.feet ?? null),
    hurt: (share) => {
      const e = w.playerEntity;
      if (!(e.health > 0)) return;
      const dmg = Math.max(1, Math.round((e.maxHealth || 50) * share));
      hurtPlayer(e, dmg);
      flashPlayerDamage(dmg);
    },
    leave: () => { w.modes()?.leaveDutyRun?.(); },
  });
  host = createDutyHost({
    stage,
    api,
    me: () => api.me(),
    party,
    say: (text) => w.townTalk.say(text),
    toast: (text) => { toast(text); },
    ask: (run) => {
      if (runLoc()?.duty?.run === run.id) return;
      void openDutyReady(run)
        .then((yes) => { if (yes) void host.enter(run).then((/** @type {any} */ r) => { if (r && r.ok === false) toast(DUTY_TEXT.refusal(r.error)); }); });
    },
    enter: (run) => {
      const duty = dutyOf(run.duty);
      const loc = duty ? dutyLocation({ duty: duty.key, run: run.id, n: run.members.length, template: templateOf(duty) }) : null;
      return !!loc && !!w.modes()?.enterDutyRun?.(loc);
    },
    leave: () => !!w.modes()?.leaveDutyRun?.(),
    inRun: runLoc,
    ctx: () => (runLoc() ? w.modes()?.dungeonCtx ?? null : null),
    feet: w.feet,
    present: w.present,
    peers: w.peers,
    spoils: (duty, last) => {
      const e = w.playerEntity, items = dutySpoilItems(duty, last, { level: e.level ?? 1, gender: e.gender ?? 0 });
      for (const it of items) addItem(e.items ??= [], it);
      if (items.length) w.saved?.();
      return items.length;
    },
    store: { get: (k) => storage?.getItem(k) ?? null, set: (k, v) => { try { storage?.setItem(k, v); } catch { } } },
    nameOf,
    on: () => contentOn('dutyFinder'),
  });
  return {
    host,
    /** The Hunters' Lodge clerk's door, and The Breach's mouth, which opens on its own duty (`pick`). @param {{ pick?: string }} [o] */
    open(o = {}) {
      if (!contentOn('dutyFinder')) return false;
      openDutyFinderWindow({ host, party, pick: o.pick });
      return true;
    },
    exteriorSim() { host.tick(); },
    indoorFrame() { host.tick(); },
    /** Probes: the run's arenas as this client stages them (systems/duty/dutyStage.js). */
    stageState: () => stage.state(),
    /** The run's own lights, for the dungeon's light channel (scenes/world.js modeLights). */
    lights: () => host.lights(),
    dispose() { host.dispose(); },
  };
}


/** Shot probe (?shot): `__dutyRun('barrow', run, n)` enters a run's dungeon offline; `__dutyRun('bosses')` lists them;
 *  `__dutyRun('stage')` shows the arenas' gates and fights.
 *  @param {{ modes: () => any, templates: Map<string, any> | null, stage?: () => any }} o */
export function dutyProbe({ modes, templates, stage = () => null }) {
  return (/** @type {string} */ what, /** @type {any} */ run = 1, n = 4) => {
    if (what === 'stage') return stage();
    if (what === 'bosses') {
      return (modes()?.dungeonCtx?.foes ?? []).filter((/** @type {any} */ f) => f?.entity?.dutyBoss)
        .map((/** @type {any} */ f) => ({ i: modes().dungeonCtx.foes.indexOf(f), slug: f.entity.dutyBoss, feet: f.ai?.feet ? [...f.ai.feet] : null, health: f.entity.health, maxHealth: f.entity.maxHealth, phase: f.entity.kitPhase ?? 0 }));
    }
    if (what === 'template') {
      const tp = templates?.get(run) ?? null;
      return { name: tp?.location?.name ?? null, pool: tp?.pool?.length ?? 0, borders: tp?.borders?.length ?? 0, mode: modes()?.mode ?? null };
    }
    const duty = dutyOf(what);
    const loc = duty ? dutyLocation({ duty: duty.key, run, n, template: templates?.get(duty.key) ?? null }) : null;
    return !!loc && !!modes()?.enterDutyRun?.(loc);
  };
}
