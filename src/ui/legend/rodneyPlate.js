// @ts-check
// THE THRONE ROOM's HUD (Legend chapter 10): a kit panel low on the screen. It counts the hoops of the ward still
// standing, says who holds the Wabbajack and how far it has turned its holder, names the room and its rule, and at the
// end asks what becomes of Rodney. Its host (src/systems/legend/rodneyHost.js) sets it every frame; nothing here knows
// the rules.
import { h, uiPanel, uiMeter } from '../kit/kit.js';
import { t } from '../textManager.js';

export const RODNEY_PLATE_TEXT = Object.freeze({
  title: () => t('legend.rodney.plate.title', 'The Throne Room'),
  ward: (/** @type {number} */ n, /** @type {number} */ of) => t('legend.rodney.plate.ward', 'Ward: {n} of {of} rings', { n, of }),
  bare: () => t('legend.rodney.plate.bare', 'Nyxaratah is unguarded. Swing the Wabbajack at Rodney.'),
  me: (/** @type {number} */ pct) => t('legend.rodney.plate.me', 'You hold the Wabbajack. It\'s changing you: {pct}%', { pct }),
  selantha: () => t('legend.rodney.plate.selantha', 'The Wabbajack is with Selantha, near the entrance.'),
  ally: () => t('legend.rodney.plate.ally', 'The Wabbajack is with your ally in this room.'),
  rule: () => t('legend.rodney.plate.rule', 'Stand next to whoever holds the staff to take it, or to give it back. Swing it at Rodney to use it.'),
  fate: () => t('legend.rodney.plate.fate', 'Strike the Guild\'s banner, the reeve\'s lantern, or his cracked throne.'),
  meet: () => t('legend.rodney.plate.meet', 'Nyxaratah cracks.'),
  end: () => t('legend.rodney.plate.end', 'Rodney of Cromwark is a man again.'),
});

/** @typedef {{ phase: string, ward: number, of: number, holder: string, turn: number, room: string, rule: string }} RodneyPlateView */

/** @param {{ doc?: any }} [o] */
export function createRodneyPlate({ doc = globalThis.document } = {}) {
  if (!doc?.createElement) return { set() {}, dispose() {} };
  const line = h('div', { doc, style: { fontSize: 'var(--ui-fs-sm)' } });
  const meter = uiMeter({ value: 0, max: 1, doc });
  const staff = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)' } });
  const sub = h('div', { doc, style: { fontSize: 'var(--ui-fs-xs)', color: 'var(--ui-text-dim)' } });
  const body = h('div', { doc, style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, line, meter.node, staff, sub);
  const node = uiPanel({ heading: RODNEY_PLATE_TEXT.title(), doc, className: 'rodney-plate' }, [body]);
  // Low on the screen, as the other Legend plates: the top belongs to the fight's boss bar (systems/legend/legendShow.js).
  Object.assign(node.style, { position: 'fixed', bottom: '104px', left: '50%', transform: 'translateX(-50%)', width: 'min(380px, 86vw)', pointerEvents: 'none', zIndex: 'var(--ui-z-hud)' });
  const reveal = (/** @type {boolean} */ on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
  reveal(false);
  doc.body?.append(node);
  let key = '';
  return {
    /** @param {RodneyPlateView | null} v */
    set(v) {
      reveal(!!v);
      if (!v) return;
      const k = `${v.phase}|${v.ward}|${v.holder}|${Math.round(v.turn * 20)}|${v.room}`;
      if (k === key) return;
      key = k;
      const fighting = v.phase === 'court' || v.phase === 'bare';
      line.textContent = v.phase === 'bare' ? RODNEY_PLATE_TEXT.bare() : fighting ? `${RODNEY_PLATE_TEXT.ward(v.ward, v.of)} · ${v.room}` : v.phase === 'fate' ? RODNEY_PLATE_TEXT.fate() : v.phase === 'meet' ? RODNEY_PLATE_TEXT.meet() : RODNEY_PLATE_TEXT.end();
      meter.node.style.display = fighting ? '' : 'none';
      meter.set(v.holder === 'me' ? v.turn : v.ward / Math.max(1, v.of));
      staff.textContent = !fighting ? '' : v.holder === 'me' ? RODNEY_PLATE_TEXT.me(Math.round(v.turn * 100)) : v.holder === 'ally' ? RODNEY_PLATE_TEXT.ally() : RODNEY_PLATE_TEXT.selantha();
      staff.style.display = staff.textContent ? '' : 'none';
      staff.style.color = v.holder === 'me' && v.turn > 0.6 ? 'var(--ui-danger)' : 'var(--ui-text)';
      sub.textContent = fighting ? `${v.rule}. ${RODNEY_PLATE_TEXT.rule()}` : '';
      sub.style.display = sub.textContent ? '' : 'none';
    },
    dispose() { node.remove(); },
  };
}
