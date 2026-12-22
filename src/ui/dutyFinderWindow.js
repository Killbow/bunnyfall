// @ts-check
// BUNNYFALL: the Duty Finder's window, opened by the Hunters' Lodge clerk (guilds/bunnyServices.js): the duties on the
// left, the chosen one's banner, encounters and party seats on the right, the day's runs as pips, and a live line while
// the party waits. What the buttons ask of the service comes from systems/duty/dutyHost.js; the pictures from
// ui/duty/dutyArt.js. Card: tools/codex/cards/duty-finder.md.
import { openWindow, uiButton, uiNote, uiEmpty, uiLoading, h, toast } from './kit/kit.js';
import { DUTIES, DUTY_PARTY_MAX, DUTY_DAILY_RUNS, dutyOf } from '../net/duty/dutyLaw.js';
import { DUTY_TEXT, dutyName, dutyBlurb } from '../systems/duty/dutyWords.js';
import { kitEnemyName } from '../bestiary/kitNames.js';
import { dutyBanner, dutyCrest, lodgeEmblem, seatFigure } from './duty/dutyArt.js';
import { mountDutyCss } from './duty/dutyCss.js';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V'];

/** Minutes and seconds. @param {number} s */
export const dutyClock = (s) => { const v = Math.max(0, Math.floor(s)); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; };

/** The four seats, `taken` of them filled. @param {number} taken */
export function dutySeats(taken) {
  return h('div', { class: 'df-seats' }, ...Array.from({ length: DUTY_PARTY_MAX }, (_, i) => {
    const on = i < taken;
    return h('div', { class: 'df-seat', data: { taken: on ? 1 : 0 } }, seatFigure(on),
      h('span', { class: 'df-seat-l' }, !on ? DUTY_TEXT.seatOpen() : i === 0 ? DUTY_TEXT.seatYou() : DUTY_TEXT.seatAlly()));
  }));
}

/** A duty's banner: its scene, the shade, its name and badges, and a ribbon for a state. @param {string} key @param {string|null} [ribbon] */
export function dutyBannerBlock(key, ribbon = null) {
  const duty = dutyOf(key);
  return h('div', { class: 'df-banner' }, dutyBanner(key), h('div', { class: 'df-shade' }),
    h('div', { class: 'df-cap' },
      h('p', { class: 'df-kicker' }, DUTY_TEXT.kind(DUTY_PARTY_MAX)),
      h('h3', { class: 'df-cap-name' }, dutyName(key)),
      duty ? h('div', { class: 'df-badges' },
        h('span', { class: 'df-badge' }, DUTY_TEXT.levelShort(duty.level)),
        h('span', { class: 'df-badge' }, DUTY_TEXT.bosses(duty.bosses.length)),
        h('span', { class: 'df-badge' }, DUTY_TEXT.dropsEvery())) : null),
    ribbon ? h('span', { class: 'df-ribbon' }, ribbon) : null);
}

/** The duty the window opens on: `chosen` when it is a duty, else the first. @param {string} [chosen] */
export const dutyStartPick = (chosen) => (chosen && dutyOf(chosen) ? chosen : DUTIES[0].key);

/** `pick` opens on that duty (The Breach's mouth opens on its own).
 * @param {{ host: any, party: () => { leads: boolean, members: string[] } | null, now?: () => number, pick?: string }} o */
export function openDutyFinderWindow({ host, party, now = () => Date.now(), pick: chosen }) {
  mountDutyCss();
  const body = h('div', { class: 'df' }, uiLoading());
  const foot = h('div', { class: 'ui-bar' });
  /** @type {any} */ let timer = 0;
  /** @type {() => void} */ let unwatch = () => {};
  const win = openWindow({ title: DUTY_TEXT.title(), body, foot, size: 'lg', onClose: () => { clearInterval(timer); unwatch(); } });
  /** @type {string} */ let pick = dutyStartPick(chosen);
  let picked = pick === chosen;
  /** Runs a button's ask and says a refusal. @param {() => Promise<any>} ask */
  const act = (ask) => ask().then((r) => { if (r && r.ok === false) toast(DUTY_TEXT.refusal(r.error)); else draw(); return !!r?.ok; });
  /** @type {HTMLElement|null} */ let clock = null;

  function draw() {
    const s = host.state();
    body.replaceChildren(); foot.replaceChildren(); clock = null;
    if (!s) { body.append(uiEmpty(DUTY_TEXT.refusal(undefined))); return; }
    const p = party(), ticket = s.ticket, run = s.run, here = host.inRun();
    const max = s.max ?? DUTY_DAILY_RUNS, used = Math.max(0, max - s.left);
    // The duty the party is busy with is the one shown, until the player picks another.
    if (!picked) pick = (run && (run.offered || run.entered) ? run.duty : ticket?.duty) ?? pick;

    body.append(h('div', { class: 'df-top' }, lodgeEmblem(),
      h('div', {}, h('p', { class: 'df-kicker' }, DUTY_TEXT.lodge()), h('p', { class: 'df-tag' }, DUTY_TEXT.sub())),
      h('div', { class: 'df-runs' }, h('p', { class: 'df-kicker' }, DUTY_TEXT.runsToday()),
        h('div', { class: 'df-pips', 'aria-hidden': 'true' }, ...Array.from({ length: max }, (_, i) => h('span', { class: 'df-pip', data: { used: i < used ? 1 : 0 } }))),
        h('span', { class: 'df-runs-n' }, DUTY_TEXT.runsCount(s.left, max)))));

    if (ticket) {
      clock = h('span', { class: 'df-search-time' }, dutyClock(now() / 1000 - ticket.at));
      body.append(h('div', { class: 'df-search', data: { duty: ticket.duty } },
        h('p', { class: 'df-search-txt' }, DUTY_TEXT.searching(dutyName(ticket.duty), ticket.members.length)), clock));
    }

    const list = h('nav', { class: 'df-list' }, h('p', { class: 'df-kicker df-list-h' }, DUTY_TEXT.duties()));
    for (const d of DUTIES) {
      const wait = s.waiting?.[d.key] ?? 0;
      const entry = h('button', { type: 'button', class: 'df-entry', data: { duty: d.key }, 'aria-pressed': String(d.key === pick) },
        dutyBanner(d.key), h('span', { class: 'df-entry-shade' }), dutyCrest(d.key), h('span', { class: 'df-entry-name' }, dutyName(d.key)),
        h('span', { class: 'df-entry-sub' }, [DUTY_TEXT.levelShort(d.level), wait ? DUTY_TEXT.waiting(wait) : null].filter(Boolean).join(' · ')));
      entry.addEventListener('click', () => { pick = d.key; picked = true; draw(); });
      list.append(entry);
    }
    list.append(h('div', { class: 'df-rewards' }, h('p', { class: 'df-kicker' }, DUTY_TEXT.rewards()),
      h('p', { class: 'df-reward' }, DUTY_TEXT.rewardBoss()), h('p', { class: 'df-reward' }, DUTY_TEXT.rewardLast()),
      h('p', { class: 'df-reward' }, DUTY_TEXT.rewardDaily(DUTY_DAILY_RUNS))));

    const duty = dutyOf(pick);
    if (!duty) return;
    const mine = run && run.duty === pick && (run.offered || run.entered) ? run : null;
    const ribbon = mine && here ? DUTY_TEXT.ribbonInside() : mine?.offered ? DUTY_TEXT.ribbonReady() : ticket?.duty === pick ? DUTY_TEXT.ribbonQueued() : null;
    const seatsTaken = mine ? mine.members.length : ticket?.duty === pick ? ticket.members.length : Math.max(1, p?.members.length ?? 1);
    const notes = [
      s.left <= 0 ? uiNote(DUTY_TEXT.spent(), 'warn') : null,
      p && p.members.length > 1 ? uiNote(DUTY_TEXT.party(p.members.length)) : uiNote(DUTY_TEXT.solo()),
      ticket?.fill ? uiNote(DUTY_TEXT.queuedFill()) : null,
    ].filter(Boolean);
    const detail = h('section', { class: 'df-detail', data: { duty: pick } }, dutyBannerBlock(pick, ribbon),
      h('div', { class: 'df-info' },
        h('p', { class: 'df-blurb' }, dutyBlurb(pick)),
        h('div', {}, h('h4', { class: 'df-h' }, DUTY_TEXT.encounters()),
          h('ol', { class: 'df-bosses' }, ...duty.bosses.map((b, i, all) => h('li', { class: 'df-boss', data: { last: i === all.length - 1 ? 1 : 0 } },
            h('span', { class: 'df-num' }, h('span', {}, NUMERALS[i] ?? String(i + 1))),
            h('span', { class: 'df-boss-name' }, kitEnemyName(b.slug) ?? b.slug,
              i === all.length - 1 ? h('span', { class: 'df-boss-note' }, DUTY_TEXT.finalBoss()) : null))))),
        h('div', {}, h('h4', { class: 'df-h' }, DUTY_TEXT.yourParty()), dutySeats(seatsTaken)),
        h('div', { class: 'df-notes' }, ...notes)));
    body.append(h('div', { class: 'df-main' }, list, detail));

    // The foot: one main action for the state the party is in.
    const enterRun = (/** @type {any} */ r) => act(() => host.enter(r)).then((ok) => { if (ok) win.close(); });
    if (here) foot.append(uiButton({ label: DUTY_TEXT.leaveRun(), kind: 'danger', onPress: () => { host.leaveRun(); win.close(); } }));
    else if (run?.offered) foot.append(uiButton({ label: DUTY_TEXT.commence(), kind: 'primary', onPress: () => enterRun(run) }));
    else if (run?.entered) foot.append(uiButton({ label: DUTY_TEXT.goBack(), kind: 'primary', onPress: () => enterRun(run) }));
    else if (ticket) {
      foot.append(uiButton({ label: DUTY_TEXT.leaveQueue(), onPress: () => act(() => host.leaveQueue()) }));
      if (ticket.fill) foot.append(uiButton({ label: DUTY_TEXT.goAsWeAre(), kind: 'primary', title: DUTY_TEXT.goAsWeAreHint(), onPress: () => act(() => host.goNow()) }));
    } else {
      const off = s.left <= 0;
      foot.append(
        uiButton({ label: DUTY_TEXT.goAsWeAre(), title: DUTY_TEXT.goAsWeAreHint(), disabled: off, onPress: () => act(() => host.queue(pick, false)) }),
        uiButton({ label: DUTY_TEXT.queue(), kind: 'primary', title: DUTY_TEXT.queueHint(), disabled: off, onPress: () => act(() => host.queue(pick, true)) }));
    }
  }

  unwatch = host.watch(() => { if (win.isOpen()) draw(); });
  timer = setInterval(() => { const t0 = host.state()?.ticket?.at; if (clock && t0) clock.textContent = dutyClock(now() / 1000 - t0); }, 1000);
  void host.refresh().then(draw).catch(() => body.replaceChildren(uiEmpty(DUTY_TEXT.refusal(undefined))));
  return win;
}
