import { TAVERN_DOSES, TAVERN_INGREDIENTS, TAVERN_RECIPES, tavernDoseCount } from '../net/tavernServiceLaw.js';
import { tavernIngredientName, tavernRecipeName, tavernRecipeNote } from '../trade/tavern/tavernServiceWords.js';
import { t } from './textManager.js';
import { releaseLook } from '../player/pointerLock.js';
import { registerOverlay } from './enhancedOverlays.js';
import { h, openWindow, uiButton, uiKey, uiNote, uiPanel } from './kit/kit.js';
import { motionReduced } from './kit/motion.js';
import { TAVERN_SERVICE_STYLE } from './tavernServiceStyle.js';

const LIQUID = { wine: '#8e3545', cream: '#fff0cb', beer: '#d99734' };
const POUR_KEYS = ['Digit1', 'Digit2', 'Digit3'];

export function el(tag, className, text, parent) {
  const node = h(tag, { class: className }, text);
  parent.append(node);
  return node;
}

function bottle(ingredient) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 48 78');
  svg.setAttribute('aria-hidden', 'true');
  for (const [d, fill, stroke] of [
    ['M17 3h14v7H17z', '#ad8650', '#553b25'],
    ['M18 10h12v16c0 6 10 8 10 18v25q0 6-6 6H14q-6 0-6-6V44c0-10 10-12 10-18z', '#4b6857', '#d3bc84'],
    ['M11 44h26v24q0 4-4 4H15q-4 0-4-4z', LIQUID[ingredient], 'none'],
    ['M13 49h22v14H13z', '#dfc592', '#a07b49'],
    ['M14 29v13', 'none', '#fff2c8'],
  ]) {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', fill);
    path.setAttribute('stroke', stroke);
    svg.append(path);
  }
  return svg;
}

function dose(ingredient, fresh = false) {
  const marker = h('span', { class: ['ts-dose', fresh && 'ts-fresh'], 'aria-hidden': 'true' });
  if (ingredient) marker.style.setProperty('--ts-liquid', LIQUID[ingredient]);
  return marker;
}

export function windowShell(kind, title, { keys = [], foot = null, onClose = null, closeLabel = null } = {}) {
  if (!document.getElementById('tavern-service-style')) {
    document.head.append(h('style', { id: 'tavern-service-style' }, TAVERN_SERVICE_STYLE));
  }
  let unregister = () => {};
  const w = openWindow({
    title, className: 'ts-pane ' + kind, foot, modal: true, motion: null, closeLabel,
    onClose: (why) => { unregister(); onClose?.(why); },
  });
  const { shell, close } = w;
  shell.classList.add('ts-window');
  shell.setAttribute('aria-label', title);
  const overlay = {
    isChoiceWindow: true,
    get done() { return !w.isOpen(); },
    input: (code) => { if (code === 'Escape') close('escape'); },
    draw() {}, click() {}, dispose: close,
  };
  shell.addEventListener('keydown', (e) => {
    if (!keys.includes(e.code) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (['Enter', 'Space'].includes(e.code) && e.target.closest?.('button')) return;
    e.preventDefault();
    if (!e.repeat) overlay.input(e.code);
  });
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'contextmenu']) {
    shell.addEventListener(type, (e) => {
      e.stopPropagation();
      if (type === 'contextmenu') e.preventDefault();
    });
  }
  unregister = registerOverlay(close, { tabCloses: false });
  releaseLook();
  return { ...w, overlay };
}

export function createTavernMixWindow({ state, busy, act, order, openBook }) {
  if (typeof document === 'undefined') return null;
  const foot = h('div', { class: 'ts-actions' });
  const w = windowShell('ts-counter', t('tavern.service.mixDrink', 'Mix a drink'), { keys: POUR_KEYS, foot });
  if (order) {
    const ticket = uiPanel({ className: 'ts-order' },
      h('p', { class: 'ui-note' }, t('tavern.service.orderFor', 'Order for {name}', { name: order.patron })),
      h('p', { class: 'ts-order-name' }, tavernRecipeName(order.recipe)));
    w.body.append(ticket);
  }
  w.body.append(uiNote(t('tavern.service.clickPour', 'Choose a bottle to pour one dose.')));
  const points = el('div', 'ts-points', undefined, w.body);
  const pourButtons = TAVERN_INGREDIENTS.map((ingredient, i) => {
    const label = tavernIngredientName(ingredient);
    const b = uiButton({ label, className: 'ts-point', onPress: () => { void run('pour', ingredient); } });
    b.setAttribute('aria-label', t('tavern.service.pour', 'Pour one dose: {ingredient}', { ingredient: label }));
    b.setAttribute('aria-keyshortcuts', String(i + 1));
    const key = uiKey(String(i + 1));
    key.setAttribute('aria-hidden', 'true');
    b.prepend(key, bottle(ingredient));
    const amount = el('small', 'ts-amount', '', b);
    points.append(b);
    return { b, amount, ingredient };
  });
  const count = h('p', { class: 'ts-cup-count' });
  const slots = h('div', { class: 'ts-dose-slots', 'aria-hidden': 'true' });
  const status = h('p', { class: 'ui-note ts-status', role: 'status' });
  const tray = uiPanel({ className: 'ts-tray' }, count, slots, status);
  w.body.append(tray);
  const carry = uiButton({ label: t('tavern.service.carry', 'Take the prepared cup'), kind: 'primary',
    onPress: () => { void run('carry'); } });
  const book = uiButton({ label: t('tavern.service.readBook', 'Read the recipe book'), onPress: () => { w.close(); openBook(); } });
  const discard = uiButton({ label: t('tavern.service.discard', 'Discard the mixture'), kind: 'danger',
    onPress: () => { void run('discard'); } });
  foot.append(book, discard, carry);
  let working = false, shown = -1, doses = [];
  function paint() {
    if (w.overlay.done) return;
    const s = state();
    if (!s || !['mix', 'carry'].includes(s.phase)) { w.close(); return; }
    const n = tavernDoseCount(s.mix), locked = working || busy();
    const available = s.phase === 'mix' && n < TAVERN_DOSES;
    if (n !== shown) {
      count.textContent = t('tavern.service.cupDoses', '{n} / {total} doses in your cup', { n, total: TAVERN_DOSES });
      if (n < doses.length) doses = [];
      for (const k of TAVERN_INGREDIENTS) {
        for (let have = doses.filter((x) => x === k).length; have < s.mix[k]; have++) doses.push(k);
      }
      slots.replaceChildren(...Array.from({ length: TAVERN_DOSES }, (_, i) => dose(doses[i], !!doses[i] && i >= shown && shown >= 0)));
      shown = n;
    }
    for (const { b, amount, ingredient } of pourButtons) {
      if (!available && document.activeElement === b) w.closeBtn?.focus({ preventScroll: true });
      b.disabled = !available;
      b.setAttribute('aria-disabled', String(locked || !available));
      amount.textContent = t('tavern.service.poured', '{n} in cup', { n: s.mix[ingredient] });
    }
    status.textContent = locked ? t('tavern.service.confirming', 'Confirming with the innkeeper...') :
      n === TAVERN_DOSES ? t('tavern.service.cupReady', 'Your cup is full. Take it to your customer, or discard it to start again.') :
        t('tavern.service.dosesLeft', '{n} doses left to pour.', { n: TAVERN_DOSES - n });
    status.dataset.kind = !locked && n === TAVERN_DOSES ? 'ok' : '';
    carry.hidden = !(s.phase === 'mix' && n === TAVERN_DOSES);
    carry.disabled = locked || carry.hidden;
    book.disabled = locked;
    discard.disabled = locked || n === 0;
  }
  async function run(op, ingredient) {
    const s = state();
    if (!s || working || busy()) return;
    if (op === 'pour' && (s.phase !== 'mix' || tavernDoseCount(s.mix) >= TAVERN_DOSES)) return;
    working = true;
    paint();
    const point = op === 'pour' ? pourButtons.find((p) => p.ingredient === ingredient)?.b : null;
    point?.classList.remove('ts-pouring');
    if (point) { void point.offsetWidth; point.classList.add('ts-pouring'); }
    try { await act(op, ingredient); }
    finally { working = false; paint(); }
    if (state()?.phase === 'carry') {
      const ms = op === 'pour' && !motionReduced() ? 450 : 0;
      setTimeout(() => w.close(), ms);
    }
  }
  w.overlay.input = (code) => {
    if (code === 'Escape') w.close('escape');
    const i = POUR_KEYS.indexOf(code);
    if (i >= 0) void run('pour', TAVERN_INGREDIENTS[i]);
  };
  paint();
  return w.overlay;
}

export function createTavernRecipeWindow({ onBack } = {}) {
  if (typeof document === 'undefined') return null;
  const title = t('tavern.service.book', "The Innkeeper's Recipe Book");
  const backLabel = t('tavern.service.backToMix', 'Back to mixing');
  const foot = h('div', { class: 'ts-book-foot' });
  const w = windowShell('ts-book', title, {
    keys: ['ArrowLeft', 'ArrowRight'], foot,
    closeLabel: t('tavern.service.closeBook', 'Close recipe book'),
    onClose: (why) => { if (onBack && (why === 'escape' || why === 'button')) window.queueMicrotask(onBack); },
  });
  w.body.append(uiNote(t('tavern.service.bookRule', 'Three doses per cup, in any order. Discard a wrong mixture.')));
  const recipes = el('div', 'ts-recipes', undefined, w.body);
  recipes.setAttribute('aria-live', 'polite');
  const nav = h('div', { class: 'ts-book-nav' });
  foot.append(nav);
  let page = 0;
  const pageSize = 3;
  const pages = Math.ceil(TAVERN_RECIPES.length / pageSize);
  const prev = uiButton({ label: t('tavern.service.previousPage', 'Previous page'), onPress: () => turn(-1) });
  const pagination = uiNote('');
  const next = uiButton({ label: t('tavern.service.nextPage', 'Next page'), onPress: () => turn(1) });
  prev.setAttribute('aria-keyshortcuts', 'ArrowLeft');
  next.setAttribute('aria-keyshortcuts', 'ArrowRight');
  nav.append(prev, pagination, next);
  if (onBack) {
    foot.append(uiButton({ label: backLabel, kind: 'primary', onPress: () => { w.close(); onBack(); } }));
  }
  function paint() {
    recipes.replaceChildren();
    for (const recipe of TAVERN_RECIPES.slice(page * pageSize, (page + 1) * pageSize)) {
      const measures = h('div', { class: 'ts-recipe-doses' });
      for (const ingredient of TAVERN_INGREDIENTS) {
        const n = recipe[ingredient];
        if (!n) continue;
        const label = t('tavern.service.measure', '{ingredient} × {n}', { ingredient: tavernIngredientName(ingredient), n });
        measures.append(h('span', { class: 'ts-measure' }, Array.from({ length: n }, () => dose(ingredient)), label));
      }
      recipes.append(h('article', { class: 'ts-recipe' },
        h('h2', { class: 'ui-heading' }, tavernRecipeName(recipe.id)),
        measures, h('p', { class: 'ui-note ts-note' }, tavernRecipeNote(recipe.id))));
    }
    const focused = document.activeElement;
    prev.disabled = page === 0;
    next.disabled = page === pages - 1;
    if (page === 0 && focused === prev) next.focus({ preventScroll: true });
    if (page === pages - 1 && focused === next) prev.focus({ preventScroll: true });
    pagination.textContent = t('tavern.service.bookPage', 'Page {n} of {total}', { n: page + 1, total: pages });
  }
  function turn(delta) {
    const target = Math.max(0, Math.min(pages - 1, page + delta));
    if (target === page) return;
    page = target;
    w.body.scrollTop = 0;
    paint();
  }
  w.overlay.input = (code) => {
    if (code === 'Escape') w.close('escape');
    if (code === 'ArrowLeft') turn(-1);
    if (code === 'ArrowRight') turn(1);
  };
  paint();
  return w.overlay;
}
