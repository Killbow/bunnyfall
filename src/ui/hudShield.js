// @ts-check
// The purple Shield bar over the health bar. Spell shields drain first and pass overflow on, so they show as one stack.
// An ability shield shows only when no spell shield is active, and the other tier follows as "+N". Points are the
// damage a shield still takes, soak mods included (shieldAbsorbsLeft).
import { stepGhost, chunkFrame } from './barLoss.js';
import { shieldAbsorbsLeft } from '../characters/playerEntity.js';

export const SHIELD_CHUNK_MIN_LOSS = 1.5;
export const SHIELD_LAPSE_MS = 320;
export const SHIELD_SHARDS = 6;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const liveShield = (a) => !!a && typeof a === 'object' && a.kind === 'shield' && !a.ended && isNum(a.shieldRemaining) && a.shieldRemaining > 0;
const passesLeft = (a) => (a.heldItem || a.permanent || !isNum(a.roundsRemaining) ? null : a.roundsRemaining + 1);

function tierOf(entity, entries, absorbs) {
  if (!entries.length) return null;
  let remaining = 0, starting = 0, rounds = null;
  for (const a of entries) {
    const left = absorbs(entity, a);
    const k = a.shieldRemaining > 0 ? left / a.shieldRemaining : 1;
    remaining += left;
    starting += Math.max(left, isNum(a.startingShield) && a.startingShield > 0 ? a.startingShield * k : left);
    const r = passesLeft(a);
    if (r !== null) rounds = rounds === null ? r : Math.min(rounds, r);
  }
  return { entries, remaining, starting, rounds };
}

export function shieldTiers(entity, absorbs = shieldAbsorbsLeft) {
  const spell = [], ability = [];
  for (const a of Array.isArray(entity?.activeEffects) ? entity.activeEffects : []) {
    if (!liveShield(a)) continue;
    (a.abilityPool != null ? ability : spell).push(a);
  }
  return { spell: tierOf(entity, spell, absorbs), ability: tierOf(entity, ability, absorbs) };
}

export function shieldView(entity, absorbs = shieldAbsorbsLeft) {
  const { spell, ability } = shieldTiers(entity, absorbs);
  const shown = spell ?? ability;
  if (!shown) return null;
  return {
    tier: spell ? 'spell' : 'ability', entries: shown.entries, remaining: shown.remaining, starting: shown.starting,
    extra: spell && ability ? ability.remaining : 0, rounds: shown.rounds,
  };
}

const ENDING_RANK = Object.freeze({ lapse: 1, dispel: 2, break: 3 });
export function shieldEnding(entries, list) {
  const present = new Set(Array.isArray(list) ? list : []);
  let reason = 'lapse';
  for (const a of entries ?? []) {
    let why;
    if (!(isNum(a.shieldRemaining) && a.shieldRemaining > 0)) why = 'break';
    else why = isNum(a.roundsRemaining) && a.roundsRemaining > 0 && (a.ended || !present.has(a)) ? 'dispel' : 'lapse';
    if (ENDING_RANK[why] > ENDING_RANK[reason]) reason = why;
  }
  return reason;
}

export const shieldText = (remaining, extra = 0) => {
  const r = Math.ceil(Math.max(0, remaining));
  return extra > 0 ? `${r} +${Math.ceil(extra)}` : String(r);
};

export function shieldTime(seconds) {
  if (!isNum(seconds) || seconds < 0) return '';
  if (seconds < 100) return `${Math.max(1, Math.ceil(seconds))}s`;
  return `${Math.ceil(seconds / 60)}m`;
}

export const shieldSecondsLeft = (rounds, rps, sinceMs = 0) => (
  isNum(rounds) && isNum(rps) && rps > 0 ? Math.max(0, rounds / rps - Math.max(0, sinceMs) / 1000) : null);

const reducedMotion = (doc) => { try { return !!doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches; } catch { return false; } };
const pctCss = (p) => `${Math.max(0, Math.min(100, p)).toFixed(1)}%`;

export function createShieldBar(doc, track, label) {
  const el = (tag, cls, text = '') => { const n = doc.createElement(tag); n.className = cls; if (text) n.textContent = text; return n; };
  const root = el('div', 'hud-shield');
  root.setAttribute('aria-hidden', 'true');
  const fill = el('i', 'hud-sfill'), ghost = el('i', 'hud-sghost');
  const chunks = [el('i', 'hud-schunk'), el('i', 'hud-schunk')];
  const word = el('span', 'hud-slabel', label), time = el('span', 'hud-stime off'), num = el('span', 'hud-snum');
  for (const c of chunks) {
    c.addEventListener?.('animationend', (e) => { if (String(e?.animationName ?? '').startsWith('hud-schunk-r')) c.className = 'hud-schunk'; });
  }
  root.append(ghost, fill, ...chunks, word, time, num);
  track.append(root);
  const st = { mode: /** @type {null|'shield'|'lapse'} */ (null), ghost: null, chunkN: -1, cap: 0, prev: null, lapseAt: 0, was: {} };
  const put = (node, key, prop, v) => {
    if (st.was[key] === v) return;
    st.was[key] = v;
    if (prop === 'text') node.textContent = v; else if (prop === 'class') node.className = v; else node.style.width = v;
  };
  const classes = (on, lapse) => put(root, 'root', 'class', `hud-shield${on ? ' on' : ''}${lapse ? ' lapse' : ''}`);
  function clearShards() {
    for (const n of [...(track.children ?? [])]) {
      if (n?.className === 'hud-shatter') { try { n.remove(); } catch { } }
    }
  }
  function stow(clearShatter = false) {
    for (const c of chunks) if (c.className !== 'hud-schunk') c.className = 'hud-schunk';
    if (clearShatter) clearShards();
  }
  function resetBar() { classes(false, false); stow(); st.mode = null; st.ghost = null; st.cap = 0; st.prev = null; }
  function hide() { resetBar(); clearShards(); }
  function shatter(pct) {
    if (reducedMotion(doc)) return;
    const layer = el('div', 'hud-shatter');
    layer.setAttribute('aria-hidden', 'true');
    const shards = el('span', 'hud-shards');
    shards.style.width = pctCss(pct);
    let lastShard = null;
    for (let i = 0; i < SHIELD_SHARDS; i++) { lastShard = el('i', ''); shards.append(lastShard); }
    layer.append(shards);
    track.append(layer);
    lastShard?.addEventListener?.('animationend', () => { try { layer.remove(); } catch { } });
  }
  return {
    on: () => st.mode === 'shield' || st.mode === 'lapse',
    hide,
    stow,
    draw(view, list, now, dt, rps = null, sinceRoundMs = 0) {
      if (view && view.remaining > 0) {
        if (st.mode !== 'shield') { st.ghost = null; st.cap = 0; }
        // A recast or a new tier keeps the bar's full at the most the stack has held, while shrinking after a lapse/dispel.
        const switched = st.prev && st.prev.tier !== view.tier;
        if (switched && shieldEnding(st.prev.entries, list) === 'break') { shatter(st.prev.pct); st.ghost = null; st.cap = 0; }
        else if (st.prev) {
          const cur = new Set(view.entries);
          const dropped = st.prev.entries.filter((a) => !cur.has(a));
          if (dropped.length && shieldEnding(dropped, list) !== 'break') {
            st.cap = Math.min(st.cap, view.starting);
            st.ghost = null;
          }
        }
        st.cap = Math.max(st.cap, view.starting, view.remaining);
        const pct = (view.remaining / st.cap) * 100;
        classes(true, false);
        const before = st.ghost;
        const g = stepGhost(before, pct, dt);
        st.ghost = g;
        put(fill, 'fill', 'width', pctCss(pct));
        put(ghost, 'ghost', 'width', pctCss(g.at));
        put(num, 'num', 'text', shieldText(view.remaining, view.extra));
        const t = shieldTime(shieldSecondsLeft(view.rounds, rps, sinceRoundMs));
        put(time, 'time', 'text', t);
        put(time, 'timeOn', 'class', t ? 'hud-stime' : 'hud-stime off');
        if (before && before.pct - g.pct >= SHIELD_CHUNK_MIN_LOSS) {
          const { index, cls } = chunkFrame((st.chunkN += 1));
          const c = chunks[index];
          c.style.left = `${g.pct.toFixed(1)}%`;
          c.style.width = `${(before.pct - g.pct).toFixed(1)}%`;
          c.className = `hud-schunk ${cls}`;
        }
        st.mode = 'shield';
        st.prev = { tier: view.tier, entries: view.entries, pct };
      } else if (st.prev) {
        const how = shieldEnding(st.prev.entries, list);
        const { pct } = st.prev;
        st.prev = null;
        if (how === 'break') { resetBar(); shatter(pct); }
        else { st.mode = 'lapse'; st.lapseAt = now; classes(true, true); stow(); }
      } else if (st.mode === 'lapse') {
        if (now - st.lapseAt >= SHIELD_LAPSE_MS) hide();
      } else if (st.mode) hide();
    },
  };
}
