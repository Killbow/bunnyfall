// @ts-check
import { HALL_OF_RECORDS_SHUT } from '../homes/onlineHomes.js';
import { accountRefusalText } from '../net/accountClient.js';
import {
  seatInfoLine, seatWeekLine, seatSpanWords, seatStandingLine, seatNoStandingsLine, seatMineLines, seatTributeLine, seatMay,
  SEAT_PLEDGE_WORDS, SEAT_PLEDGE_REGIONS_MAX, TRIBUTE_MARKS_PER_INFLUENCE, CLAIM_THRESHOLD, CLAIM_FEE, CONTESTED_MARGIN, ACCOUNT_SEAT_WEEK_CAP, SEAT_MEMBER_WAIT_S,
  seatHolderLine, seatBattleLine, seatClaimLine, chronicleLine, SEAT_RELINQUISH_WORDS,
  seatRuleLine, seatHoldingLines, edictLine, edictMayFollow, edictForTier, royalTourneyLines, EDICTS, seatTitheCap, SEAT_LEVER_RANKS, BOUNTY_MARKS,
  politicsRows, POLITICS_ACTS, seasonLine, guildWords,
  sideLine, siegeWindowText, SIEGE_WINDOW_DAYS, SIEGE_WINDOW_HOURS, SIEGE_WINDOW_DEFAULT, SELLSWORD_FEE_MAX, passOpens, passWindowEnds,
  CROWN_SIEGE_SLOT, CROWN_SEAT_REGIONS, STANDING_START, STANDING_UNREST, UNREST_BONUS, TITHE_CAP, SEAT_LEGACY_SHARE,
} from '../net/townSeatLaw.js';
import { fightAnnouncement } from '../net/siegeHerald.js';
import { GUILD_RANK_MASTER } from '../net/guildLaw.js';
import { tideLine } from '../net/tideLaw.js';
import { drawSeatWorks } from './seatWorks.js';
import { towersText } from '../net/fortLaw.js';
import { heraldryIndex, armsNamed } from '../net/heraldryIndex.js';
import { heraldrySwatch, chronicleGuildOf } from './heraldrySwatch.js';
import { t } from './textManager.js';

export const SEAT_RELINQUISH_ARM_MS = 4000;

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', `act ${cls}`, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e?.stopPropagation?.(); return onPress(); };
  return b;
};

export const SEAT_TAB_WORDS = Object.freeze({
  reading: 'Reading the week\'s standings...',
  slow: 'The standings did not load.',
  shut: 'The seats are not open to you yet.',
});
export const SEAT_PANELS = Object.freeze({
  about: 'What this is', guide: 'How the seat war works', words: 'Words on this board',
  week: 'This week', battle: 'This week\'s battle', standings: 'Standings', mine: 'Your company', holding: 'The holder\'s orders',
  chronicle: 'The Chronicle',
});
export const SEAT_PHASES = Object.freeze([['muster', 'Muster'], ['reckoning', 'Reckoning'], ['turning', 'Turning']]);
/** @param {{ tier?: string }} seat */
export function seatGuide(seat) {
  const t = seat?.tier === 'crown' ? 'crown' : 'palace';
  const n = (x) => Number(x).toLocaleString('en-US');
  return [
    ['Pledge', `In the Muster, a company's Officers or Captain pledge it to one seat a region, in up to ${SEAT_PLEDGE_REGIONS_MAX} regions. Pledges lock at the Reckoning, Friday 18:00 UTC.`],
    ['Earn', `Members ${n(SEAT_MEMBER_WAIT_S / 86400)} days in the company earn influence in the seat's region: walking the town (the Watch), closing Dagon's Breaches, a home in the town, Renown and seat writs. The Captain adds Tribute from the treasury. One account counts for at most ${n(ACCOUNT_SEAT_WEEK_CAP)} a week at a seat.`],
    ['Claim', `At the Turning, Sunday 18:00 UTC, an unheld Charter goes to the strongest company with at least ${n(CLAIM_THRESHOLD[t])} influence whose treasury can pay ${n(CLAIM_FEE[t])} Imperial Argents. Two companies within ${Math.round(CONTESTED_MARGIN * 100)}% of each other meet in a Tourney for it.`],
    ['Siege', `A held Charter is challenged by beating the holder's defense with at least ${n(CLAIM_THRESHOLD[t])}: the strongest challenger wins a Right of Siege, fought in the holder's battle window. Sign for your side on this tab.`],
    ['Hold', 'The holder sets the Tithe and an Edict and pays upkeep each week. Keeping the town raises its Standing. At a Standing of 0 the town revolts.'],
  ];
}

/** @param {{ name: string }} seat */
export const seatAbout = (seat) => `${seat.name} is a seat: one player company at a time holds its Charter and rules the town. `
  + 'Each week the companies pledged here earn influence. At the week’s end the strongest takes an unheld Charter, or wins the right to fight its holder for it.';

/**
 * @param {{ region: number }} seat
 * @param {any} data
 */
export function seatMayPledgeHere(seat, data) {
  const mine = data?.mine ?? null;
  const pledges = mine?.pledges ?? [];
  return !!mine && data?.phase === 'muster' && seatMay(mine.rank, 'pledge') && !pledges.some((/** @type {any} */ p) => p.region === seat.region)
    && pledges.length < SEAT_PLEDGE_REGIONS_MAX;
}

/**
 * @param {{ name: string, region: number, key: number }} seat
 * @param {any} data
 * @param {{ nameOf?: (key: number) => (string|null), nowS?: number }} [o]
 */
export function seatNextStep(seat, data, { nameOf = () => null, nowS = NaN } = {}) {
  const mine = data?.mine ?? null;
  const left = (/** @type {unknown} */ at) => (Number.isFinite(at) && Number.isFinite(nowS) ? ` (in ${seatSpanWords(Number(at) - nowS)})` : '');
  if (!mine) return t('notice.seat.needCompany', 'You need a company to take part. Open Social (beside the chat), then its Company page to join or found one. A company needs an account with a username and a password.');
  const here = (mine.pledges ?? []).find((/** @type {any} */ p) => p.region === seat.region) ?? null;
  if (!here) {
    if (data?.phase !== 'muster') return `Pledges are locked until the Turning, Sunday 18:00 UTC${left(data?.turningAt)}. Your company can pledge here in next week's Muster.`;
    if ((mine.pledges ?? []).length >= SEAT_PLEDGE_REGIONS_MAX) return `Your company has pledged in ${SEAT_PLEDGE_REGIONS_MAX} regions this week, the most it can. Take one pledge down to pledge here.`;
    return seatMay(mine.rank, 'pledge')
      ? `Pledge your company to ${seat.name} before Friday 18:00 UTC${left(data?.reckoningAt)}.`
      : `Ask an Officer or your Captain to pledge your company to ${seat.name} before Friday 18:00 UTC${left(data?.reckoningAt)}.`;
  }
  if (here.key !== seat.key) return t('notice.seat.fightsElsewhere', 'Your company fights for {seat} this week, and what you earn counts there.', { seat: nameOf(here.key) ?? 'another seat of this region' });
  if (!mine.seasoned) return `You count for your company once you have been in it ${SEAT_MEMBER_WAIT_S / 86400} days.`;
  if (mine.bound && mine.bound !== mine.guild) return t('notice.seat.boundElsewhere', 'Your account fights for another company this week, and what you earn counts there.');
  return here.held
    ? t('notice.seat.holdsCharter', 'Your company holds this Charter. Earn influence here to keep its defense above every challenger: walk the town, close Dagon\'s Breaches, keep a home here, gain Renown, fill seat writs.')
    : t('notice.seat.earnHere', 'Earn influence for your company here: walk the town, close Dagon\'s Breaches, keep a home here, gain Renown, fill seat writs.');
}

/** @param {{ tier?: string }} seat */
export function seatWords(seat) {
  const t = seat?.tier === 'crown' ? 'crown' : 'palace';
  return [
    ['Charter', 'The right to rule this town. One player company holds it at a time.'],
    ['Influence', `A company’s score at this seat for the week, earned by its members and bought with Tribute. ${SEAT_LEGACY_SHARE === 0.1 ? 'A tenth' : `${Math.round(SEAT_LEGACY_SHARE * 100)}%`} carries into the next week (none past a Season’s end), and the rest is cleared at the Turning.`],
    ['Muster, Reckoning, Turning', 'The week\'s three parts. The Muster, Sunday 18:00 to Friday 18:00 UTC: companies pledge. The Reckoning, to Sunday 18:00: pledges are locked, influence still counts. The Turning, Sunday 18:00: the week is settled.'],
    ['Pledge', 'A company’s choice of the one seat it fights for in a region this week. Its members\' work counts there: the Watch, a home and seat writs in that seat’s town, plus Dagon’s Breaches and Renown anywhere in the region.'],
    ['Defence', 'The holder\'s strength here this week: its own influence, raised or cut by the town\'s Standing, its last siege, how many seats it holds and its liege. A challenger must beat it.'],   // seatDefence
    ['Right of Siege', `Won at the Turning by the strongest challenger past the defense (and at least ${CLAIM_THRESHOLD[t].toLocaleString('en-US')} influence): a battle with the holder for the Charter, in the holder's battle window.`],
    ['Tourney', `Two companies that pass the claim's line within ${Math.round(CONTESTED_MARGIN * 100)}% of each other fight for an unheld Charter in a Tourney.`],
    ['Standing', `How the town feels about its holder, from 0 to 100. A new Charter starts at ${STANDING_START}. Under ${STANDING_UNREST} the town is in Unrest and challengers earn ${Math.round(UNREST_BONUS * 100)}% more influence. At 0 it revolts.`],
    ['Tithe', `The holder's cut of each sale at the Notice Boards of its part of the region, set once a week (at most ${TITHE_CAP[t]}% here, more with a Market Hall).`],
    ['Edict', 'A law the holder proclaims for the coming week, such as a Market Day, a Curfew or a Festival. Some raise the town\'s Standing, some lower it.'],
    ['Tribute', `Imperial Argents the Captain pays from the treasury for influence: 1 for every ${TRIBUTE_MARKS_PER_INFLUENCE} Imperial Argents, at most a fifth of the company's influence here a week. The Imperial Argents are spent.`],
    ['Sellsword', 'A player of neither company in the battle, hired for a fee by one side\'s Captain to fight on that side.'],
    ['The Works', 'The seat\'s own buildings, such as Walls, a Gatehouse, Watchtowers, Barracks and a Market Hall. The holder builds them with Imperial Argents and the goods in its stockpile. They stay with the seat when the Charter changes hands, and each drops a grade.'],
    ['Fealty and Pacts', 'A company holding a palace in a crown\'s kingdom can swear fealty to the crown\'s holder. The vassal pays the crown a share of its Tithe and gains half the crown\'s reach in its defense, and neither can pledge against the other. A Pact of non-aggression stops two companies pledging against each other\'s seats for the rest of a Season.'],
    ['Season and Tide', 'A Season is a run of weeks, and This week shows which week of it this is. A Tide is the week\'s change of fortune in a land, such as a Harvest, a Blight or a Plague.'],
  ];
}
/**
 * @param {(tag: string, cls?: string|null, text?: string|null) => any} make
 * @param {string} cls
 * @param {string} title
 * @param {boolean} open
 * @param {(open: boolean) => void} chose
 */
export function boardFold(make, cls, title, open, chose) {
  const d = make('details', cls);
  d.open = open;
  const s = make('summary', null, title);
  // The press runs before the browser flips open, so the choice is the opposite; toggle also fires for the default.
  s.onclick = () => chose(!d.open);
  d.append(s);
  return d;
}

/**
 * @param {{ region: number }} seat
 * @param {any} data
 */
export const seatGuideOpen = (seat, data) => !(data?.mine?.pledges ?? []).some((/** @type {any} */ p) => p.region === seat.region);

const SHUT = new Set(['seats-closed', 'no-session', 'auth', 'seat-unconfirmed']);

/**
 * @param {{ seat: { key: number, name: string, region: number, tier: string }, book: ReturnType<typeof import('../net/townSeatBook.js').createTownSeatBook>, nameOf?: (key: number) => (string|null), banner?: (heraldry: any, width: number) => (Node|null), enterBattle?: (seat: any, fight: any) => boolean, enterRoyal?: (seat: any, royal: any, watch: boolean) => boolean, readRecords?: (seat: any) => Promise<boolean>, port?: boolean, countName?: (key: string, n: number) => string }} host
 * @param {{ busy: () => boolean, run: (start: () => Promise<any>) => any, rerender: () => void, nowS: () => number, alive?: () => boolean }} ui
 */
export function createSeatTab(host, ui) {
  const { seat, book } = host;
  const nameOf = host.nameOf ?? (() => null);
  const banner = host.banner ?? (() => null);
  let data = null, error = null, loading = false;
  let queued = null;
  let tributeDrakes = 0;
  let armedAt = -Infinity;
  let disarm = null;
  let titheAsk = null, edictAsk = null, bountyAside = 200;
  let windowAsk = null, hireHandle = '', hireFee = 0;
  let politicsTag = '';
  let forts = null;
  let guideOpen = null;
  let wordsOpen = false;

  async function load(force) {
    // A reload asked while one is in flight is queued and run after it.
    if (loading) { queued = !!(queued || force); return; }
    loading = true; ui.rerender();
    let r, f;
    // Asked at once with the standings, never after their answer.
    const works = book.forts ? Promise.resolve().then(() => book.forts(seat.key)).catch(() => null) : null;
    try { r = await book.standings(seat.key, { force }); } catch { r = { data: null, error: 'offline' }; }
    try { f = r.data && works ? await works : null; } catch { f = null; }
    loading = false;
    if (ui.alive && !ui.alive()) { queued = null; return; }
    if (r.data) data = r.data;
    if (f?.data) forts = f.data;
    error = r.error;
    if (queued !== null) { const again = queued; queued = null; load(again); return; }
    ui.rerender();
  }
  const act = (start) => ui.run(async () => { const r = await start(); load(true); return r; });
  const disarmLater = () => {
    if (disarm) clearTimeout(disarm);
    disarm = setTimeout(() => { disarm = null; if (!ui.alive || ui.alive()) ui.rerender(); }, SEAT_RELINQUISH_ARM_MS);
  };

  const targetOf = () => {
    const need = CLAIM_THRESHOLD[seat.tier === 'crown' ? 'crown' : 'palace'];
    return Number.isFinite(data?.defence) ? Math.max(need, data.defence + 1) : need;
  };
  function standingsNode() {
    const list = el('ol', 'notice-standings');
    const rows = data?.standings ?? [];
    const holderId = data?.holder?.guild?.id ?? null;
    const target = targetOf();
    rows.forEach((s, i) => {
      const li = el('li', `notice-standing${data?.mine?.guild === s.guild.id ? ' mine' : ''}`);
      const img = banner(s.guild.heraldry, 26);
      li.append(img ?? el('span', 'seat-nobanner'));
      li.append(el('span', null, seatStandingLine(s, i)));
      if (s.guild.id !== holderId) {
        const share = Math.max(0, Math.min(1, (Number(s.influence) || 0) / target));
        const bar = el('span', `seat-bar${share >= 1 ? ' past' : ''}`);
        bar.setAttribute('title', `${Number(s.influence || 0).toLocaleString('en-US')} of ${target.toLocaleString('en-US')} ${holderId ? t('notice.seat.toWinSiege', 'to win a Right of Siege') : t('notice.seat.toClaim', 'to claim the Charter')}`);
        const fill = el('i');
        fill.style.width = `${(share * 100).toFixed(1)}%`;
        bar.append(fill);
        li.append(bar);
      }
      list.append(li);
    });
    if (!rows.length) list.append(el('li', 'notice-empty', seatNoStandingsLine(seat)));
    for (const w of Array.isArray(data?.towers) ? data.towers : []) list.append(el('li', 'notice-seat-towers', towersText(seat.name, guildWords({ name: w.name, tag: w.tag }), w.share)));
    return list;
  }

  function leversNode(mine) {
    const out = el('div', 'notice-seat-levers');
    const here = mine.pledges.find((p) => p.region === seat.region) ?? null;
    const busy = ui.busy();
    if (seatMay(mine.rank, 'pledge') && data.phase === 'muster' && !here?.held) {
      let b = null;
      if (here?.key === seat.key) b = button('notice-seat-drop', SEAT_PLEDGE_WORDS.drop, () => act(() => book.unpledge(seat.region)));
      else if (here) b = button('notice-seat-pledge', SEAT_PLEDGE_WORDS.move(seat), () => act(() => book.pledge(seat)));
      else if (mine.pledges.length >= SEAT_PLEDGE_REGIONS_MAX) out.append(el('p', 'notice-seat-mine', SEAT_PLEDGE_WORDS.full));
      else b = button('notice-seat-pledge', SEAT_PLEDGE_WORDS.pledge(seat), () => act(() => book.pledge(seat)));
      if (b) { b.disabled = busy; out.append(b); }
    }
    if (seatMay(mine.rank, 'tribute') && here?.key === seat.key) {
      const room = Math.max(0, Number(mine.tributeRoom) || 0);
      out.append(el('p', 'notice-seat-mine', seatTributeLine(room)));
      if (room >= TRIBUTE_MARKS_PER_INFLUENCE) {
        const n = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-drakes'));
        n.type = 'number'; n.min = String(TRIBUTE_MARKS_PER_INFLUENCE); n.step = String(TRIBUTE_MARKS_PER_INFLUENCE); n.max = String(room);
        if (!tributeDrakes || tributeDrakes > room) tributeDrakes = Math.min(100, room - (room % TRIBUTE_MARKS_PER_INFLUENCE));
        n.value = String(tributeDrakes);
        n.setAttribute('aria-label', t('notice.seat.tributeLabel', 'Argents for Tribute'));
        n.setAttribute('data-focus', 'seat-tribute');
        n.oninput = () => { tributeDrakes = Math.floor(Number(n.value) || 0); };
        const pay = button('notice-seat-tribute', t('notice.seat.payTribute', 'Pay Tribute'), () => {
          const marks = Math.floor(tributeDrakes / TRIBUTE_MARKS_PER_INFLUENCE) * TRIBUTE_MARKS_PER_INFLUENCE;
          if (marks < TRIBUTE_MARKS_PER_INFLUENCE || marks > room) return ui.run(async () => ({ ok: false, text: accountRefusalText('bad-tribute') }));
          return act(() => book.tribute(seat, marks));
        });
        pay.disabled = busy;
        out.append(n, pay);
      }
    }
    return out;
  }

  function holdingNode(h) {
    const out = el('div', 'notice-seat-levers');
    const busy = ui.busy();
    const cap = seatTitheCap(seat);
    if (h.titheWeek !== data.week) {
      const n = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-tithe'));
      n.type = 'number'; n.min = '0'; n.max = String(cap); n.step = '1';
      n.value = String(titheAsk ?? h.tithe);
      n.setAttribute('aria-label', t('notice.seat.titheLabel', 'The Tithe, in percent'));
      n.setAttribute('data-focus', 'seat-tithe');
      n.oninput = () => { titheAsk = Math.floor(Number(n.value) || 0); };
      const set = button('notice-seat-tithe-set', t('notice.seat.setTithe', 'Set the Tithe'), () => act(() => book.tithe(seat, Math.max(0, Math.min(cap, titheAsk ?? h.tithe)))));
      set.disabled = busy;
      out.append(n, set);
    } else out.append(el('p', 'notice-seat-mine', t('notice.seat.titheSet', 'The Tithe has been set this week.')));
    const sel = /** @type {HTMLSelectElement} */ (el('select', 'notice-input notice-seat-edict'));
    sel.setAttribute('aria-label', t('notice.seat.edictLabel', 'The Edict for next week'));
    const allowed = Object.keys(EDICTS).filter((k) => edictForTier(k, seat.tier) && edictMayFollow(k, h.edict));
    for (const k of allowed) {
      const o = /** @type {HTMLOptionElement} */ (el('option', null, EDICTS[k].name));
      o.value = k;
      sel.append(o);
    }
    const chosen = edictAsk && allowed.includes(edictAsk) ? edictAsk : (h.next && allowed.includes(h.next) ? h.next : allowed[0] ?? null);
    if (chosen) sel.value = chosen;
    sel.onchange = () => { edictAsk = sel.value; ui.rerender(); };
    out.append(sel);
    const words = edictLine(chosen, seat.tier, data?.tides?.next ?? 'calm');
    if (words) out.append(el('p', 'notice-seat-mine', words));
    if (chosen === 'bounty') {
      const a = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-bounty'));
      a.type = 'number'; a.min = String(BOUNTY_MARKS); a.step = String(BOUNTY_MARKS); a.value = String(bountyAside);
      a.setAttribute('aria-label', t('notice.seat.bountyLabel', 'Argents set aside for the Bounty'));
      a.oninput = () => { bountyAside = Math.floor(Number(a.value) || 0); };
      out.append(a);
    }
    const go = button('notice-seat-edict-set', t('notice.seat.proclaim', 'Proclaim for next week'), () => act(() => book.edict(seat, chosen, chosen === 'bounty' ? bountyAside : 0)));
    go.disabled = busy || !chosen;
    out.append(go);
    if (h.next) {
      const back = button('notice-seat-edict-back', t('notice.seat.takeBack', 'Take it back'), () => act(() => book.edict(seat, null)));
      back.disabled = busy;
      out.append(back);
    }
    return out;
  }

  function windowNode(w) {
    const out = el('div', 'notice-seat-levers');
    const busy = ui.busy();
    const slot = seat.tier === 'crown' ? CROWN_SIEGE_SLOT[CROWN_SEAT_REGIONS[seat.region]] ?? null : null;
    if (slot) {
      out.append(el('p', 'notice-seat-mine', `Sieges here are fought on the crown's Saturday slot, ${siegeWindowText(slot)}, whatever the holder's window.`));
      return out;
    }
    out.append(el('p', 'notice-seat-mine', `Battles here are fought from ${siegeWindowText(w ?? SIEGE_WINDOW_DEFAULT)}${w ? '' : t('notice.seat.windowDefault', ' (the default)')}.`));
    const want = windowAsk ?? w ?? SIEGE_WINDOW_DEFAULT;
    const day = /** @type {HTMLSelectElement} */ (el('select', 'notice-input notice-seat-window-day'));
    day.setAttribute('aria-label', t('notice.seat.windowDayLabel', 'The window\'s day'));
    SIEGE_WINDOW_DAYS.forEach((d, i) => { const o = /** @type {HTMLOptionElement} */ (el('option', null, d)); o.value = String(i); day.append(o); });
    day.value = String(want.day);
    const hour = /** @type {HTMLSelectElement} */ (el('select', 'notice-input notice-seat-window-hour'));
    hour.setAttribute('aria-label', t('notice.seat.windowStartLabel', 'The window\'s start'));
    for (const h of SIEGE_WINDOW_HOURS) { const o = /** @type {HTMLOptionElement} */ (el('option', null, `${String(h).padStart(2, '0')}:00 UTC`)); o.value = String(h); hour.append(o); }
    hour.value = String(want.hour);
    day.onchange = () => { windowAsk = { day: Number(day.value), hour: want.hour }; ui.rerender(); };
    hour.onchange = () => { windowAsk = { day: want.day, hour: Number(hour.value) }; ui.rerender(); };
    const set = button('notice-seat-window-set', t('notice.seat.setWindow', 'Set the window'), () => act(() => book.window(seat, want.day, want.hour)));
    set.disabled = busy;
    out.append(day, hour, set);
    return out;
  }

  function royalNode(r) {
    const out = el('div', 'notice-seat-royal');
    const lines = royalTourneyLines(r);
    out.append(el('p', 'notice-seat-battle', lines[0]));
    for (const line of lines.slice(1)) out.append(el('p', 'notice-seat-mine', line));
    if (host.enterRoyal) {
      const busy = ui.busy();
      /** @type {Array<[string, string, boolean, string]>} */
      const doors = [['notice-seat-royal-enter', t('notice.seat.enterRoyal', 'Enter the Royal Tourney'), false, t('notice.seat.toRing', 'To the ring.')], ['notice-seat-royal-watch', t('notice.seat.watchRoyal', 'Watch the Royal Tourney'), true, t('notice.seat.watchSaid', 'You take your place to watch.')]];
      for (const [cls, words, watch, said] of doors) {
        const b = button(cls, words, () => ui.run(async () => (host.enterRoyal(seat, r, watch) ? { ok: true, text: said } : { ok: false, text: '' })));
        b.disabled = busy;
        out.append(b);
      }
    }
    return out;
  }

  function politicsNode(p, lever) {
    const out = el('div', 'notice-seat-politics');
    const busy = ui.busy();
    out.append(el('p', 'notice-section', t('notice.seat.fealtyHead', 'Fealty and Pacts')));
    const rows = politicsRows(p);
    if (!rows.length) out.append(el('p', 'notice-seat-mine', t('notice.seat.noPolitics', 'Your company has no liege, no vassal and no Pact.')));
    const acts = {
      'fealty-accept': (t) => book.acceptFealty(t), 'fealty-withdraw': (t) => book.breakFealty(t), 'fealty-break': (t) => book.breakFealty(t),
      'pact-accept': (t) => book.offerPact(t), 'pact-withdraw': (t) => book.breakPact(t), 'pact-break': (t) => book.breakPact(t),
      'fealty-decline': (t) => book.declineFealty(t), 'pact-decline': (t) => book.declinePact(t),
    };
    for (const r of rows) {
      const line = el('p', 'notice-seat-mine', r.text);
      for (const k of lever ? [r.act, r.alt] : []) {
        if (!k) continue;
        const b = button(`notice-seat-${k}`, POLITICS_ACTS[k], () => act(() => acts[k](r.tag)));
        b.disabled = busy;
        line.append(b);
      }
      out.append(line);
    }
    if (!lever) return out;
    const tag = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-politics-tag'));
    tag.setAttribute('aria-label', t('notice.seat.tagLabel', 'A company\'s tag'));
    tag.placeholder = t('notice.seat.tagPlaceholder', 'Company tag');
    tag.maxLength = 8;
    tag.value = politicsTag;
    tag.oninput = () => { politicsTag = tag.value.trim(); };
    out.append(tag);
    /** @type {Array<[string, string, (t: string) => Promise<any>]>} */
    const offers = [
      ['notice-seat-swear', t('notice.seat.swear', 'Swear fealty'), (t) => book.offerFealty(t, 'vassal')],
      ['notice-seat-take', t('notice.seat.takeVassal', 'Take as vassal'), (t) => book.offerFealty(t, 'liege')],
      ['notice-seat-pact', t('notice.seat.offerPact', 'Offer a Pact'), (t) => book.offerPact(t)],
    ];
    for (const [cls, words, ask] of offers) {
      const b = button(cls, words, () => (politicsTag ? act(() => ask(politicsTag)) : null));
      b.disabled = busy;
      out.append(b);
    }
    return out;
  }

  function fightNode(f) {
    const out = el('div', 'notice-seat-fight');
    const busy = ui.busy();
    out.append(el('p', 'notice-seat-battle', fightAnnouncement(f, seat.name)));
    const label = f.kind === 'tourney' ? [t('notice.seat.firstContenderCap', 'The first contender'), t('notice.seat.secondContenderCap', 'The second contender')] : ['Attackers', 'Defenders'];
    if (f.kind !== 'revolt') out.append(el('p', 'notice-seat-mine', sideLine(label[0], f.sides.attack.n, f.max, f.sides.attack.swords)));
    out.append(el('p', 'notice-seat-mine', sideLine(label[1], f.sides.defend.n, f.max, f.sides.defend.swords)));
    const mine = f.mine ?? null;
    if (!f.open) out.append(el('p', 'notice-seat-mine', t('notice.seat.rostersClosed', 'The rosters are closed.')));
    if (mine?.signed) {
      const sideWords = f.kind === 'tourney' ? [t('notice.seat.firstContender', 'first contender'), t('notice.seat.secondContender', 'second contender')] : ['attackers', 'defenders'];
      out.append(el('p', 'notice-seat-mine', `You are signed for the ${mine.side === 'attack' ? sideWords[0] : sideWords[1]}${mine.sellsword ? t('notice.seat.asSellsword', ' as a Sellsword') : ''}.`));
      if (f.open) { const b = button('notice-seat-unsign', t('notice.seat.giveBack', 'Give back your place'), () => act(() => book.unsign(seat))); b.disabled = busy; out.append(b); }
    } else if (f.open && (mine?.side || mine?.hire)) {
      const words = mine.hire ? `Sign as a Sellsword${mine.hire.fee ? ` (${mine.hire.fee} Imperial Argents)` : ''}` : t('notice.seat.signSide', 'Sign for your side');
      const b = button('notice-seat-sign', words, () => act(() => book.sign(seat)));
      b.disabled = busy;
      out.append(b);
    }
    const nowS = ui.nowS();
    if (host.enterBattle && f.startsAt && nowS >= passOpens({ starts_at: f.startsAt }) && nowS < passWindowEnds({ starts_at: f.startsAt, kind: f.kind, tier: f.tier })) {
      const b = button('notice-seat-enter', mine?.signed ? t('notice.seat.enterBattle', 'Enter the battle') : t('notice.seat.watchBattle', 'Watch the battle'), () => ui.run(async () => {
        const ok = host.enterBattle(seat, f);
        return ok ? { ok: true, text: mine?.signed ? t('notice.seat.toField', 'To the field.') : t('notice.seat.watchSaid', 'You take your place to watch.') } : { ok: false, text: '' };
      }));
      b.disabled = busy;
      out.append(b);
    }
    if (mine?.hires && f.open) {
      for (const h of mine.hires) {
        const p = el('p', 'notice-seat-mine', `${h.handle} - ${h.state === 'signed' ? 'signed' : 'offered'}${h.fee ? `, ${h.fee} Imperial Argents` : ''}.`);
        if (h.state === 'offered') { const w = button('notice-seat-withdraw', 'Withdraw', () => act(() => book.withdrawHire(seat, h.handle))); w.disabled = busy; p.append(w); }
        out.append(p);
      }
      if (mine.hires.length < f.swordsMax) {
        const n = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-hire-name'));
        n.value = hireHandle; n.setAttribute('aria-label', t('notice.seat.hireNameLabel', 'The Sellsword\'s username')); n.setAttribute('data-focus', 'seat-hire-name');
        n.oninput = () => { hireHandle = n.value.trim(); };
        const fee = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-seat-hire-fee'));
        fee.type = 'number'; fee.min = '0'; fee.max = String(SELLSWORD_FEE_MAX); fee.value = String(hireFee);
        fee.setAttribute('aria-label', t('notice.seat.hireFeeLabel', 'The Sellsword\'s fee in Imperial Argents')); fee.setAttribute('data-focus', 'seat-hire-fee');
        fee.oninput = () => { hireFee = Math.max(0, Math.floor(Number(fee.value) || 0)); };
        const hire = button('notice-seat-hire', t('notice.seat.hire', 'Hire a Sellsword'), () => (hireHandle
          ? act(() => book.hire(seat, hireHandle, Math.min(SELLSWORD_FEE_MAX, hireFee)))
          : ui.run(async () => ({ ok: false, text: accountRefusalText('bad-handle') }))));
        hire.disabled = busy;
        out.append(n, fee, hire);
      }
    }
    return out;
  }

  return {
    open: () => load(false),
    reload: () => load(true),
    body() {
      const body = el('div', 'notice-cork notice-seat');
      const panel = (name, cls = '') => { const p = el('section', `notice-panel${cls ? ` ${cls}` : ''}`); if (name) p.append(el('h3', null, name)); body.append(p); return p; };
      const holder = data?.holder ?? null;
      const charter = el('section', 'notice-panel seat-head');
      const img = holder ? banner(holder.guild.heraldry, 30) : null;
      if (img) charter.append(img);
      const who = el('div', 'seat-who');
      who.append(el('p', 'seat-charter', seatInfoLine(seat, holder?.guild ?? null)));
      charter.append(who);
      body.append(charter);
      const explain = () => {
        const about = panel(SEAT_PANELS.about, 'seat-aboutpanel');
        about.append(el('p', 'seat-about', seatAbout(seat)));
        if (data) {
          const next = el('p', 'seat-next', seatNextStep(seat, data, { nameOf, nowS: ui.nowS() }));
          if (seatMayPledgeHere(seat, data)) {
            const b = button('seat-next-pledge', SEAT_PLEDGE_WORDS.pledge(seat), () => act(() => book.pledge(seat)));
            b.disabled = ui.busy();
            next.append(b);
          }
          about.append(next);
        }
        const guide = boardFold(el, 'notice-panel seat-guide board-guide', SEAT_PANELS.guide, guideOpen ?? seatGuideOpen(seat, data), (o) => { guideOpen = o; });
        const steps = el('ol');
        for (const [name, words] of seatGuide(seat)) { const li = el('li'); li.append(el('b', null, `${name}. `), words); steps.append(li); }
        guide.append(steps);
        body.append(guide);
        const glossary = boardFold(el, 'notice-panel seat-words board-words', SEAT_PANELS.words, wordsOpen, (o) => { wordsOpen = o; });
        const dl = el('dl');
        for (const [word, meaning] of seatWords(seat)) dl.append(el('dt', null, word), el('dd', null, meaning));
        glossary.append(dl);
        body.append(glossary);
      };
      if (!data) {
        const shut = SHUT.has(error ?? '');
        const p = el('p', 'notice-empty', loading || !error ? SEAT_TAB_WORDS.reading : shut ? (error === 'seat-unconfirmed' ? accountRefusalText(error) : SEAT_TAB_WORDS.shut) : SEAT_TAB_WORDS.slow);
        if (error && !shut && !loading) p.append(button('notice-retry', t('notice.seat.retry', 'Try again'), () => load(true)));
        body.append(p);
        explain();
        return body;
      }
      who.append(el('p', 'notice-seat-mine', seatHolderLine(holder)));
      const rule = seatRuleLine(seat, holder);
      if (rule) who.append(el('p', 'notice-seat-mine', rule));
      if (data.holding) for (const line of seatHoldingLines(seat, data.holding)) who.append(el('p', 'notice-seat-mine', line));
      explain();
      const week = panel(SEAT_PANELS.week, 'seat-weekpanel');
      const strip = el('ol', 'seat-phases');
      for (const [id, name] of SEAT_PHASES) {
        const li = el('li', data.phase === id ? 'on' : null, name);
        if (data.phase === id) li.setAttribute('aria-current', 'step');
        strip.append(li);
      }
      week.append(strip);
      const season = seasonLine(data.week, data.season ?? null);
      if (season) week.append(el('p', 'notice-seat-week notice-seat-season', season));
      const tide = data.tides ? tideLine(seat.region, data.tides.now, data.tides.next) : null;
      if (tide) week.append(el('p', 'notice-seat-week notice-seat-tide', tide));
      week.append(el('p', 'notice-seat-week', seatWeekLine(data, ui.nowS())));
      const battle = data.fight?.kind ? null : seatBattleLine(data.battle ?? null);
      if (data.fight?.kind || battle || data.royal) {
        const b = panel(SEAT_PANELS.battle, 'seat-battlepanel');
        if (data.fight?.kind) b.append(fightNode(data.fight));
        else if (battle) b.append(el('p', 'notice-seat-battle', battle));
        if (data.royal) b.append(royalNode(data.royal));
      }
      const standings = panel(SEAT_PANELS.standings, 'seat-standingspanel');
      standings.append(standingsNode(), el('p', 'notice-seat-mine', seatClaimLine(seat, data.defence ?? null)));
      const mine = panel(SEAT_PANELS.mine, 'seat-minepanel');
      for (const line of seatMineLines(seat, data.mine ?? null, nameOf)) mine.append(el('p', 'notice-seat-mine', line));
      if (data.mine) mine.append(leversNode(data.mine));
      if (data.mine?.politics) mine.append(politicsNode(data.mine.politics, SEAT_LEVER_RANKS.includes(data.mine.rank)));
      const ruling = !!holder && data.mine?.guild === holder.guild.id && SEAT_LEVER_RANKS.includes(data.mine?.rank);
      const levers = !!data.holding && SEAT_LEVER_RANKS.includes(data.mine?.rank);
      if (ruling || levers) {
        const orders = panel(SEAT_PANELS.holding, 'seat-holdingpanel');
        if (levers) orders.append(holdingNode(data.holding));
        if (ruling) orders.append(windowNode(data.fight?.window ?? null));
        if (ruling && data.mine.rank === GUILD_RANK_MASTER) {
          const armed = () => ui.nowS() * 1000 - armedAt < SEAT_RELINQUISH_ARM_MS;
          const b = button('notice-seat-relinquish', armed() ? SEAT_RELINQUISH_WORDS.sure : SEAT_RELINQUISH_WORDS.arm, () => {
            if (!armed()) { armedAt = ui.nowS() * 1000; ui.rerender(); disarmLater(); return null; }
            armedAt = -Infinity;
            return act(() => book.relinquish(seat));
          });
          b.disabled = ui.busy();
          orders.append(b);
        }
      }
      if (holder && forts) {
        drawSeatWorks(panel(null, 'seat-workspanel'), {
          forts, seat, port: host.port === true, busy: ui.busy(),
          lever: ruling,
          nameOf: host.countName ?? ((k) => k),
          onBegin: (work) => act(() => book.fortFund(seat, work, host.port === true)),
        });
      }
      const lines = (data.chronicle ?? []).map((r) => chronicleLine(r, seat, book.zero ?? null)).filter(Boolean);
      if (lines.length || host.readRecords) {
        const chron = panel(SEAT_PANELS.chronicle, 'seat-chroniclepanel');
        if (lines.length) {
          const ol = el('ol', 'notice-chronicle');
          const arms = heraldryIndex(data, book.data);
          const about = (data.chronicle ?? []).filter((r) => chronicleLine(r, seat)).map(chronicleGuildOf);
          lines.forEach((l, i) => {
            const li = el('li');
            const g = about[i];
            const shield = g ? heraldrySwatch(document, armsNamed(arms, g.now?.tag ?? g.tag, g.now?.name ?? g.name)) : null;
            if (shield) li.append(shield);
            li.append(el('span', null, l));
            ol.append(li);
          });
          chron.append(ol);
        }
        if (host.readRecords) {
          const b = button('notice-seat-records', t('notice.seat.readRecords', 'Read the Hall of Records'), () => ui.run(async () => ((await host.readRecords(seat)) ? { ok: true, text: '' } : { ok: false, text: HALL_OF_RECORDS_SHUT })));
          b.disabled = ui.busy();
          chron.append(b);
        }
      }
      return body;
    },
  };
}
