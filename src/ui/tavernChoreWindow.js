import { t } from './textManager.js';
import { windowShell, el } from './tavernServiceWindow.js';
import { h, uiButton, uiMeter } from './kit/kit.js';
import { motionReduced } from './kit/motion.js';

export const SWEEP_STROKES = 8;
export const WIPE_STEPS = 8;
const CIRCLE = Object.freeze([['ArrowUp', 'KeyW'], ['ArrowRight', 'KeyD'], ['ArrowDown', 'KeyS'], ['ArrowLeft', 'KeyA']]);
const ARROWS = ['↑', '→', '↓', '←'];
const KEYS = ['Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyE', 'Space', 'Enter'];

function svg(parent, viewBox, shapes, className = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', viewBox); node.setAttribute('aria-hidden', 'true');
  if (className) node.setAttribute('class', className);
  for (const [tag, attrs] of shapes) {
    const s = document.createElementNS(node.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, String(v));
    node.append(s);
  }
  parent.append(node);
  return node;
}

/** @param {{ kind: 'table'|'spill', who: string, progress: (p: any) => void, restore: () => void, finish: () => Promise<boolean> }} o */
export function createTavernChoreWindow({ kind, who, progress, restore, finish }) {
  if (typeof document === 'undefined') return null;
  const sweeping = kind === 'spill';
  const title = sweeping ? t('tavern.chore.sweepTitle', 'Sweep up the spill') : t('tavern.chore.tableTitle', 'Clear the table');
  let finished = false, sending = false, completion = null;
  const pads = h('div', { class: 'ts-chore-pads' });
  const w = windowShell('ts-chore', title, { keys: KEYS, foot: pads, onClose: () => { if (!finished) restore(); } });
  w.shell.classList.add('ts-low');
  el('p', 'ui-note', sweeping ? t('tavern.chore.spillBy', 'Knocked over by {name}', { name: who }) :
    t('tavern.chore.leftBy', 'Left by {name}', { name: who }), w.body);
  const rule = el('p', 'ts-chore-rule', '', w.body);
  const stage = el('div', 'ui-well ts-chore-stage', undefined, w.body);
  const meter = uiMeter({ label: title });
  w.body.append(meter.node);
  const status = el('p', 'ui-note ts-status', '', w.body);
  status.setAttribute('role', 'status');
  const retry = uiButton({ label: t('tavern.chore.retryButton', 'Retry'), kind: 'primary',
    onPress: () => { void complete(completion); } });
  retry.hidden = true;
  pads.append(retry);

  const puff = (cls) => {
    if (motionReduced()) return;
    const p = el('span', `ts-puff ${cls}`, undefined, stage);
    setTimeout(() => p.remove(), 700);
  };
  async function complete(done) {
    if (sending || finished) return;
    completion = done;
    sending = true;
    retry.disabled = true;
    status.dataset.kind = '';
    status.textContent = t('tavern.chore.checking', 'Done. Letting the innkeeper know...');
    const ok = await finish().catch(() => false);
    sending = false;
    if (w.overlay.done) return;
    if (ok) {
      finished = true;
      stage.classList.add('ts-clean');
      status.dataset.kind = 'ok';
      status.textContent = done;
      setTimeout(() => w.close(), 750);
    } else {
      retry.hidden = false;
      retry.disabled = false;
      status.dataset.kind = 'warn';
      status.textContent = t('tavern.chore.retry', 'That did not go through. Try the last stroke again.');
    }
  }

  if (sweeping) {
    rule.textContent = t('tavern.chore.sweepRule', 'Sweep with alternating strokes: ← then →, or A then D. Clicking the two pads works too.');
    const broom = svg(stage, '0 0 120 120', [
      ['path', { d: 'M58 4h5l4 70h-13z', fill: '#8a5a2e', stroke: '#4a2e17', 'stroke-width': 2 }],
      ['path', { d: 'M44 72h33l14 40H30z', fill: '#d9b46a', stroke: '#7a5a28', 'stroke-width': 2 }],
      ['path', { d: 'M44 80h33M40 92h41M35 104h50', stroke: '#9c7a3a', 'stroke-width': 2 }],
    ], 'ts-broom');
    const pile = svg(stage, '0 0 140 40', [['ellipse', { cx: 70, cy: 26, rx: 64, ry: 12, fill: '#3b2a1c' }], ['ellipse', { cx: 58, cy: 22, rx: 30, ry: 8, fill: '#5a3d24' }],
      ['circle', { cx: 96, cy: 22, r: 4, fill: '#9fc4c8' }], ['circle', { cx: 40, cy: 28, r: 3, fill: '#9fc4c8' }]], 'ts-pile');
    let strokes = 0, last = '';
    const left = uiButton({ label: t('tavern.chore.sweepLeft', 'Sweep left'), hint: '←', onPress: () => stroke('L') });
    const right = uiButton({ label: t('tavern.chore.sweepRight', 'Sweep right'), hint: '→', onPress: () => stroke('R') });
    left.setAttribute('aria-keyshortcuts', 'ArrowLeft A');
    right.setAttribute('aria-keyshortcuts', 'ArrowRight D');
    pads.prepend(left, right);
    const stroke = (side) => {
      if (finished || sending) return;
      if (strokes >= SWEEP_STROKES) { void complete(completion); return; }
      broom.classList.remove('ts-left', 'ts-right'); void broom.getBoundingClientRect(); broom.classList.add(side === 'L' ? 'ts-left' : 'ts-right');
      if (side === last) { status.textContent = t('tavern.chore.sweepAlternate', 'Switch sides to sweep.'); return; }
      last = side; strokes++; puff(side === 'L' ? 'ts-puff-left' : 'ts-puff-right');
      left.classList.toggle('ts-next', side === 'R');
      right.classList.toggle('ts-next', side === 'L');
      const k = strokes / SWEEP_STROKES;
      pile.style.transform = `scale(${1 - .85 * k})`; meter.set(k); status.textContent = '';
      progress({ scale: 1 - .85 * k });
      if (strokes >= SWEEP_STROKES) void complete(t('tavern.chore.swept', 'Swept clean.'));
    };
    w.overlay.input = (code) => {
      if (code === 'Escape') { w.close('escape'); return; }
      if (code === 'ArrowLeft' || code === 'KeyA') stroke('L');
      if (code === 'ArrowRight' || code === 'KeyD') stroke('R');
    };
  } else {
    const cups = el('div', 'ts-cups', undefined, stage);
    const cupEls = Array.from({ length: 3 }, (_, i) => {
      const cup = uiButton({ label: '', className: 'ts-cup', onPress: () => gather(i) });
      cup.setAttribute('aria-label', t('tavern.chore.cup', 'Gather cup {n}', { n: i + 1 }));
      svg(cup, '0 0 40 48', [
        ['path', { d: 'M6 6h24v34q0 4-4 4H10q-4 0-4-4z', fill: '#a9a397', stroke: '#4d473e', 'stroke-width': 2 }],
        ['path', { d: 'M30 14h5q3 0 3 4v10q0 4-3 4h-5', fill: 'none', stroke: '#4d473e', 'stroke-width': 3 }],
        ['path', { d: 'M6 12h24M6 34h24', stroke: '#4d473e', 'stroke-width': 2 }],
      ]);
      cups.append(cup);
      return cup;
    });
    const board = svg(stage, '0 0 160 60', [['rect', { x: 2, y: 8, width: 156, height: 44, rx: 4, fill: '#7a5230', stroke: '#3d2716', 'stroke-width': 3 }],
      ['ellipse', { cx: 80, cy: 30, rx: 34, ry: 12, fill: '#4a3015', class: 'ts-stain' }]], 'ts-board');
    const rag = svg(stage, '0 0 40 30', [['path', { d: 'M4 8q10-8 20 0t14 2l-4 16q-10 4-26-2z', fill: '#e8dcc0', stroke: '#8d7a55', 'stroke-width': 2 }]], 'ts-rag');
    let taken = 0, step = 0;
    const gatherBtn = uiButton({ label: t('tavern.chore.gatherCup', 'Gather a cup'), kind: 'primary', hint: 'E', onPress: () => gather() });
    gatherBtn.setAttribute('aria-keyshortcuts', 'E Space');
    const directions = [t('tavern.chore.wipeUp', 'Wipe up'), t('tavern.chore.wipeRight', 'Wipe right'),
      t('tavern.chore.wipeDown', 'Wipe down'), t('tavern.chore.wipeLeft', 'Wipe left')];
    const wipePads = h('div', { class: 'ts-wipe-pads', hidden: true });
    const wipeButtons = CIRCLE.map(([code, key], i) => {
      const b = uiButton({ label: ARROWS[i], onPress: () => wipe(code) });
      b.setAttribute('aria-label', directions[i]);
      b.setAttribute('aria-keyshortcuts', `${code} ${key.slice(-1)}`);
      wipePads.append(b);
      return b;
    });
    pads.prepend(gatherBtn, wipePads);
    const showStep = () => {
      wipeButtons.forEach((b, i) => b.classList.toggle('ts-next', step < WIPE_STEPS && i === step % 4));
    };
    function gather(i = cupEls.findIndex((c) => !c.disabled)) {
      if (i < 0 || cupEls[i].disabled) return;
      const cup = cupEls[i], focused = document.activeElement;
      cup.disabled = true;
      cup.classList.add('ts-taken');
      taken++;
      progress({ taken });
      meter.set(taken / 3 * .4);
      if (taken === 3) {
        rule.textContent = t('tavern.chore.wipeRule', 'Now wipe in circles: ↑ → ↓ ←, or W D S A. Two full circles.');
        stage.classList.add('ts-wiping');
        wipePads.hidden = false;
        gatherBtn.hidden = true;
        showStep();
        if (focused === cup || focused === gatherBtn) wipeButtons[0].focus({ preventScroll: true });
      } else if (focused === cup) {
        cupEls.find((c) => !c.disabled)?.focus({ preventScroll: true });
      }
    }
    function wipe(code) {
      if (finished || sending || taken < 3) return;
      if (step >= WIPE_STEPS) { void complete(completion); return; }
      if (!CIRCLE[step % 4].includes(code)) {
        rag.classList.remove('ts-slip'); void rag.getBoundingClientRect(); rag.classList.add('ts-slip');
        return;
      }
      step++;
      rag.dataset.q = String(step % 4);
      puff('ts-puff-shine');
      const k = step / WIPE_STEPS;
      board.querySelector('.ts-stain')?.setAttribute('opacity', String(1 - k));
      meter.set(.4 + .6 * k);
      showStep();
      if (step >= WIPE_STEPS) void complete(t('tavern.chore.wiped', 'The table shines.'));
    }
    rule.textContent = t('tavern.chore.gatherRule', 'Gather the empties: press E or Space for each cup, or click them.');
    w.overlay.input = (code) => {
      if (code === 'Escape') { w.close('escape'); return; }
      if (taken < 3 && ['KeyE', 'Space', 'Enter'].includes(code)) gather();
      else wipe(code);
    };
  }
  w.body.tabIndex = -1;
  w.body.focus({ preventScroll: true });
  return w.overlay;
}
