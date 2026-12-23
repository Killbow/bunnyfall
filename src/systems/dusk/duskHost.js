// @ts-check
// Dusk Dungeons in the world, with every outside piece passed in (systems/dusk/duskWiring.js wires them): selling
// the amulet, burning it, a party member's way in, and the Dusk Cores a fallen foe gives. Card: dusk-dungeons.
import { DUSK_AMULET_PRICE, DUSK_BURNS_DAY, DUSK_RUN_LIFE_S, DUSK_POLL_MS, DUSK_BURN_MS, DUSK_LOOT_REACH_M, duskCoresOf } from '../../net/dusk/duskLaw.js';
import { duskBurnRefusal, duskSitePixel, isDuskRun } from '../../world/dusk/duskLocation.js';
import { DUSK_TEXT, duskRefusalText } from './duskWords.js';

/**
 * @param {{ api: { state: () => Promise<any>, burn: (site: number, members: string[]) => Promise<any>, enter: (run: number) => Promise<any>, me: () => string|null },
 *   online: () => boolean, here: () => any, tokens: () => number, spendTokens: (n: number) => boolean, giveAmulet: () => void,
 *   spendAmulet: () => boolean, giveCores: (n: number) => void, party: () => string[], enterRun: (run: number, n: number) => boolean,
 *   foes: () => any[], feet: () => number[]|null, play: (ms: number) => Promise<void>, ask: (text: string) => Promise<boolean>,
 *   say: (text: string) => void, toast: (text: string) => void, saved: () => void, now?: () => number, rolls?: () => number,
 *   pixelOfMapId?: (mapId: number) => ({ px: number, py: number } | null) }} d
 */
/** The map ring's radius in map pixels, the bounty ring's size. */
export const DUSK_RING_R = 1.5;

export function createDuskHost(d) {
  const now = d.now ?? (() => Date.now());
  let burning = false, lastPoll = -Infinity, polling = false;
  /** @type {any} */ let lastHere = null, askedIn = null;
  /** Runs this client has been told of, so a member is asked once. */
  const told = new Set();
  /** The open run I may walk back into (the service's answer), marked on the maps until it closes. */
  /** @type {{ id: number, site: number, at: number } | null} */ let open = null;
  /** Foes seen standing; each pays its cores once, when it falls near me. */
  const standing = new WeakSet(), paid = new WeakSet();

  /** The Mages Guild row: its label and the Yes/No box. */
  function row() {
    const box = (/** @type {string|string[]} */ lines, extra = {}) => ({ rows: (Array.isArray(lines) ? lines : [lines]).map((text) => ({ text, center: true })), ...extra });
    return {
      label: () => DUSK_TEXT.row(DUSK_AMULET_PRICE),
      buy: () => box(DUSK_TEXT.offer(DUSK_AMULET_PRICE, d.tokens()), {
        buttons: 'YesNo',
        onYes: () => {
          if (d.tokens() < DUSK_AMULET_PRICE || !d.spendTokens(DUSK_AMULET_PRICE)) return box(DUSK_TEXT.short(DUSK_AMULET_PRICE));
          d.giveAmulet();
          d.saved();
          return box(DUSK_TEXT.bought());
        },
      }),
    };
  }

  /** Why the amulet will not burn where the player stands, or null. */
  function refusal() {
    if (!d.online()) return 'offline';
    return duskBurnRefusal(d.here());
  }

  /** Using the amulet from the pack: the line to show ('' closes the pack while the burn plays). */
  function useAmulet() {
    if (burning) return DUSK_TEXT.busy();
    const why = refusal();
    if (why) return duskRefusalText(why, DUSK_BURNS_DAY);
    void burn();
    return '';
  }

  async function burn() {
    const loc = d.here();
    if (burning || !loc) return { ok: false, error: 'busy' };
    burning = true;
    try {
      const site = loc.mapTableData.mapId >>> 0;
      const members = d.party().filter((m) => m !== d.api.me());
      d.say(DUSK_TEXT.burning());
      const [r] = await Promise.all([d.api.burn(site, members).catch(() => ({ ok: false, error: 'offline' })), d.play(DUSK_BURN_MS)]);
      const run = r?.ok ? r.data?.run : null;
      if (!run || !Number.isInteger(run.id)) { d.toast(duskRefusalText(r?.error ?? 'failed', DUSK_BURNS_DAY)); return { ok: false, error: r?.error ?? 'failed' }; }
      if (d.here() !== loc) { d.toast(DUSK_TEXT.failed()); return { ok: false, error: 'moved' }; }
      d.spendAmulet();
      d.saved();
      told.add(run.id);
      open = run;
      const ok = d.enterRun(run.id, run.members?.length ?? 1);
      if (ok) d.toast(DUSK_TEXT.turned());
      return { ok, run };
    } finally { burning = false; }
  }

  /** An open run this client belongs to: a member far away is told where it is, once; anyone standing in its source
   *  dungeon (the burner coming back too) is asked in, once each time they walk into that dungeon. */
  async function poll() {
    if (polling || !d.online() || !d.api.me()) return;
    polling = true;
    try {
      const r = await d.api.state().catch(() => null);
      const run = r?.ok ? r.data?.run : null;
      if (r?.ok) open = Number.isInteger(run?.id) && Number.isFinite(run?.at) ? run : null;
      if (!run) return;
      const here = d.here();
      if (isDuskRun(here)) { if (here.dusk.run === run.id) told.add(run.id); return; }
      const atSite = !!here && (here.mapTableData?.mapId >>> 0) === run.site;
      if (!atSite) {
        if (!told.has(run.id) && run.burner !== d.api.me()) d.toast(DUSK_TEXT.joinFar());
        told.add(run.id);
        return;
      }
      if (askedIn === here) return;
      askedIn = here;
      const back = told.has(run.id) || run.burner === d.api.me();
      told.add(run.id);
      if (!(await d.ask(back ? DUSK_TEXT.backAsk() : DUSK_TEXT.joinAsk()))) return;
      const e = await d.api.enter(run.id).catch(() => null);
      if (!e?.ok) { d.toast(duskRefusalText(e?.error ?? 'dusk-run', DUSK_BURNS_DAY)); return; }
      if (d.here() === here && d.enterRun(run.id, run.members?.length ?? 1)) d.toast(DUSK_TEXT.turned());
    } finally { polling = false; }
  }

  /** Where the player stands changed: into a dungeon, ask the service now; out of a run, say how to come back. */
  function placeStep() {
    const here = d.here();
    if (here === lastHere) return;
    const was = lastHere;
    lastHere = here;
    if (isDuskRun(was) && !isDuskRun(here)) d.toast(DUSK_TEXT.left());
    if (here && !isDuskRun(here)) { lastPoll = now(); void poll(); }
  }

  /** Inside a run, every frame: a foe that falls near me gives its cores. */
  function runFrame() {
    const loc = d.here();
    if (!isDuskRun(loc)) return;
    const feet = d.feet();
    let cores = 0;
    for (const f of d.foes() ?? []) {
      const e = f?.entity;
      if (!e) continue;
      if (e.health > 0 && !f.dead) { standing.add(e); continue; }
      if (!standing.has(e) || paid.has(e)) continue;
      paid.add(e);
      const at = f.ai?.feet ?? f.feet ?? null;
      if (!feet || !at || Math.hypot(feet[0] - at[0], feet[2] - at[2]) > DUSK_LOOT_REACH_M) continue;
      cores += duskCoresOf({ elite: !!e.eliteFoe }, d.rolls);
    }
    if (cores > 0) { d.giveCores(cores); d.say(DUSK_TEXT.cores(cores)); d.saved(); }
  }

  /** The open run's site as a ring on the maps (the bounty ring's shape), with the minutes left; none once it closes. */
  function mapMarks() {
    if (!open || !d.online()) return [];
    const leftS = open.at + DUSK_RUN_LIFE_S - now() / 1000;
    if (!(leftS > 0)) { open = null; return []; }
    const p = duskSitePixel(open.site, d.pixelOfMapId ?? (() => null));
    if (!p || !Number.isInteger(p.px) || !Number.isInteger(p.py)) return [];
    return [{ cx: p.px + 0.5, cy: p.py + 0.5, r: DUSK_RING_R, label: DUSK_TEXT.mapMark(Math.ceil(leftS / 60)) }];
  }

  return {
    row, useAmulet, burn, poll, runFrame, refusal, placeStep, mapMarks,
    tick() {
      placeStep();
      runFrame();
      if (now() - lastPoll >= DUSK_POLL_MS) { lastPoll = now(); void poll(); }
    },
    dispose() { told.clear(); },
  };
}
