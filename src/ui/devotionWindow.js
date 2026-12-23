// @ts-check
// BUNNYFALL: the altar window (Devotion): one god at a temple, the Princes at a Witches' Coven or a household shrine.
// It shows the patron, the blessing the god gives at the character's devotion and today's prayer, and prays. A
// temple's altar also offers temple work (ui/templeWorkWindow.js).
import { openWindow, uiButton, uiPanel, uiNote, uiRow, uiChip, h, confirmDialog } from './kit/kit.js';
import { godOf, prayerKind, tierOf, toNextTier, devotionTo, switchWaitDays, activeBlessing, workLeftToday } from '../net/devotionLaw.js';
import { godArt } from '../systems/devotion/devotionArt.js';
import { devotionWords as W, godTitle, blessingLine, untilMidnight } from '../systems/devotion/devotionWords.js';

/**
 * @param {{ gods: string[], title: string, state: () => import('../net/devotionLaw.js').Devotion, now: () => number,
 *   pray: (god: string) => { ok: boolean, kind: string }, tend?: ((god: string) => void) | null, said?: (line: string) => void,
 *   onClose?: () => void, doc?: Document }} o
 */
export function openDevotionWindow(o) {
  const d = o.doc ?? globalThis.document;
  const single = o.gods.length === 1;
  let picked = single ? o.gods[0] : (o.gods.includes(o.state().patron ?? '') ? o.state().patron : null);
  const body = h('div', { doc: d, class: 'ui-stack' });
  const win = openWindow({ doc: d, title: o.title, size: 'md', body, foot: [], onClose: () => o.onClose?.() });

  const ask = async (kind, god) => {
    const s = o.state();
    if (kind === 'choose') return confirmDialog({ doc: d, title: W.templeTitle(god), text: W.chooseAsk(god), confirm: W.chooseYes() });
    if (kind === 'switch') return confirmDialog({ doc: d, title: W.templeTitle(god), text: W.switchAsk(s.patron ?? '', god), confirm: W.switchYes() });
    return true;
  };
  const prayNow = async (god) => {
    const kind = prayerKind(o.state(), god, o.now());
    if (!(await ask(kind, god))) return;
    const r = o.pray(god);
    if (r.ok) o.said?.(W.saidPrayer(god, blessingLine(god, tierOf(o.state(), god))));
    draw();
  };

  const medal = (god, px) => h('img', { doc: d, src: godArt(god), alt: '', width: px, height: px, style: { flex: '0 0 auto' } });

  function godCard(god) {
    const s = o.state(), g = godOf(god);
    if (!g) return null;
    const tier = tierOf(s, god), next = toNextTier(s, god);
    return uiPanel({ doc: d, heading: god, note: godTitle(god) },
      h('div', { doc: d, style: { display: 'flex', alignItems: 'center', gap: '12px' } }, medal(god, 72), h('p', { doc: d, class: 'ui-text' }, blessingLine(god, tier))),
      g.kind === 'divine' ? uiChip(W.tier(tier), null, d) : null,
      uiNote(g.kind === 'prince' ? W.princeFlat() : next == null ? W.topTier() : W.nextTier(next), null, d),
      uiNote(g.kind === 'prince' ? W.howPrince() : W.howDivine(), null, d));
  }

  function draw() {
    const s = o.state(), now = o.now();
    const blessing = activeBlessing(s, now);
    body.replaceChildren(...[
      uiNote(s.patron ? W.patron(s.patron, devotionTo(s, s.patron)) : W.noPatron(), null, d),
      uiNote(blessing ? W.blessed(blessing.god, untilMidnight(now)) : W.notToday(), blessing ? 'ok' : null, d),
      single ? null : h('div', { doc: d, class: 'ui-list', role: 'list' }, uiNote(W.pickPrince(), null, d),
        ...o.gods.map((god) => uiRow(/** @type {any} */ ({ doc: d, lead: medal(god, 32), label: god, note: blessingLine(god, 1), title: godTitle(god), selected: god === picked,
          onPress: () => { picked = god; draw(); } })))),
      picked ? godCard(picked) : null,
      picked && prayerKind(s, picked, now) === 'wait' ? uiNote(W.waitTitle(switchWaitDays(s, now)), 'warn', d) : null,
    ].filter((n) => n != null));
    const kind = picked ? prayerKind(s, picked, now) : 'none';
    const wait = picked && kind === 'wait' ? switchWaitDays(s, now) : 0;
    const prayBtn = uiButton({ doc: d, kind: 'primary', label: kind === 'done' ? W.prayed() : W.pray(), disabled: !picked || kind === 'done' || kind === 'wait' || kind === 'none',
      title: wait ? W.waitTitle(wait) : null, onPress: () => (picked ? prayNow(picked) : undefined) });
    const tend = o.tend && single ? uiButton({ doc: d, label: W.tend(), title: W.tendTitle(workLeftToday(s, now)), onPress: () => { o.tend?.(o.gods[0]); } }) : null;
    win.foot?.replaceChildren(uiButton({ doc: d, label: W.close(), onPress: () => win.close('button') }), ...(tend ? [tend] : []), prayBtn);
  }
  draw();
  return { ...win, redraw: draw };
}
