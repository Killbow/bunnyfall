// @ts-check
import { wordsOf } from './workSift.js';
import { accountRefusalText } from '../net/accountClient.js';
import { CRAFTED_FAMILIES, marketCatalogue, saleTax, MARKET_PRICE_MAX, WEAR_WHOLE } from '../net/marketLaw.js';
import { RECIPES, QUALITY_NAMES, MASTERWORK } from '../net/recipeLaw.js';
import { marksText } from '../net/marksLaw.js';
import { goldText } from '../net/marketLaw.js';
// RP16: a commission paid in gold (server-account/src/goldCommissions.js) is shown and acted on beside the Argents ones.
const isGold = (/** @type {any} */ c) => c?.currency === 'gold';
const payText = (/** @type {any} */ c, /** @type {number} */ n = c.pay) => (isGold(c) ? goldText(n) : marksText(n));
import {
  WRIT_UNITS_MAX, writPayMax, commissionable, commissionTakesQuality, COMMISSIONS_MAX, GUILD_WRITS_MAX, writDeliverMay,
  GUILD_CONTRACTS_MAX, CONTRACT_PAY_MAX, CONTRACT_DEEDS_MAX, contractPaidMay,
} from '../net/writLaw.js';
import { GUILD_RANK_MASTER } from '../net/guildLaw.js';
import { HANDLE_RE } from '../net/handleShape.js';
import { WRIT_MOVED } from '../net/writBook.js';
import { FORT_MATERIALS, RAM_KIT_KEY } from '../net/fortLaw.js';
import { bannerSvg } from './heraldryArt.js';
import { t } from './textManager.js';

export const WORK_ARM_MS = 4000;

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
const why = (b, reason) => {
  b.disabled = !!reason;
  if (reason) b.setAttribute('title', reason);
  return b;
};
const input = (type, value, label, focus, cls = 'notice-input work-num') => {
  const i = /** @type {HTMLInputElement} */ (el('input', cls));
  i.type = type; i.value = String(value);
  i.setAttribute('aria-label', label);
  i.setAttribute('data-focus', focus);
  return i;
};
const select = (options, value, onChange, label) => {
  const s = /** @type {HTMLSelectElement} */ (el('select', 'notice-select work-select'));
  s.setAttribute('aria-label', label);
  s.setAttribute('data-focus', `select|${label}`);
  for (const [v, text] of options) { const o = /** @type {HTMLOptionElement} */ (el('option', null, text)); o.value = v; if (v === value) o.selected = true; s.append(o); }
  s.onchange = () => onChange(s.value);
  return s;
};
const labelled = (text, field, cls = '') => {
  const l = el('label', `work-label${cls ? ` ${cls}` : ''}`);
  l.append(el('span', 'work-label-text', text), field);
  return l;
};
export function seatWritPlace(x, { cap = false } = {}) {
  const name = x?.name || '';
  if (x?.camp) {
    if (!name) return cap ? t('prof.work.seat.campNoneCap', 'The Siege Camp at the seat') : t('prof.work.seat.campNone', 'the Siege Camp at the seat');
    return cap ? t('prof.work.seat.campCap', 'The Siege Camp at {name}', { name }) : t('prof.work.seat.camp', 'the Siege Camp at {name}', { name });
  }
  if (!name) return cap ? t('prof.work.seat.stockpileNoneCap', "The seat's stockpile") : t('prof.work.seat.stockpileNone', "the seat's stockpile");
  return t('prof.work.seat.stockpile', "{name}{endsInS, select, yes {''} other {''s}} stockpile", { name: cap ? name.replace(/^t/, 'T') : name, endsInS: endsInS(name) });
}
export const seatWritFor = (x) => t('prof.work.seat.for', 'for {place}', { place: seatWritPlace(x) });
const writBanner = (heraldry) => {
  if (!heraldry) return null;
  const img = /** @type {HTMLImageElement} */ (el('img', 'notice-banner writ-banner'));
  img.alt = '';
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(bannerSvg(heraldry, { width: 26 }))}`;
  return img;
};
const intOf = (s, lo, hi) => { const n = Math.floor(Number(s)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
export function writLeftText(atS, nowS) {
  const s = (Number(atS) || 0) - nowS;
  if (s <= 0) return t('prof.work.left.ended', 'ended');
  if (s >= 86400) return t('prof.work.left.days', '{n, plural, one {{n, number} day left} other {{n, number} days left}}', { n: Math.floor(s / 86400) });
  if (s >= 3600) return t('prof.work.left.hours', '{n, plural, one {{n, number} hour left} other {{n, number} hours left}}', { n: Math.floor(s / 3600) });
  return t('prof.work.left.underHour', 'under an hour left');
}
const recipeName = (id) => RECIPES.find((r) => r.id === id)?.name ?? id;
export function commissionPieceText(c) {
  const name = recipeName(c.recipe);
  const article = /^[AEIOU]/i.test(name) ? 'an' : 'a';
  return c.quality != null ? t('prof.work.comm.pieceQuality', '{article, select, an {an} other {a}} {name}, {quality} or better', { article, name, quality: QUALITY_NAMES[c.quality] })
    : t('prof.work.comm.piece', '{article, select, an {an} other {a}} {name}', { article, name });
}
const endsInS = (name) => (/s$/i.test(name) ? 'yes' : 'no');
const commissionSaid = (state) => (state === 'filled' ? t('prof.work.said.filled', 'filled') : state === 'withdrawn' ? t('prof.work.said.withdrawn', 'withdrawn')
  : state === 'declined' ? t('prof.work.said.declined', 'declined') : state === 'expired' ? t('prof.work.said.expired', 'run out') : state);
export const paidText = (pay, tax) => (tax > 0 ? t('prof.work.paidTax', '{pay} credited to your account ({tax} tax deducted)', { pay: marksText(pay), tax: marksText(tax) })
  : t('prof.work.paid', '{pay} credited to your account', { pay: marksText(pay) }));
export const writWalledText = (n, material) => t('prof.work.writ.walled',
  '{n, number} {material} you have cannot be used for a writ. Only materials you gathered or bought with Imperial Argents are eligible.',
  { n: Number(n), material });

/**
 * @param {{ writs: any, held: (material: string) => number, walled?: (material: string) => number, carrying?: () => boolean, region: number, regionName: string, regionNameOf: (r: number) => string, countName: (key: string, n: number) => string, pieces: (c: any) => Array<{ item: any, where: string, name: string, quality?: number|null, take: () => boolean, putBack: (item: any, where: string) => void }>, reload: () => void, }} w
 * @param {{ busy: () => boolean, run: (start: () => Promise<any>) => Promise<void>, rerender: () => void, nowS: () => number, nowMs?: () => number }} ui
 */
export function createWorkTab(w, ui) {
  const catalogue = marketCatalogue();
  const nowMs = ui.nowMs ?? (() => Date.now());
  const fresh = () => ({
    form: /** @type {string|null} */ (null),
    writ: { material: catalogue.find((m) => m.key === 'log:oak')?.key ?? catalogue[0]?.key ?? '', units: 100, pay: 1 },
    contract: { pay: 20, deeds: 10 },
    comm: { crafter: '', family: 'weapons', recipe: '', quality: 2, pay: 100, gold: false },
    supply: /** @type {Record<string, number>} */ ({}),
    pick: /** @type {Record<string, string>} */ ({}),
    arm: /** @type {{ id: string, at: number }|null} */ (null),
    focus: /** @type {string|null} */ (null),
  });
  const keep = w.writs?.state ?? null;
  const st = keep ? (keep.workDrafts ??= fresh()) : fresh();
  const recipesOf = (family) => RECIPES.filter((r) => r.family === family && commissionable(r.id));
  const firstRecipe = (family) => recipesOf(family)[0]?.id ?? '';
  if (!st.comm.recipe) st.comm.recipe = firstRecipe(st.comm.family);

  const act = (start, okText) => ui.run(async () => {
    const r = await start();
    if (r?.ok) { w.reload(); return { ok: true, text: typeof okText === 'function' ? okText(r.data) : okText }; }
    if (WRIT_MOVED.includes(r?.error)) w.reload();
    return { ok: false, text: r?.text ?? accountRefusalText(r?.error) };
  });
  const busyWhy = () => (ui.busy() ? t('prof.work.busy', 'A moment') : '');
  const guildName = (g) => (g?.tag ? `${g.name} [${g.tag}]` : g?.name ?? t('prof.work.aGuild', 'A company'));
  const treasuryShort = (g) => t('prof.work.treasuryShort', 'The company\'s treasury holds only {held}.', { held: marksText(g.marks ?? 0) });
  const noBudget = () => t('prof.work.noBudget', 'The Captain has not set a writ budget for Officers this week.');
  const pastBudget = (g) => t('prof.work.pastBudget', 'That exceeds your writ budget for this week ({left} left).', { left: marksText(g.left ?? 0) });
  const budgetLine = (g) => t('prof.work.budget', 'Your writ budget this week: {left} of {budget} left.', { left: marksText(g.left ?? 0), budget: marksText(g.budget ?? 0) });
  const mayDeliver = (data, x) => data?.guild?.id !== x.guild?.id || writDeliverMay(data.guild.rank);
  const declineButton = (c) => {
    const armed = () => st.arm?.id === c.id && nowMs() - st.arm.at < WORK_ARM_MS;
    const d = button(`work-decline${armed() ? ' armed' : ''}`, armed() ? t('prof.work.declineArmed', 'Decline? Press again') : t('prof.work.decline', 'Decline'), () => {
      if (!armed()) { st.arm = { id: c.id, at: nowMs() }; ui.rerender(); return; }
      st.arm = null;
      return act(() => (isGold(c) ? w.writs.goldDecline(c.id) : w.writs.decline(c.id)), t('prof.work.declined', 'Commission declined. The payment has been returned to the poster.'));
    });
    return why(d, busyWhy());
  };

  function guildWritCard(x, data) {
    const li = el('li', `notice-card notice-writ seal-guild${x.state !== 'open' ? ' done' : ''}`);
    li.append(el('span', 'notice-pin'), el('span', 'writ-kind', x.seat != null ? t('prof.work.writ.seatKind', 'Seat writ') : t('prof.work.writ.kind', 'Company writ')));
    const flag = writBanner(x.guild?.heraldry);
    if (flag) li.append(flag);
    const need = { guild: guildName(x.guild), n: Number(x.left), material: w.countName(x.material, x.left) };
    li.append(el('p', 'writ-need', x.seat != null ? t('prof.work.writ.needFor', '{guild} needs {n, number} more {material} for {place}', { ...need, place: seatWritPlace({ name: x.seatName, camp: x.camp }) })
      : t('prof.work.writ.need', '{guild} needs {n, number} more {material}', need)));
    li.append(el('p', 'writ-pay', t('prof.work.writ.pay', 'Pays {pay} each · {done, number} / {units, number} delivered', { pay: marksText(x.pay), done: Number(x.units - x.left), units: Number(x.units) })));
    li.append(el('p', 'writ-left', writLeftText(x.expiresAt, ui.nowS())));
    const held = w.held(x.material);
    const room = Number.isSafeInteger(x.room) ? x.room : Infinity;
    const most = guildWritMost(x, held);
    const walled = x.state === 'open' && mayDeliver(data, x) && held < Math.min(x.left, room) ? Number(w.walled?.(x.material)) || 0 : 0;
    const walledSaid = walled > 0 ? writWalledText(walled, w.countName(x.material, walled)) : null;
    const bar = el('div', 'writ-take');
    if (x.state === 'open' && !mayDeliver(data, x)) bar.append(el('span', 'work-none', t('prof.work.writ.ownGuild', 'Officers and the Captain cannot deliver to writs for their own company.')));
    else if (x.state === 'open' && most > 0) {
      const units = () => intOf(st.supply[x.id] ?? most, 1, most);
      const n = input('number', units(), t('prof.work.writ.unitsLabel', 'Units to deliver to {guild}', { guild: guildName(x.guild) }), `supply|${x.id}`);
      n.min = '1'; n.max = String(most);
      const deliverWord = () => t('prof.work.writ.deliver', 'Deliver {n, number}', { n: units() });
      const go = button('primary notice-take work-deliver', deliverWord(), () => {
        const u = units();
        return act(() => w.writs.supply({ region: w.region, writ: x.id, units: u, material: x.material }),
          (d) => t('prof.work.writ.delivered', 'Delivered {n, number} {material}: {paid}.', { n: u, material: w.countName(x.material, u), paid: paidText(d?.fill?.pay ?? 0, d?.fill?.tax ?? 0) }));
      });
      why(go, busyWhy());
      n.oninput = () => { st.supply[x.id] = intOf(n.value, 1, most); go.textContent = deliverWord(); };
      bar.append(labelled(t('prof.work.label.units', 'Units'), n), go);
    } else if (x.state === 'open') {
      // Never say none beside walled units: the walled line under the bar says what they are.
      const none = held > 0 ? t('prof.work.writ.guildFull', 'The company\'s Stores cannot hold any more of this material.') : walledSaid ? null
        : w.carrying?.() ? t('prof.work.writ.noneCarried', 'You have none in your Stores, Materials Bag, or pack.') : t('prof.work.writ.noneHeld', 'You have none in your Stores.');
      if (none) bar.append(el('span', 'work-none', none));
    }
    bar.append(el('span', null, w.carrying?.() ? t('prof.work.writ.heldCarried', '{n, number} held', { n: Number(held) }) : t('prof.work.writ.held', '{n, number} in your Stores', { n: Number(held) })));
    if (x.may) bar.append(withdrawWrit(x));
    li.append(bar);
    // The walled line sits on the card itself, since a phone has no hover for a button's title.
    if (walledSaid) li.append(el('p', 'writ-walled', walledSaid));
    li.append(el('span', 'notice-seal', ''));
    return li;
  }
  const guildWritMost = (x, held = w.held(x.material)) => Math.min(x.left, held, Number.isSafeInteger(x.room) ? x.room : Infinity);
  const withdrawWrit = (x) => why(button('work-withdraw', t('prof.work.withdraw', 'Withdraw'), () => act(() => w.writs.withdraw(x.id), t('prof.work.withdrawnGuild', 'Withdrawn. The remaining Imperial Argents have been returned to the company treasury.'))),
    busyWhy());

  function contractCard(x, data) {
    const li = el('li', `notice-card notice-writ seal-guild${x.state !== 'open' ? ' done' : ''}`);
    li.append(el('span', 'notice-pin'), el('span', 'writ-kind', t('prof.work.contract.kind', 'Company contract')));
    const flag = writBanner(x.guild?.heraldry);
    if (flag) li.append(flag);
    li.append(el('p', 'writ-need', t('prof.work.contract.need', '{guild} pays defenders who protect towns in {region} from raiders', { guild: guildName(x.guild), region: w.regionNameOf(x.region) })));
    li.append(el('p', 'writ-pay', t('prof.work.contract.pay', '{pay} each · {n, plural, one {{n, number} defender} other {{n, number} defenders}} left of {deeds, number}', { pay: marksText(x.pay), n: Number(x.left), deeds: Number(x.deeds) })));
    li.append(el('p', 'writ-left', writLeftText(x.expiresAt, ui.nowS())));
    const bar = el('div', 'writ-take');
    const own = data?.guild?.id === x.guild?.id && !contractPaidMay(data.guild.rank);
    bar.append(el('span', 'work-none', own ? t('prof.work.contract.ownGuild', 'Officers and the Captain do not earn pay from contracts posted by their own company.')
      : t('prof.work.contract.how', 'Strike a raider during a town raid in this region and stay until the town is cleared. You are paid once the raid concludes, minus {tax} tax.', { tax: marksText(saleTax(x.pay)) })));
    if (x.may) bar.append(withdrawContract(x));
    li.append(bar, el('span', 'notice-seal', ''));
    return li;
  }
  const withdrawContract = (x) => why(button('work-withdraw', t('prof.work.withdraw', 'Withdraw'), () => act(() => w.writs.withdrawContract(x.id), t('prof.work.withdrawnGuild', 'Withdrawn. The remaining Imperial Argents have been returned to the company treasury.'))),
    busyWhy());

  function commissionCard(c) {
    const li = el('li', `notice-card notice-writ seal-commission${c.state !== 'open' ? ' done' : ''}`);
    li.append(el('span', 'notice-pin'), el('span', 'writ-kind', t('prof.work.comm.kind', 'Commission')));
    li.append(el('p', 'writ-need', c.crafter != null ? t('prof.work.comm.for', 'For {crafter} only: {piece}', { crafter: c.crafter, piece: commissionPieceText(c) })
      : t('prof.work.comm.forAny', 'For a crafter only: {piece}', { piece: commissionPieceText(c) })));
    li.append(el('p', 'writ-pay', c.poster ? t('prof.work.comm.payFrom', 'Pays {pay}, from {poster}', { pay: payText(c), poster: c.poster }) : t('prof.work.comm.pay', 'Pays {pay}', { pay: payText(c) })));
    li.append(el('p', 'writ-left', writLeftText(c.expiresAt, ui.nowS())));
    const bar = el('div', 'writ-take');
    if (c.state === 'open' && c.forMe) bar.append(...fillNodes(c), declineButton(c));
    if (c.state === 'open' && c.mine) {
      bar.append(why(button('work-withdraw', t('prof.work.withdraw', 'Withdraw'), () => act(() => (isGold(c) ? w.writs.goldCancel(c.id) : w.writs.cancel(c.id)), isGold(c) ? t('prof.work.comm.withdrawnGold', 'Commission withdrawn. {pay} is on its way back to your mailbox.', { pay: payText(c) }) : t('prof.work.comm.withdrawn', 'Commission withdrawn. {pay} has been returned to your account.', { pay: marksText(c.pay) }))), busyWhy()));
    }
    li.append(bar, el('span', 'notice-seal', ''));
    return li;
  }
  function fillNodes(c) {
    const pieces = w.pieces(c);
    if (!pieces.length) {
      return [el('span', 'work-none', /** @type {any} */ (pieces).blocked > 0 ? t('prof.work.fill.blocked', 'Your matching piece is equipped, locked, or bound. Free it first.')
        : t('prof.work.fill.none', 'You have no unworn piece you crafted for this commission.'))];
    }
    const picked = () => pieces.find((p) => p.item.provenance === st.pick[c.id]) ?? pieces[0];
    const label = (p) => (p.quality != null ? t('prof.work.fill.pieceQuality', '{name} ({quality})', { name: p.name, quality: QUALITY_NAMES[p.quality] }) : p.name);
    const s = select(pieces.map((p) => [p.item.provenance, label(p)]), picked().item.provenance, (v) => { st.pick[c.id] = v; },
      c.poster ? t('prof.work.fill.pieceLabel', 'Piece to fill {name}{endsInS, select, yes {\'\'} other {\'\'s}} commission', { name: c.poster, endsInS: endsInS(c.poster) })
        : t('prof.work.fill.pieceLabelNone', 'Piece to fill this commission'));
    const go = button('primary work-fill', t('prof.work.fill', 'Fill'), () => {
      const p = picked();
      const paid = isGold(c) ? t('prof.work.fill.paidGold', 'You are paid {pay} by letter, after {tax} tax', { pay: goldText(c.pay - saleTax(c.pay)), tax: goldText(saleTax(c.pay)) }) : paidText(c.pay - saleTax(c.pay), saleTax(c.pay));
      return act(() => (isGold(c) ? w.writs.goldFulfil({ region: w.region, commission: c.id, provenance: p.item.provenance }, p) : w.writs.fulfil({ region: w.region, commission: c.id, provenance: p.item.provenance, wear: WEAR_WHOLE }, p)),
        c.poster != null ? t('prof.work.fill.filled', 'Filled: {piece} is on its way to {poster}. {paid}.', { piece: p.name, poster: c.poster, paid })
          : t('prof.work.fill.filledNone', 'Filled: {piece} is on its way to the poster. {paid}.', { piece: p.name, paid }));
    });
    return [labelled(t('prof.work.label.piece', 'Piece'), s, 'work-label-wide'), why(go, busyWhy())];
  }

  function yoursNode(data) {
    const cs = data?.yours?.commissions ?? [], gw = data?.yours?.guildWrits ?? [], gc = data?.yoursContracts ?? [];
    if (!cs.length && !gw.length && !gc.length) return null;
    const box = el('div', 'work-yours');
    box.append(el('h3', 'work-head', t('prof.work.yours', 'Yours')));
    const list = el('ul', 'work-rows');
    for (const c of cs) {
      const li = el('li', 'work-row');
      const what = { piece: commissionPieceText(c), pay: payText(c) };
      const who = !c.mine ? t('prof.work.yours.commFor', '{poster} commissioned you: {piece}, {pay}', { ...what, poster: c.poster })
        : c.crafter != null ? t('prof.work.yours.commBy', 'You commissioned {crafter}: {piece}, {pay}', { ...what, crafter: c.crafter })
          : t('prof.work.yours.commGone', 'You commissioned a crafter whose account no longer exists: {piece}, {pay}', what);
      const here = c.region === w.region;
      const where = here ? t('prof.work.here', 'here') : w.regionNameOf(c.region);
      const said = c.state === 'open' ? writLeftText(c.expiresAt, ui.nowS())
        : c.mine && c.state === 'filled' ? t('prof.work.yours.collect', 'filled. Collect it in the Market tab')
          : !c.mine ? commissionSaid(c.state)
            : isGold(c) ? (c.returned ? t('prof.work.yours.goldBack', '{state}, gold returned by letter', { state: commissionSaid(c.state) }) : t('prof.work.yours.goldToCome', '{state}, gold refund pending', { state: commissionSaid(c.state) }))
              : c.returned ? t('prof.work.yours.silverBack', '{state}, Imperial Argents returned', { state: commissionSaid(c.state) }) : t('prof.work.yours.silverToCome', '{state}, Imperial Argents refund pending', { state: commissionSaid(c.state) });
      li.append(el('span', 'work-what', who), el('span', 'work-where', t('prof.work.yours.where', '{where} · {said}', { where, said })));
      if (c.state === 'open' && c.mine) {
        li.append(why(button('work-withdraw', t('prof.work.withdraw', 'Withdraw'), () => act(() => (isGold(c) ? w.writs.goldCancel(c.id) : w.writs.cancel(c.id)), isGold(c) ? t('prof.work.comm.withdrawnGold', 'Commission withdrawn. {pay} is on its way back to your mailbox.', { pay: payText(c) }) : t('prof.work.comm.withdrawn', 'Commission withdrawn. {pay} has been returned to your account.', { pay: marksText(c.pay) }))), busyWhy()));
      }
      if (c.state === 'open' && c.forMe) {
        li.append(el('span', 'work-where', here ? t('prof.work.yours.fillAbove', 'Fill it on the card above.') : t('prof.work.yours.fillThere', 'Fill it at the boards in {where}.', { where })), declineButton(c));
      }
      list.append(li);
    }
    for (const x of gw) {
      const li = el('li', 'work-row');
      li.append(el('span', 'work-what', t('prof.work.yours.writ', '{guild}: {n, number} more {material}, {pay} each', { guild: guildName(x.guild), n: Number(x.left), material: w.countName(x.material, x.left), pay: marksText(x.pay) })),
        el('span', 'work-where', t('prof.work.yours.where', '{where} · {said}', { where: x.region === w.region ? t('prof.work.here', 'here') : w.regionNameOf(x.region), said: writLeftText(x.expiresAt, ui.nowS()) })));
      if (x.may) li.append(withdrawWrit(x));
      list.append(li);
    }
    for (const x of gc) {
      const li = el('li', 'work-row');
      li.append(el('span', 'work-what', t('prof.work.yours.contract', '{guild}: {pay} each for {n, plural, one {{n, number} more defender} other {{n, number} more defenders}}', { guild: guildName(x.guild), pay: marksText(x.pay), n: Number(x.left) })),
        el('span', 'work-where', t('prof.work.yours.where', '{where} · {said}', { where: x.region === w.region ? t('prof.work.here', 'here') : w.regionNameOf(x.region), said: writLeftText(x.expiresAt, ui.nowS()) })));
      if (x.may) li.append(withdrawContract(x));
      list.append(li);
    }
    box.append(list);
    return box;
  }

  function contractForm(g, data) {
    const box = el('div', 'work-form');
    box.append(el('h3', 'work-head', t('prof.work.contract.title', 'Post a company contract: {guild}', { guild: guildName(g) })));
    const f = st.contract;
    const pay = input('number', f.pay, t('prof.work.contract.payLabel', 'Argents per defender'), 'contract|pay');
    pay.min = '1'; pay.max = String(CONTRACT_PAY_MAX);
    const deeds = input('number', f.deeds, t('prof.work.contract.deedsLabel', 'Defenders paid'), 'contract|deeds');
    deeds.min = '1'; deeds.max = String(CONTRACT_DEEDS_MAX);
    const said = el('p', 'work-hint');
    said.setAttribute('aria-live', 'polite');
    const go = button('primary work-post', t('prof.work.post', 'Post'), () => act(() => w.writs.contract({ region: w.region, kind: 'raid', pay: f.pay, deeds: f.deeds }),
      () => { st.form = null; return t('prof.work.posted', 'Posted in {region} for 7 days.', { region: w.regionName }); }));
    const standing = (data?.yoursContracts ?? []).length;
    const refresh = () => {
      const escrow = f.pay * f.deeds;
      const officer = g.rank !== GUILD_RANK_MASTER;
      const reason = busyWhy()
        || (standing >= GUILD_CONTRACTS_MAX ? t('prof.work.contract.full', 'The company has {n} contracts posted already.', { n: GUILD_CONTRACTS_MAX })
          : escrow > (g.marks ?? 0) ? treasuryShort(g)
            : officer && !(g.budget > 0) ? noBudget()
              : officer && escrow > (g.left ?? 0) ? pastBudget(g) : '');
      said.textContent = t('prof.work.contract.said', 'Pays each raid defender in {region}, minus 5% tax. Reserves {escrow} from the company treasury ({held} available) for up to 7 days. Your own Officers and Captain are not paid.',
        { region: w.regionName, escrow: marksText(escrow), held: marksText(g.marks ?? 0) })
        + (officer ? ` ${budgetLine(g)}` : '')
        + (reason && !busyWhy() ? ` ${reason}` : '');
      why(go, reason);
    };
    pay.oninput = () => { f.pay = intOf(pay.value, 1, CONTRACT_PAY_MAX); refresh(); };
    deeds.oninput = () => { f.deeds = intOf(deeds.value, 1, CONTRACT_DEEDS_MAX); refresh(); };
    refresh();
    const row = el('div', 'work-fields');
    row.append(labelled(t('prof.work.label.silverEach', 'Argents each'), pay), labelled(t('prof.work.label.defenders', 'Defenders'), deeds), go);
    box.append(row, said);
    return box;
  }

  function writForm(g, data) {
    const box = el('div', 'work-form');
    box.append(el('h3', 'work-head', t('prof.work.writ.title', 'Post a company writ: {guild}', { guild: guildName(g) })));
    const max = () => writPayMax(st.writ.material);
    const f = st.writ;
    f.pay = intOf(f.pay, 1, Math.max(1, max()));
    const seats = Array.isArray(g.seats) ? g.seats : [];
    if (!seats.some((x) => x.key === f.seat)) f.seat = null;
    const camp = f.seat != null && !!seats.find((x) => x.key === f.seat)?.camp;
    const choices = f.seat != null ? catalogue.filter((m) => FORT_MATERIALS.includes(m.key) || (camp && m.key === RAM_KIT_KEY)) : catalogue.filter((m) => m.key !== RAM_KIT_KEY);
    if (!choices.some((m) => m.key === f.material)) f.material = choices[0]?.key ?? f.material;
    const forSel = seats.length ? select([['', t('prof.work.writ.guildStores', 'Company Stores')], ...seats.map((x) => [String(x.key), seatWritPlace(x, { cap: true })])], f.seat == null ? '' : String(f.seat),
      (v) => { f.seat = v === '' ? null : Number(v); ui.rerender(); }, t('prof.work.writ.forLabel', 'Delivery destination')) : null;
    const mat = select(choices.map((m) => [m.key, w.countName(m.key, 2)]), f.material, (v) => { f.material = v; f.pay = Math.min(f.pay, writPayMax(v)); ui.rerender(); }, t('prof.work.writ.materialLabel', 'Requested material'));
    const units = input('number', f.units, t('prof.work.writ.unitsAsked', 'Units requested'), 'writ|units');
    units.min = '1'; units.max = String(WRIT_UNITS_MAX);
    const pay = input('number', f.pay, t('prof.work.label.silverEach', 'Argents each'), 'writ|pay');
    pay.min = '1'; pay.max = String(max());
    const said = el('p', 'work-hint');
    said.setAttribute('aria-live', 'polite');
    const go = button('primary work-post', t('prof.work.post', 'Post'), () => act(() => w.writs.post({ region: w.region, material: f.material, units: f.units, pay: f.pay, ...(f.seat != null ? { seat: f.seat } : {}) }),
      () => { st.form = null; return t('prof.work.posted', 'Posted in {region} for 7 days.', { region: w.regionName }); }));
    const standing = (data?.yours?.guildWrits ?? []).length;
    const refresh = () => {
      const escrow = f.units * f.pay;
      const officer = g.rank !== GUILD_RANK_MASTER;
      const reason = busyWhy()
        || (standing >= GUILD_WRITS_MAX ? t('prof.work.writ.full', 'The company already has {n} writs posted.', { n: GUILD_WRITS_MAX })
          : escrow > (g.marks ?? 0) ? treasuryShort(g)
            : officer && !(g.budget > 0) ? noBudget()
              : officer && escrow > (g.left ?? 0) ? pastBudget(g) : '');
      said.textContent = t('prof.work.writ.said', 'Reserves {escrow} of {held} in the treasury for up to 7 days. Maximum pay is {most} each.',
        { escrow: marksText(escrow), held: marksText(g.marks ?? 0), most: marksText(max()) })
        + (officer ? ` ${budgetLine(g)}` : '')
        + (reason && !busyWhy() ? ` ${reason}` : '');
      why(go, reason);
    };
    units.oninput = () => { f.units = intOf(units.value, 1, WRIT_UNITS_MAX); refresh(); };
    pay.oninput = () => { f.pay = intOf(pay.value, 1, Math.max(1, max())); refresh(); };
    refresh();
    const row = el('div', 'work-fields');
    if (forSel) row.append(labelled(t('prof.work.label.for', 'For'), forSel, 'work-label-wide'));
    row.append(labelled(t('prof.work.label.material', 'Material'), mat, 'work-label-wide'), labelled(t('prof.work.label.units', 'Units'), units), labelled(t('prof.work.label.silverEach', 'Argents each'), pay), go);
    box.append(row, said);
    return box;
  }
  function commissionForm(data) {
    const box = el('div', 'work-form');
    box.append(el('h3', 'work-head', t('prof.work.comm.title', 'Commission a piece')));
    const f = st.comm;
    const who = input('text', f.crafter, t('prof.work.comm.crafterLabel', 'Crafter\'s name'), 'comm|crafter', 'notice-input work-text');
    who.maxLength = 24;
    who.placeholder = t('prof.work.comm.crafterHint', 'Their username');
    const fam = select(CRAFTED_FAMILIES.map(([k, label]) => [k, label]), f.family, (v) => { f.family = v; f.recipe = firstRecipe(v); ui.rerender(); }, t('prof.work.comm.familyLabel', 'Piece type'));
    const rec = select(recipesOf(f.family).map((r) => [r.id, r.name]), f.recipe, (v) => { f.recipe = v; ui.rerender(); }, t('prof.work.comm.recipeLabel', 'The piece'));
    const takesQ = commissionTakesQuality(f.recipe);
    const q = takesQ ? select(QUALITY_NAMES.map((n, i) => [String(i), t('prof.work.comm.orBetter', '{quality} or better', { quality: n })]), String(f.quality), (v) => { f.quality = intOf(v, 0, MASTERWORK); },
      t('prof.work.comm.qualityLabel', 'Minimum quality')) : null;
    const pay = input('number', f.pay, t('prof.work.comm.payLabel', 'Payment (Argents)'), 'comm|pay');
    pay.min = '1'; pay.max = String(MARKET_PRICE_MAX);
    const said = el('p', 'work-hint');
    said.setAttribute('aria-live', 'polite');
    const cur = select([['argents', t('prof.work.comm.inArgents', 'Imperial Argents')], ['gold', t('prof.work.comm.inGold', 'Gold')]], f.gold ? 'gold' : 'argents',
      (v) => { f.gold = v === 'gold'; ui.rerender(); }, t('prof.work.comm.currencyLabel', 'Paid in'));
    const req = () => ({ region: w.region, crafter: f.crafter.trim(), recipe: f.recipe, quality: takesQ ? f.quality : null, pay: f.pay });
    const go = button('primary work-post', t('prof.work.comm.go', 'Commission'), () => act(() => (f.gold ? w.writs.goldCommission(req()) : w.writs.commission(req())), () => { st.form = null; return t('prof.work.comm.done', 'Commissioned from {crafter}. Payment is held until the commission is filled, withdrawn, or declined.', { crafter: f.crafter.trim() }); }));
    const mineOpen = (data?.yours?.commissions ?? []).filter((c) => c.mine && c.state === 'open' && isGold(c) === !!f.gold).length;
    const balance = Number.isSafeInteger(data?.balance) ? data.balance : null;
    const refresh = () => {
      const name = f.crafter.trim();
      const reason = busyWhy()
        || (!name ? t('prof.work.comm.noName', 'Name the crafter.')
          : !HANDLE_RE.test(name) ? t('prof.work.comm.badName', 'That isn\'t a valid username.')
            : data?.me && name.toLowerCase() === String(data.me).toLowerCase() ? t('prof.work.comm.self', 'You cannot commission yourself.')
              : !f.recipe ? t('prof.work.comm.noRecipe', 'Choose the piece.')
                : mineOpen >= COMMISSIONS_MAX ? t('prof.work.comm.full', 'You have {n} commissions posted already.', { n: COMMISSIONS_MAX })
                  : !f.gold && balance != null && f.pay > balance ? t('prof.work.comm.short', 'You only have {balance}.', { balance: marksText(balance) }) : '');
      said.textContent = t('prof.work.comm.said', 'Holds {pay} for 7 days. The crafter receives the payment, minus {tax} tax, for delivering an unworn piece they crafted. Limit {n} at a time.',
        { pay: f.gold ? goldText(f.pay) : marksText(f.pay), tax: f.gold ? goldText(saleTax(f.pay)) : marksText(saleTax(f.pay)), n: COMMISSIONS_MAX })
        + (f.gold ? ` ${t('prof.work.comm.saidGold', 'Gold is taken from your purse now and returned by letter if the commission is not filled.')}` : '')
        + (reason && !busyWhy() ? ` ${reason}` : '');
      why(go, reason);
    };
    who.oninput = () => { f.crafter = who.value; refresh(); };
    pay.oninput = () => { f.pay = intOf(pay.value, 1, MARKET_PRICE_MAX); refresh(); };
    refresh();
    const row = el('div', 'work-fields');
    row.append(labelled(t('prof.work.label.crafter', 'Crafter'), who, 'work-label-wide'), labelled(t('prof.work.label.kind', 'Kind'), fam), labelled(t('prof.work.label.piece', 'Piece'), rec, 'work-label-wide'),
      ...(q ? [labelled(t('prof.work.label.leastQuality', 'Least quality'), q)] : []), labelled(t('prof.work.label.paidIn', 'Paid in'), cur),
      labelled(f.gold ? t('prof.work.label.payGold', 'Pay (gold)') : t('prof.work.label.paySilver', 'Pay (Imperial Argents)'), pay), go);
    box.append(row, said);
    return box;
  }
  const focusSoon = (box) => {
    const key = st.focus;
    if (!key) return;
    st.focus = null;
    Promise.resolve().then(() => {
      const n = /** @type {any} */ ([...box.querySelectorAll('input, select')].find((x) => x.getAttribute('data-focus') === key));
      if (!n) return;
      try { n.focus?.({ preventScroll: true }); } catch { n.focus?.(); }
      n.scrollIntoView?.({ block: 'nearest' });
    });
  };

  /** @returns {import('./workSift.js').WorkEntry[]} */
  function entries(data) {
    if (data?.writsOpen !== true) return [];
    const gws = data?.guildWrits ?? [], cs = data?.commissions ?? [], gcs = data?.contracts ?? [];
    return [
      ...gws.map((x) => {
        const name = w.countName(x.material, 2), open = x.state === 'open';
        const seat = x.seat != null ? [t('prof.work.writ.seatKind', 'Seat writ'), seatWritPlace({ name: x.seatName, camp: x.camp })] : [];
        return { kind: 'guild', open, fill: open && mayDeliver(data, x) && guildWritMost(x) > 0, pay: Number(x.pay) * Number(x.left) || 0,
          ends: Number(x.expiresAt) || 0, name, words: wordsOf(name, w.countName(x.material, 1), guildName(x.guild), ...seat), card: () => guildWritCard(x, data) };
      }),
      ...gcs.map((x) => ({ kind: 'contract', open: x.state === 'open', fill: false, pay: Number(x.pay) || 0, ends: Number(x.expiresAt) || 0,
        name: guildName(x.guild), words: wordsOf(guildName(x.guild), w.regionNameOf(x.region)), card: () => contractCard(x, data) })),
      ...cs.map((c) => {
        const open = c.state === 'open';
        return { kind: 'commission', open, fill: open && !!c.forMe && w.pieces(c).length > 0, pay: Number(c.pay) || 0, ends: Number(c.expiresAt) || 0,
          name: recipeName(c.recipe), words: wordsOf(recipeName(c.recipe), c.crafter, c.poster), card: () => commissionCard(c) };
      }),
    ];
  }

  return {
    open: (data) => data?.writsOpen === true,
    cards: (data) => entries(data).map((e) => e.card()),
    entries,
    node(data) {
      if (data?.writsOpen !== true) return null;
      const box = el('div', 'work-more');
      const yours = yoursNode(data);
      if (yours) box.append(yours);
      const g = data?.guild ?? null;
      const acts = el('div', 'work-acts');
      const opener = (form, text) => {
        const b = button(`work-open${st.form === form ? ' on' : ''}`, text, () => { st.form = st.form === form ? null : form; ui.rerender(); });
        b.setAttribute('aria-expanded', st.form === form ? 'true' : 'false');
        return b;
      };
      if (g?.mayPost) acts.append(opener('writ', t('prof.work.open.writ', 'Post a company writ')));
      if (g && data?.contractPost === true) acts.append(opener('contract', t('prof.work.open.contract', 'Post a company contract')));
      acts.append(opener('commission', t('prof.work.open.commission', 'Commission a piece')));
      box.append(acts);
      if (st.form === 'writ' && g?.mayPost) box.append(writForm(g, data));
      if (st.form === 'contract' && g && data?.contractPost === true) box.append(contractForm(g, data));
      if (st.form === 'commission') box.append(commissionForm(data));
      focusSoon(box);
      return box;
    },
    openCommission(crafter) {
      st.form = 'commission';
      if (typeof crafter === 'string') st.comm.crafter = crafter;
      st.focus = 'comm|pay';
    },
    closeForm() { if (!st.form) return false; st.form = null; return true; },
    _state: st,
  };
}
