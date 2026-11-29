import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { drawPixelGround } from './pixelGround.js';
import { registerOverlay } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { t } from './textManager.js';
import {
  STAR_FIGURE, ATTRIBUTE_BLURB, attributeLabel, levelUpModel, levelUpFrame, levelUpVitals,
  focusAt, raiseAt, lowerAt, ascend, focusedKey, starBrightness, refusalText,
  LANE_OGHMA, liveNote, liveTint, starLabel,
} from './levelUpView.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const svg = (tag, cls) => {
  const n = document.createElementNS(SVG_NS, tag);
  if (cls) n.setAttribute('class', cls);
  return n;
};

export function crownTitle(crown) {
  if (crown.lane === LANE_OGHMA) return t('levelup.crown.oghma', 'The Oghma Infinium');
  if (crown.to === crown.from) return t('levelup.crown.level', 'Level {level}', { level: crown.from });
  return t('levelup.crown.levelUp', 'Level {from} → {to}', { from: crown.from, to: crown.to });
}

export const askOne = () => t('levelup.ask.one', 'Spend your points');
export const starHowto = () => t('levelup.howto', 'Click a star to pick it, click again to add a point, right-click to take one back');
export const askDone = () => t('levelup.ask.done', 'All points spent');
export const askView = () => t('levelup.ask.view', 'Your attributes');

export { viewOnlyScreen } from './levelUpView.js';

function meterRow(label, now, max, fill) {
  const row = el('div', 'px-mrow');
  const top = el('div', 'px-mtop');
  top.append(el('span', 'k', label), el('span', 'v', `${now} / ${max}`));
  const meter = el('div', 'px-meter');
  const bar = el('div', `px-fill${fill ? ` ${fill}` : ''}`);
  bar.style.width = `${max > 0 ? Math.max(0, Math.min(100, (now / max) * 100)) : 0}%`;
  meter.append(bar);
  row.append(top, meter);
  return row;
}

/**
 * @param {HTMLElement} hostEl
 * @param {{screen: any, entity?: any, onExit?: () => void, embed?: boolean}} d
 */
export function mountEnhancedLevelUp(hostEl, d = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  const screen = d.screen;
  const entity = d.entity ?? screen?.entity ?? {};
  const onExit = d.onExit ?? (() => {});
  let refused = false;
  let ribbonAt = 0;
  let groundTimer = null;
  let unregister = () => {};
  let dead = false;

  const embed = d.embed === true;
  const root = el('div', 'px-home lv-sky');
  if (embed) root.classList.add('lv-embed');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', embed ? 'false' : 'true');
  root.setAttribute('aria-label', t('levelup.aria', 'Level up'));

  const ground = document.createElement('canvas');
  ground.className = 'px-ground';
  const vw = () => (embed && root.clientWidth) || (globalThis.innerWidth ?? 1280);
  const vh = () => (embed && root.clientHeight) || (globalThis.innerHeight ?? 720);
  drawPixelGround(ground, vw(), vh(), 0);
  const still = typeof globalThis.matchMedia === 'function'
    && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still) {
    const t0 = Date.now();
    groundTimer = setInterval(() => drawPixelGround(ground, vw(), vh(), (Date.now() - t0) / 1000), 125);
  }
  root.append(ground, el('div', 'px-vignette'));

  const crown = el('header', 'lv-crown');
  const whoCell = el('div', 'lv-who');
  whoCell.append(el('span', 'k', t('levelup.crown.name', 'Name')));
  const whoName = el('span', 'v');
  whoCell.append(whoName);
  const levelCell = el('div', 'lv-level');
  const levelJump = el('div', 'lv-jump');
  const levelMeter = el('div', 'px-meter');
  const levelFill = el('div', 'px-fill thin');
  levelMeter.append(levelFill);
  const levelNote = el('div', 'lv-barnote');
  levelCell.append(levelJump, levelMeter, levelNote);
  const raceCell = el('div', 'lv-race');
  raceCell.append(el('span', 'k', t('levelup.crown.race', 'Race')));
  const raceName = el('span', 'v');
  raceCell.append(raceName);
  crown.append(whoCell, levelCell, raceCell);
  root.append(crown);

  const plate = el('div', 'lv-plate');
  if (screen?.viewOnly) plate.style.display = 'none';
  plate.setAttribute('role', 'status');
  plate.setAttribute('aria-live', 'polite');
  const plateCount = el('div', 'lv-count');
  const plateKey = el('span', 'lv-countk');
  const plateRefuse = el('p', 'lv-refuse');
  const plateHint = el('p', 'lv-hint');
  plate.append(plateCount, plateKey, plateRefuse, plateHint);
  if (!screen?.viewOnly) plate.append(el('p', 'lv-howto', starHowto()));
  root.append(plate);

  const stage = el('div', 'lv-stage');
  const figure = el('div', 'lv-figure');
  const lines = svg('svg', 'lv-lines');
  lines.setAttribute('viewBox', `0 0 ${STAR_FIGURE.box.w} ${STAR_FIGURE.box.h}`);
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.setAttribute('aria-hidden', 'true');
  const edgeNodes = STAR_FIGURE.edges.map(([a, b]) => {
    const l = svg('line');
    l.setAttribute('x1', String(STAR_FIGURE.stars[a].x));
    l.setAttribute('y1', String(STAR_FIGURE.stars[a].y));
    l.setAttribute('x2', String(STAR_FIGURE.stars[b].x));
    l.setAttribute('y2', String(STAR_FIGURE.stars[b].y));
    lines.append(l);
    return { a, b, node: l };
  });
  figure.append(lines);

  const stars = STAT_KEYS_ORDER.map((key) => {
    const b = el('button', 'lv-star');
    b.type = 'button';
    const p = STAR_FIGURE.stars[key];
    b.style.left = `${(p.x / STAR_FIGURE.box.w) * 100}%`;
    b.style.top = `${(p.y / STAR_FIGURE.box.h) * 100}%`;
    const gem = el('span', 'lv-gem', '✦');
    const name = el('span', 'lv-name', attributeLabel(key));
    const val = el('span', 'lv-val');
    const delta = el('span', 'lv-delta');
    b.append(gem, name, val, delta);
    b.onclick = () => starPress(key, 1);
    b.oncontextmenu = (e) => { e.preventDefault(); starPress(key, -1); };
    b.title = t('levelup.star.title', 'Click to pick, click again to add a point, right-click to take one back');
    figure.append(b);
    return { key, node: b, val, delta, gem };
  });

  function starPress(key, dir) {
    if (dead) return;
    const chosen = focusedKey(screen) === key;
    focusAt(screen, key);
    let fx = 'no';
    if (dir < 0) {
      if (lowerAt(screen, key)) { refused = false; fx = 'down'; }
    } else if (!chosen) fx = 'pick';
    else if (raiseAt(screen, key)) { refused = false; fx = 'up'; }
    paint();
    starFx(key, fx);
  }

  function starFx(key, kind) {
    const s = stars.find((x) => x.key === key);
    if (!s) return;
    const n = s.node;
    for (const c of ['fx-pick', 'fx-up', 'fx-down', 'fx-no']) n.classList.remove(c);
    void n.offsetWidth;
    n.classList.add(`fx-${kind}`);
    if (kind === 'up' || kind === 'down') {
      const pop = el('span', `lv-pop ${kind}`, kind === 'up' ? '+1' : '\u22121');
      pop.setAttribute('aria-hidden', 'true');
      n.append(pop);
      setTimeout(() => pop.remove(), 700);
    }
  }
  stage.append(figure);
  root.append(stage);

  const choice = el('div', 'lv-choice');
  const ask = el('div', 'lv-ask', askOne());
  const pick = el('div', 'lv-pick');
  const prev = el('button', 'lv-arrow', '◃');
  prev.type = 'button';
  prev.title = t('levelup.arrow.prev', 'Previous attribute');
  prev.setAttribute('aria-label', prev.title);
  const next = el('button', 'lv-arrow', '▹');
  next.type = 'button';
  next.title = t('levelup.arrow.next', 'Next attribute');
  next.setAttribute('aria-label', next.title);
  const minus = el('button', 'lv-press', '−');
  minus.type = 'button';
  minus.title = t('levelup.press.minus', 'Take a point back');
  minus.setAttribute('aria-label', minus.title);
  const plus = el('button', 'lv-press', '+');
  plus.type = 'button';
  plus.title = t('levelup.press.plus', 'Add a point');
  plus.setAttribute('aria-label', plus.title);
  const pickName = el('div', 'lv-pickname');
  const pickN = el('span', 'n');
  const pickF = el('span', 'f');
  const pickC = el('span', 'c');
  pickName.append(pickN, pickF, pickC);
  pick.append(prev, minus, pickName, plus, next);
  const blurb = el('div', 'lv-blurb');
  const about = new Map(STAT_KEYS_ORDER.map((k) => {
    const item = el('div', 'lv-about');
    const line = el('div', 'lv-live');
    item.append(line, el('p', null, ATTRIBUTE_BLURB[k] ?? ''));
    blurb.append(item);
    return [k, { item, line }];
  }));
  choice.append(ask, pick, blurb);
  root.append(choice);

  const step = (by) => {
    const i = STAT_KEYS_ORDER.indexOf(focusedKey(screen));
    focusAt(screen, STAT_KEYS_ORDER[(i + by + STAT_KEYS_ORDER.length) % STAT_KEYS_ORDER.length]);
    paint();
    focusStar();
  };
  const focusStar = () => {
    const at = stars.find((s) => s.key === focusedKey(screen));
    try { at?.node?.focus?.({ preventScroll: true }); } catch { }
  };
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  plus.onclick = () => { const k = focusedKey(screen); const ok = raiseAt(screen, k); if (ok) refused = false; paint(); starFx(k, ok ? 'up' : 'no'); };
  minus.onclick = () => { const k = focusedKey(screen); const ok = lowerAt(screen, k); if (ok) refused = false; paint(); starFx(k, ok ? 'down' : 'no'); };

  const ribbonWrap = el('div', 'lv-ribbonwrap');
  const ribbon = el('div', 'lv-ribbon');
  const ribbonRows = levelUpModel(entity, screen, refused).ribbon;
  const ribbonNodes = ribbonRows.map((row, i) => {
    const b = el('button', 'lv-sk');
    b.type = 'button';
    const n = el('span', 'n', row.name);
    const v = el('span', 'v', String(row.value));
    b.append(n, v);
    if (row.risen) b.append(el('span', 'lv-up', '▲'));
    b.onclick = () => { ribbonAt = i; paint(); };
    ribbon.append(b);
    return b;
  });
  const skRole = el('p', 'lv-skrole');
  ribbonWrap.append(ribbon, skRole);
  root.append(ribbonWrap);

  const foot = el('div', 'lv-foot');
  const vitals = el('div', 'lv-vitals');
  for (const m of levelUpVitals(entity)) vitals.append(meterRow(m.label, m.now, m.max, m.fill));
  const acts = el('div', 'lv-acts');
  const ok = el('button', 'lv-ok', t('levelup.ok.ascend', 'Ascend'));
  ok.type = 'button';
  ok.onclick = () => confirm();
  if (embed && screen?.viewOnly) ok.hidden = true;
  acts.append(ok);
  foot.append(vitals, acts);
  root.append(foot);

  hostEl.append(root);

  function confirm() {
    if (dead || (embed && screen?.viewOnly)) return false;
    if (ascend(screen)) { onExit(); return true; }
    refused = true;
    paint();
    return false;
  }

  function closeArm() {
    if (dead) return;
    if (confirm()) return;
    // The overlay registry pops this arm before calling it, so a refusal registers it again.
    unregister = registerOverlay(closeArm);
  }

  function paint() {
    if (dead) return;
    const m = levelUpFrame(entity, screen, refused);
    whoName.textContent = m.crown.name;
    raceName.textContent = [m.crown.race, m.crown.career].filter(Boolean).join(' ');
    levelJump.textContent = crownTitle(m.crown);
    levelFill.style.width = `${m.progress.max > 0 ? Math.max(0, Math.min(100, (m.progress.now / m.progress.max) * 100)) : 0}%`;
    levelNote.textContent = m.progress.cap ? m.progress.label
      : t('levelup.progress.bar', '{label}: {now}/{max}', { label: m.progress.label, now: m.progress.now, max: m.progress.max })
      + (m.progress.carried > 0 ? ` · ${t('levelup.progress.carried', '{n} carried over', { n: m.progress.carried })}` : '');

    plateCount.textContent = String(m.pool);
    plateKey.textContent = m.poolLabel;
    plate.classList.toggle('spent', m.pool === 0);
    plateRefuse.textContent = m.refusal ?? '';
    plateHint.textContent = m.cornered ?? '';

    const rows = new Map(m.rows.map((r) => [r.key, r]));
    for (const s of stars) {
      const r = rows.get(s.key);
      s.node.classList.toggle('on', s.key === m.focus);
      s.node.classList.toggle('raised', r.delta > 0);
      s.node.classList.toggle('full', !r.canRaise && r.delta === 0 && m.pool > 0);
      const tint = liveTint(r);
      s.node.classList.toggle('boosted', tint === 'boosted');
      s.node.classList.toggle('lowered', tint === 'lowered');
      s.val.textContent = String(r.live);
      s.delta.textContent = r.delta > 0 ? `+${r.delta}` : '';
      s.gem.style.opacity = String(0.45 + 0.55 * starBrightness(r.live));
      s.node.setAttribute('aria-label', starLabel(r));
    }
    for (const e of edgeNodes) {
      const lit = (rows.get(e.a)?.delta ?? 0) > 0 && (rows.get(e.b)?.delta ?? 0) > 0;
      e.node.classList.toggle('lit', lit);
    }

    const row = rows.get(m.focus);
    ask.textContent = m.crown.viewOnly ? askView() : (m.pool > 0 ? askOne() : askDone());
    pickN.textContent = row.label;
    pickF.textContent = row.delta > 0 ? `${row.base} → ${row.value}` : String(row.value);
    pickC.textContent = row.cost > 1 ? t('levelup.pick.cost', 'Costs {n} per point', { n: row.cost }) : '';
    for (const [k, a] of about) {
      const r = rows.get(k);
      a.item.classList.toggle('on', k === m.focus);
      a.line.textContent = liveNote(r);
      a.line.classList.toggle('lowered', liveTint(r) === 'lowered');
    }
    plus.disabled = !row.canRaise;
    minus.disabled = !row.canLower;

    ok.classList.toggle('notyet', !m.canAscend);
    ok.title = m.canAscend ? '' : refusalText(screen);
    ok.textContent = m.crown.viewOnly ? t('levelup.ok.close', 'Close') : (m.lane === LANE_OGHMA ? t('levelup.ok.oghma', 'Continue') : t('levelup.ok.ascend', 'Ascend'));

    if (ribbonNodes.length) {
      ribbonAt = Math.max(0, Math.min(ribbonRows.length - 1, ribbonAt));
      ribbonNodes.forEach((n, i) => n.classList.toggle('on', i === ribbonAt));
      const sk = ribbonRows[ribbonAt];
      const g = el('span', 'g', sk.group);
      skRole.textContent = '';
      skRole.append(g, document.createTextNode(sk.note ? ` · ${sk.note}` : ''));
    } else {
      skRole.textContent = '';
    }
  }

  function centreRibbon() {
    const n = ribbonNodes[ribbonAt];
    if (!n?.scrollIntoView) return;
    try { n.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch { }
  }

  function onKey(e) {
    if (dead || e.metaKey || e.ctrlKey || e.altKey) return;
    if (embed && !root.isConnected) return;
    if (embed && root.closest?.('[inert]')) return;
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return;
    const key = focusedKey(screen);
    let used = true;
    switch (e.code) {
      case 'ArrowLeft': step(-1); break;
      case 'ArrowRight': step(1); break;
      case 'ArrowUp': ribbonAt -= 1; paint(); centreRibbon(); break;
      case 'ArrowDown': ribbonAt += 1; paint(); centreRibbon(); break;
      case 'Equal': case 'NumpadAdd': if (raiseAt(screen, key)) refused = false; paint(); break;
      case 'Minus': case 'NumpadSubtract': if (lowerAt(screen, key)) refused = false; paint(); break;
      case 'Enter': case 'NumpadEnter': if (embed && tgt?.tagName === 'BUTTON') { used = false; break; } confirm(); break;
      default: used = false;
    }
    if (!used) {
      if (embed || overlayAction(e) !== 'back') return;
      confirm();
    }
    e.preventDefault();
    e.stopPropagation();
  }

  const onResize = () => { if (!dead) drawPixelGround(ground, vw(), vh(), 0); };
  if (still) globalThis.addEventListener?.('resize', onResize);
  globalThis.addEventListener?.('keydown', onKey, true);
  if (!embed) unregister = registerOverlay(closeArm);
  let watch = null;
  if (embed) try { watch = new globalThis.ResizeObserver(onResize); watch.observe(root); } catch { watch = null; }
  paint();
  if (!embed) stars[0]?.node?.focus?.({ preventScroll: true });

  return {
    paint,
    model: () => levelUpModel(entity, screen, refused),
    destroy() {
      dead = true;
      if (groundTimer) clearInterval(groundTimer);
      groundTimer = null;
      globalThis.removeEventListener?.('keydown', onKey, true);
      if (still) globalThis.removeEventListener?.('resize', onResize);
      watch?.disconnect?.();
      unregister();
      root.remove();
    },
    resize: () => onResize(),
    back: () => false,
  };
}
