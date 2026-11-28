import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { isEnhancedPlus } from './uiSkin.js';
import { RestSession, MAX_REST_HOURS, PROMPT_INITIAL, canRest, illegalRestWarning, illegalRestWarningText, REST_TEXT, loiterLimitHours, cannotLoiterLines, CANNOT_REST_MORE_THAN_99_HOURS_ID } from '../player/restSession.js';
import { normalizeCode } from './dialogShortcuts.js';
import { getBinding } from './inputActions.js';
import { bindings } from './input.js';
import { localizedText, t } from './textManager.js';
import { restClockLine } from './restWindow.js';
import { REST_ACT_TEXT, ambushNight, actAtChannelEnd, channelBroken, channelHealTick, campNightStep } from '../systems/survival/restAct.js';

const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function releaseLock() {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  } catch { }
}

const MODE_LABEL = { loiter: 'Loitering', timed: 'Resting', full: 'Resting Until Healed' };

export function mountEnhancedRest(hostEl, deps, ignoreAllocatedBed = false) {
  injectEnhancedStyle();
  injectEnhancedFonts();

  const overlay = {
    isRestWindow: true,
    isPartyRestMirror: false,
    state: 'selection',
    mode: null,
    session: null,
    done: false,
    _remainingHoursRented: -1,
    _allocatedBed: null,
    _pendingRest: null,
    _loiterOffer: false,
    _refusalLines: null,
    _hoursValue: PROMPT_INITIAL,
    _endLines: null,
    _hoursLines: null,
    _pendingEnemySpawn: false,
  };
  deps.setResting?.(true);
  overlay.abortForEnemySpawn = () => {
    if (overlay.session) overlay.session.abortForEnemySpawn();
    else if (!ambushNight()) overlay._pendingEnemySpawn = true;
  };
  const isTop = () => (deps.topWindow ? deps.topWindow() === overlay : true);
  const act = deps.restAct?.() ?? null;
  let _actT = 0;
  let _actRefs = null;

  const startFixed = (mode, hours) => {
    overlay.mode = mode;
    overlay.session = new RestSession(mode, hours, deps, overlay._remainingHoursRented, isTop);
    if (overlay._pendingEnemySpawn) { overlay._pendingEnemySpawn = false; overlay.session.abortForEnemySpawn(); }
    overlay.state = 'resting';
    if (mode === 'loiter') deps.setLoitering?.(true);
    render();
  };
  overlay._start = (mode, hours) => startFixed(mode, hours);
  const moveToBed = () => { if (overlay._allocatedBed != null && !ignoreAllocatedBed) deps.moveToBed?.(overlay._allocatedBed); };
  overlay._end = (result) => {
    deps.camp?.settle?.();
    if (result.rentExpired) deps.onRentExpired?.();
    if (overlay.mode !== 'loiter' && (overlay.session?.totalHours ?? 0) >= 6) deps.onNightSlept?.();
    overlay._endLines = result.text ? [result.text, ...(result.extra ? [result.extra] : [])] : (deps.endLines?.(result.textId) ?? [t('rest.enhanced.wakeUp', 'You wake up.')]);
    if (result.died || !overlay._endLines?.length) { close(); deps.onRestFinished?.(); return; }
    overlay.state = 'ended';
    render();
  };

  const toLoiter = () => { overlay._loiterOffer = true; deps.camp?.settle?.(); overlay.state = 'hours'; overlay.mode = 'loiter'; overlay._hoursValue = PROMPT_INITIAL; render(); };
  const home = () => {
    if (!act) { overlay.state = 'selection'; render(); return; }
    if (overlay._refusalLines?.length) { overlay.state = 'refused'; render(); return; }
    close();
  };
  const refuseHours = (lines) => { overlay._hoursLines = lines?.length ? lines : [t('rest.enhanced.tooLong', 'You cannot rest that long.')]; overlay.state = 'hoursRefused'; overlay._hoursValue = PROMPT_INITIAL; render(); };
  const startTimed = (mode) => {
    const raw = String(overlay._hoursValue ?? '').trim();
    const hours = raw === '' ? NaN : Number(raw);
    if (!Number.isFinite(hours) || hours < 0) { overlay._hoursValue = PROMPT_INITIAL; home(); return; }
    if (mode === 'loiter' && hours > loiterLimitHours()) { refuseHours(cannotLoiterLines()); return; }
    if (mode === 'timed' && hours > MAX_REST_HOURS) { refuseHours(deps.endLines?.(CANNOT_REST_MORE_THAN_99_HOURS_ID) ?? null); return; }
    startFixed(mode, Math.floor(hours));
    if (mode === 'timed') moveToBed();
  };

  function canRestNow(alreadyWarned) {
    const place = deps.restPlace?.();
    if (!place) { overlay._allocatedBed = null; overlay._remainingHoursRented = -1; return true; }
    const d = canRest({ ...place, alreadyWarned });
    overlay._allocatedBed = (d.bedIndex ?? -1) >= 0 ? d.bedIndex : null;
    overlay._remainingHoursRented = d.hoursRented;
    if (d.crime) deps.commitCrime?.(d.crime, d.spawnGuards);
    if (d.allowed) return true;
    overlay._refusalLines = (d.line ? [d.line] : deps.endLines?.(d.textId ?? REST_TEXT.cityCampingIllegal)) ?? null;
    if (!overlay._refusalLines?.length) { close(); return false; }
    overlay.state = 'refused';
    render();
    return false;
  }
  function continueRest(which, alreadyWarned) {
    if (!alreadyWarned && illegalRestWarning() && deps.restPlace?.()?.inTownOutside) {
      overlay._pendingRest = which;
      overlay.state = 'confirm';
      render();
      return;
    }
    if (!canRestNow(alreadyWarned)) return;
    if (which === 'while') { overlay.state = 'hours'; overlay.mode = 'timed'; overlay._hoursValue = PROMPT_INITIAL; render(); }
    else { startFixed('full', 0); moveToBed(); }
  }

  function openAct() {
    if (act.meditate) { overlay.mode = 'act'; overlay.state = 'channel'; return; }
    overlay._loiterOffer = true;
    const place = deps.restPlace?.();
    if (place?.inTownOutside) { overlay._refusalLines = [REST_ACT_TEXT.inTown]; overlay.state = 'refused'; return; }
    if (!act.point) { overlay._refusalLines = [REST_ACT_TEXT.noPoint]; overlay.state = 'refused'; return; }
    if (!canRestNow(false)) return;
    overlay._loiterOffer = false;
    overlay.state = 'restChoice';
  }
  let _longRest = false;
  function beginChannel(long) {
    _longRest = long;
    moveToBed();
    overlay.mode = 'act';
    overlay.state = 'channel';
    overlay._actHealth = deps.vitals?.()?.health;
    deps.restChannelOpen?.();
    deps.camp?.open?.(long && !!act.night);
    render();
  }
  function restChoiceCard() {
    const c = el('div', 'card');
    c.append(el('h2', null, REST_ACT_TEXT.choose));
    const acts = el('div', 'acts selection-acts');
    const btn = (label, onClick) => { const b = el('button', 'act', label); b.onclick = onClick; acts.append(b); };
    btn(REST_ACT_TEXT.longChoice, () => beginChannel(true));
    btn(REST_ACT_TEXT.shortChoice, () => beginChannel(false));
    btn('Cancel', () => close());
    c.append(acts);
    return c;
  }
  function finishAct() {
    if (overlay._pendingEnemySpawn || deps.enemiesNearby?.()) {
      overlay._pendingEnemySpawn = false;
      deps.onEnemyBreak?.();
      overlay._end({ textId: REST_TEXT.enemiesNearby, enemyBroke: true, died: false });
      return;
    }
    const at = actAtChannelEnd(act, deps.restAct?.() ?? null, overlay._actHealth, deps.vitals?.()?.health);
    if (!at) { overlay._end({ textId: null, text: REST_ACT_TEXT.interrupted, enemyBroke: false, died: false }); return; }
    if (at.meditate) { overlay._end(deps.restMeditate?.() ?? { textId: REST_TEXT.wakeUp, enemyBroke: false, died: false }); return; }
    _actPlan = { ...at, night: _longRest && !!at.night };
    campStep();
  }
  let _actPlan = null, _campWho = null;
  function campStep() {
    const s = campNightStep(deps, _actPlan, overlay._remainingHoursRented);
    if (s.wait) {
      const fresh = overlay.state !== 'campWait' || _campWho !== s.wait;
      overlay.state = 'campWait';
      _campWho = s.wait;
      if (fresh) render();
      return;
    }
    overlay._end(s.r ?? { textId: REST_TEXT.wakeUp, enemyBroke: false, died: false });
  }
  function campWaitCard() {
    const c = el('div', 'card');
    c.append(el('h2', null, REST_ACT_TEXT.campWait(_campWho ?? t('rest.enhanced.partyMember', 'A party member'))));
    const acts = el('div', 'acts');
    const stop = el('button', 'act', t('rest.enhanced.stop', 'Stop'));
    stop.onclick = () => stopOrClose();
    acts.append(stop);
    c.append(acts);
    return c;
  }
  function channelCard() {
    const c = el('div', 'card');
    const where = act?.point?.where;
    c.append(el('h2', null, act?.meditate ? REST_ACT_TEXT.meditating : where ? REST_ACT_TEXT.channel(where) : REST_ACT_TEXT.channelBed));
    const meter = el('div', 'meter');
    const track = el('div', 'meter-track');
    const fill = el('div', 'meter-fill brass');
    track.append(fill);
    meter.append(track);
    c.append(meter);
    const acts = el('div', 'acts');
    const stop = el('button', 'act', t('rest.enhanced.stop', 'Stop'));
    stop.onclick = () => stopOrClose();
    if (!act?.meditate) {
      const loiter = el('button', 'act', t('rest.enhanced.loiterInstead', 'Loiter Instead'));
      loiter.onclick = () => toLoiter();
      acts.append(loiter);
    }
    acts.append(stop);
    c.append(acts);
    _actRefs = { fill };
    updateChannel();
    return c;
  }
  function updateChannel() {
    if (!_actRefs) return;
    const frac = Math.max(0, Math.min(1, _actT / (act?.channelSeconds || 1)));
    _actRefs.fill.style.width = `${Math.round(frac * 100)}%`;
  }

  function selectionCard() {
    const c = el('div', 'card');
    c.append(el('h2', null, t('rest.enhanced.title', 'Rest')));
    const acts = el('div', 'acts selection-acts');
    const btn = (label, onClick) => { const b = el('button', 'act', label); b.onclick = onClick; acts.append(b); };
    btn(t('rest.enhanced.restWhile', 'Rest for a While'), () => continueRest('while', false));
    btn(t('rest.enhanced.restHealed', 'Rest Until Healed'), () => continueRest('healed', false));
    btn('Loiter', () => { overlay.state = 'hours'; overlay.mode = 'loiter'; overlay._hoursValue = PROMPT_INITIAL; render(); });
    btn('Cancel', () => close());
    c.append(acts);
    return c;
  }

  function confirmCard() {
    const c = el('div', 'card');
    c.append(el('p', null, illegalRestWarningText()));
    const acts = el('div', 'acts');
    const yes = el('button', 'act', t('rest.enhanced.yes', 'Yes'));
    yes.onclick = () => { const which = overlay._pendingRest; overlay._pendingRest = null; continueRest(which, true); };
    const no = el('button', 'act', t('rest.enhanced.no', 'No'));
    no.onclick = () => { overlay._pendingRest = null; overlay.state = 'selection'; render(); };
    acts.append(yes, no);
    c.append(acts);
    return c;
  }

  function refusedCard() {
    const c = el('div', 'card');
    for (const line of overlay._refusalLines ?? []) c.append(el('p', null, line));
    const acts = el('div', 'acts');
    if (overlay._loiterOffer) {
      const loiter = el('button', 'act', t('rest.enhanced.loiter', 'Loiter'));
      loiter.onclick = () => toLoiter();
      acts.append(loiter);
    }
    const ok = el('button', 'act', overlay._loiterOffer ? t('rest.enhanced.cancel', 'Cancel') : 'OK');
    ok.onclick = () => close();
    acts.append(ok);
    c.append(acts);
    return c;
  }

  function hoursRefusedCard() {
    const c = el('div', 'card');
    for (const line of overlay._hoursLines ?? []) c.append(el('p', null, line));
    const acts = el('div', 'acts');
    const ok = el('button', 'act', 'OK');
    ok.onclick = () => { overlay._hoursLines = null; home(); };
    acts.append(ok);
    c.append(acts);
    return c;
  }

  function hoursCard() {
    const c = el('div', 'card');
    c.append(el('h2', null, overlay.mode === 'loiter' ? localizedText('loiterHowManyHours', 'Loiter how many hours?') : localizedText('restHowManyHours', 'Rest how many hours?')));
    const input = el('input', 'hours-field');
    input.type = 'number'; input.min = '1'; input.max = String(MAX_REST_HOURS);
    input.value = overlay._hoursValue;
    input.oninput = () => { overlay._hoursValue = input.value; };
    input.onkeydown = (e) => { if (e.key === 'Enter') startTimed(overlay.mode); };
    c.append(input);
    const acts = el('div', 'acts');
    const start = el('button', 'act', t('rest.enhanced.start', 'Start'));
    start.onclick = () => startTimed(overlay.mode);
    const back = el('button', 'act', t('rest.enhanced.back', 'Back'));
    back.onclick = () => home();
    acts.append(start, back);
    c.append(acts);
    requestAnimationFrame(() => input.focus());
    return c;
  }

  let _restingRefs = null;
  function restingCard() {
    const c = el('div', 'card');
    c.append(el('h2', null, MODE_LABEL[overlay.mode] ?? t('rest.enhanced.restingTitle', 'Resting')));
    const meter = el('div', 'meter');
    const k = el('div', 'meter-k'); k.append(el('span', null, overlay.mode === 'timed' ? t('rest.enhanced.hoursRemaining', 'Hours remaining') : t('rest.enhanced.timePassed', 'Time passed')));
    const v = el('span', 'meter-v');
    k.append(v);
    meter.append(k);
    const track = el('div', 'meter-track');
    const fill = el('div', 'meter-fill brass');
    track.append(fill);
    meter.append(track);
    c.append(meter);
    const vitalsLine = el('p', 'vitals-line');
    c.append(vitalsLine);
    const clockLine = el('p', 'clock-line');
    c.append(clockLine);
    const acts = el('div', 'acts');
    const stop = el('button', 'act', t('rest.enhanced.stop', 'Stop'));
    stop.onclick = () => stopOrClose();
    acts.append(stop);
    _restingRefs = { hourLabel: v, fill, vitalsLine, clockLine };
    updateRestingDisplay();
    c.append(acts);
    return c;
  }

  function updateRestingDisplay() {
    if (!_restingRefs) return;
    const s = overlay.session;
    const total = Math.max(1, (s?.totalHours ?? 0) + (s?.hoursRemaining ?? 0));
    const done = overlay.mode === 'loiter' ? (s?.totalHours ?? 0) : total - (s?.hoursRemaining ?? 0);
    const vit = deps.vitals?.();
    _restingRefs.hourLabel.textContent = overlay.mode === 'timed' ? `${s?.hoursRemaining ?? 0}h` : `${s?.totalHours ?? 0}h`;
    const frac = overlay.mode === 'full' ? ((vit?.maxHealth ?? 0) > 0 ? (vit.health ?? 0) / vit.maxHealth : 0) : done / total;
    _restingRefs.fill.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
    _restingRefs.vitalsLine.textContent = vit ? `Health ${vit.health}/${vit.maxHealth}  Fatigue ${vit.fatigue}  Magicka ${vit.magicka}` : '';
    if (vit && isEnhancedPlus()) _restingRefs.vitalsLine.replaceChildren(...plusVitals(vit));
    const wm = deps.sharedMinutes?.();
    _restingRefs.clockLine.textContent = Number.isFinite(wm) ? restClockLine(wm, { loiter: overlay.mode === 'loiter' }) : '';
  }

  function plusVitals(vit) {
    return [['Health', `${vit.health}/${vit.maxHealth}`], ['Fatigue', vit.fatigue], ['Magicka', vit.magicka]].map(([k, v]) => {
      const b = el('span', 'rv');
      b.append(el('span', 'rv-k', k), el('span', 'rv-v', String(v)));
      return b;
    });
  }

  function endedCard() {
    const c = el('div', 'card wake');
    for (const line of overlay._endLines ?? []) c.append(el('p', null, line));
    const acts = el('div', 'acts');
    const ok = el('button', 'act', 'OK');
    ok.onclick = () => stopOrClose();
    acts.append(ok);
    c.append(acts);
    return c;
  }

  function render() {
    if (!host) return;
    host.innerHTML = '';
    const shell = el('div', 'px-home px-over rest-shell');
    const win = el('div', 'px-win rest-win');
    for (const cd of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${cd}`));
    const body = el('div', 'px-body');
    body.append(
      overlay.state === 'selection' ? selectionCard()
        : overlay.state === 'hours' ? hoursCard()
          : overlay.state === 'confirm' ? confirmCard()
            : overlay.state === 'refused' ? refusedCard()
              : overlay.state === 'hoursRefused' ? hoursRefusedCard()
              : overlay.state === 'resting' ? restingCard()
                : overlay.state === 'restChoice' ? restChoiceCard()
                : overlay.state === 'channel' ? channelCard()
                : overlay.state === 'campWait' ? campWaitCard()
                : endedCard(),
    );
    win.append(body);
    shell.append(win);
    host.append(shell);
  }

  let host = hostEl;
  let fired = false;
  let lockHandler = null;
  const close = () => {
    if (fired) return;
    fired = true;
    overlay.done = true;
    deps.setResting?.(false);
    deps.setLoitering?.(false);
    if (lockHandler && typeof document !== 'undefined') document.removeEventListener('pointerlockchange', lockHandler);
    host?.remove();
    host = null;
    deps.updateNpcPresence?.();
    deps.onClose?.();
    overlay.dispose?.();
  };

  if (act) openAct();
  render();
  releaseLock();
  lockHandler = releaseLock;
  if (typeof document !== 'undefined') document.addEventListener('pointerlockchange', lockHandler);
  const stopOrClose = () => {
    if (overlay.state === 'resting') { deps.onManualStop?.(); if (overlay.session) overlay._end(overlay.session.endEarly()); return true; }
    if (overlay.state === 'channel') { if (act?.meditate) deps.snuffCandle?.(); close(); return true; }
    if (overlay.state === 'ended') { close(); deps.onRestFinished?.(); return true; }
    if (overlay.state === 'confirm') return false;
    close();
    return true;
  };
  overlay.stopOrClose = stopOrClose;
  const restKey = () => { try { return getBinding(bindings(), 'Rest') ?? null; } catch { return null; } };
  overlay.input = (action, e = null) => {
    if (action === 'back') { stopOrClose(); return; }
    const key = restKey();
    if (key && normalizeCode(action, e) === key) stopOrClose();
  };
  overlay.click = () => { };
  overlay.wheel = () => {};
  overlay.hover = () => {};
  overlay.draw = () => { };
  overlay.tick = (dt) => {
    if (overlay.state === 'channel') { _actT += dt; if (channelBroken(act, overlay._pendingEnemySpawn, () => deps.enemiesNearby?.(), overlay._actHealth, deps.vitals?.()?.health, () => deps.restAct?.() ?? null)) finishAct(); else { overlay._actHealth = channelHealTick(act, deps, _actT, overlay._actHealth); if (_actT >= act.channelSeconds) finishAct(); else updateChannel(); } return; }
    if (overlay.state === 'campWait') { if (channelBroken(act, overlay._pendingEnemySpawn, () => deps.enemiesNearby?.(), overlay._actHealth, deps.vitals?.()?.health, () => deps.restAct?.() ?? null)) finishAct(); else campStep(); return; }
    if (overlay.state !== 'resting' || !overlay.session) return;
    const r = overlay.session.tick(dt);
    if (r) { overlay._end(r); return; }
    updateRestingDisplay();
  };
  overlay.dispose = () => close();
  return overlay;
}

export function openEnhancedRest(deps, ignoreAllocatedBed = false) {
  const host = document.createElement('div');
  host.id = 'enhanced-rest';
  host.style.cssText = 'position:fixed;inset:0;z-index:13;background:transparent;overflow:hidden';
  document.body.append(host);
  return mountEnhancedRest(host, deps, ignoreAllocatedBed);
}
