// The speaker's stage: when a person opens a window (talk, a shop, a guild, the bank, the tavern...), their figure stands
// large in a column on the left and the window docks to the right of it, instead of a box over the middle of the world.
// One rule for every such window: a host that covers the screen (position: fixed; inset: 0, as every door mounts its
// window) is moved right of the column, and so is each full-screen shell inside it. Phone-sized screens keep the
// centred windows and no figure.
import { textureReplacementBytes, hasTextureReplacement, preloadTextureRecord, decodedTextureTopDown, textureTierEpoch } from '../render/textureReplacement.js';
import { classicRecordRgba } from '../formats/derivedTexture.js';

export const STAGE_ID = 'speaker-stage';
const STYLE_ID = 'speaker-stage-style';
const DOCKED = 'speakerDocked';
const POLL_MS = 200;
// A person's window may open a moment after the click (a faction file loading): the stage waits this long for it.
const OPEN_GRACE_MS = 5000;
// Between two windows of the same conversation (talk, then the shop it opens), the stage stays up this long.
const GAP_MS = 450;
const MIN_WIDTH = 1000;
// The player's own windows: one of these opening ends the conversation's stage.
const OWN_WINDOWS = ['enhanced-pause', 'enhanced-sheetpage', 'enhanced-inventory', 'enhanced-spellbook', 'enhanced-chronicle',
  'enhanced-travelmap', 'enhanced-menu', 'enhanced-rest'];
const NOT_WINDOWS = /hud|notice|hitnums|hb-drop|dfchat|tooltip|toast|speaker-stage/i;
export const PERSON_IDLE_FACING = Object.freeze({ person: 5, guard: 15 });

const STAGE_CSS = `
:root { --speaker-col: clamp(260px, 30vw, 560px); }
#${STAGE_ID} { position: fixed; left: 0; top: 0; bottom: 0; width: var(--speaker-col); z-index: 12; pointer-events: none;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding: 0 0 6vh; box-sizing: border-box;
  background: linear-gradient(90deg, rgba(8,6,4,0.78) 0%, rgba(8,6,4,0.55) 70%, rgba(8,6,4,0.2) 100%);
  animation: speaker-in 220ms ease-out both; }
#${STAGE_ID}[hidden] { display: none; }
#${STAGE_ID} .ss-figure { position: relative; flex: 0 1 auto; min-height: 0; height: min(68vh, 760px); width: 100%;
  display: flex; align-items: flex-end; justify-content: center; }
#${STAGE_ID} .ss-figure::after { content: ''; position: absolute; left: 22%; right: 22%; bottom: -10px; height: 22px; border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0,0,0,0.6), rgba(0,0,0,0)); z-index: -1; }
#${STAGE_ID} .ss-figure img { height: 100%; width: auto; max-width: 92%; object-fit: contain; object-position: bottom;
  image-rendering: pixelated; filter: drop-shadow(0 0 18px rgba(0,0,0,0.55)); }
#${STAGE_ID} .ss-figure img.flip { transform: scaleX(-1); }
#${STAGE_ID} .ss-name { margin-top: 18px; padding: 6px 22px 7px; max-width: 90%; text-align: center; font-size: 22px; line-height: 1.2;
  letter-spacing: 0.04em; color: #f4e04c; text-shadow: 1px 1px 0 #3a2400, 2px 2px 0 rgba(58,36,0,0.35);
  background: rgba(20,12,6,0.82); border-top: 2px solid #8e6a2e; border-bottom: 2px solid #3a2414; box-shadow: 0 4px 10px rgba(0,0,0,0.5);
  overflow-wrap: anywhere; }
#${STAGE_ID} .ss-name:empty { display: none; }
:root[data-plus-dress="grimoire"] #${STAGE_ID} .ss-name { color: #2b1a0c; text-shadow: 0 1px 0 rgba(255,240,205,0.4);
  background: #cca568; border: 2px solid #140b04; box-shadow: 0 0 0 2px #3a2414, 2px 3px 0 rgba(0,0,0,0.45); }
:root[data-speaker] [data-speaker-docked] { left: var(--speaker-col) !important; width: auto !important; right: 0 !important; }
@keyframes speaker-in { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { #${STAGE_ID} { animation: none; } }
@media (max-width: ${MIN_WIDTH - 1}px) { #${STAGE_ID} { display: none !important; } :root[data-speaker] [data-speaker-docked] { left: 0 !important; } }
`;

let _art = null;
let _talk = null;
let _timer = null;
let _token = 0;
/** @type {MutationObserver | null} */ let _watch = null;

/** The world's texture source, for the classic figures: { getTexture(archive), palette }. */
export function configureSpeakerArt(art) { _art = art; }

/** The figure a street person stands in when they stop to talk (the idle record, facing you). */
export const personSpeaker = (person) => (person?.archive == null ? null : {
  name: person.nameNPC ?? '', archive: person.archive, record: person.guard ? PERSON_IDLE_FACING.guard : PERSON_IDLE_FACING.person,
});

/**
 * The picture a building's person stands in: the one a mod's Flat Replacer (Weeberfall) dressed them in when it did
 * (`pn.flatSwap`, the picture scenes/flatReplacerStand.js draws in the room), else their own billboard.
 * @param {any} pn @param {any} d staticNpcData's answer
 */
export const speakerPictureOf = (pn, d) => (pn?.flatSwap?.replaceArchive > 0
  ? { archive: pn.flatSwap.replaceArchive, record: pn.flatSwap.replaceRecord }
  : { archive: d.billboardArchiveIndex, record: d.billboardRecordIndex });

/** A person was clicked: their figure stands beside the window they open. Nothing shows if no window opens. */
export function showSpeaker(speaker, doc = globalThis.document) {
  if (!doc?.body || !speaker || !Number.isFinite(speaker.archive) || !Number.isFinite(speaker.record)) return false;
  const token = ++_token;
  _talk = { token, name: String(speaker.name ?? ''), startedAt: Date.now(), seenAt: 0, url: null, flip: !!speaker.flip, doc };
  figureUrl(speaker.archive, speaker.record, speaker.frame ?? 0).then((url) => {
    if (_talk?.token !== token) return;
    _talk.url = url;
    paint();
  }).catch(() => {});
  if (!_timer) _timer = setInterval(tick, POLL_MS);
  watch(doc);
  tick();
  return true;
}

// A window that draws itself again (a shop after each move or sale empties its host and builds a new full-screen shell)
// is docked as soon as the new shell is in the page, before it is painted, not at the next poll: else it shows in the
// middle for a moment and jumps back right.
function watch(doc) {
  const MO = doc.defaultView?.MutationObserver;
  if (_watch || typeof MO !== 'function') return;
  _watch = new MO((records) => {
    if (!_talk?.seenAt || _talk.doc !== doc) return;
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.parentNode === doc.body || n.parentElement?.closest?.('[data-speaker-docked]')) { tick(); return; }
      }
    }
  });
  _watch.observe(doc.body, { childList: true, subtree: true });
}

export function endSpeaker(doc = _talk?.doc ?? globalThis.document) {
  _token++;
  if (_timer) { clearInterval(_timer); _timer = null; }
  _watch?.disconnect(); _watch = null;
  _talk = null;
  doc?.getElementById?.(STAGE_ID)?.remove();
  if (doc?.documentElement?.dataset) delete doc.documentElement.dataset.speaker;
  for (const n of doc?.querySelectorAll?.('[data-speaker-docked]') ?? []) delete n.dataset[DOCKED];
}

export const speakerShown = () => !!_talk;

function covers(n, view) {
  const r = n.getBoundingClientRect();
  return r.width >= view.w * 0.9 && r.height >= view.h * 0.9;
}

/** The screen-covering hosts of the windows open now, or null when one of the player's own windows is up. */
export function openWindowHosts(doc) {
  const view = { w: doc.defaultView?.innerWidth ?? 0, h: doc.defaultView?.innerHeight ?? 0 };
  const hosts = [];
  for (const n of doc.body.children) {
    if (n.tagName !== 'DIV' || n.id === STAGE_ID || NOT_WINDOWS.test(`${n.id} ${n.className}`)) continue;
    const cs = doc.defaultView.getComputedStyle(n);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
    // A docked host no longer covers the screen (it starts at the column): its mark keeps it counted.
    if (!covers(n, view) && n.dataset[DOCKED] == null) continue;
    if (!n.querySelector('.px-win, .port-win, .talk-panel, .card, section, button')) continue;
    if (OWN_WINDOWS.includes(n.id)) return null;
    hosts.push(n);
  }
  return hosts;
}

function dock(doc, host) {
  host.dataset[DOCKED] = '';
  // A window's own full-screen shell is fixed to the screen, not to its host: it moves with the host.
  const view = { w: doc.defaultView.innerWidth, h: doc.defaultView.innerHeight };
  const walk = (n, depth) => {
    for (const c of n.children) {
      if (depth > 3) return;
      const cs = doc.defaultView.getComputedStyle(c);
      if (cs.position === 'fixed' && (c.dataset[DOCKED] != null || covers(c, view))) c.dataset[DOCKED] = '';
      walk(c, depth + 1);
    }
  };
  walk(host, 0);
}

function tick() {
  const t = _talk;
  if (!t) return;
  const doc = t.doc;
  if (!doc.body?.isConnected) { endSpeaker(doc); return; }
  const hosts = openWindowHosts(doc);
  if (hosts === null) { endSpeaker(doc); return; }
  const now = Date.now();
  if (hosts.length) {
    t.seenAt = now;
    for (const h of hosts) dock(doc, h);
    paint();
    return;
  }
  if (t.seenAt ? now - t.seenAt > GAP_MS : now - t.startedAt > OPEN_GRACE_MS) endSpeaker(doc);
  else hideStage(doc);
}

function hideStage(doc) {
  const st = doc.getElementById(STAGE_ID);
  if (st) st.hidden = true;
  if (doc.documentElement?.dataset) delete doc.documentElement.dataset.speaker;
}

function paint() {
  const t = _talk;
  if (!t?.seenAt || !t.url) return;
  const doc = t.doc;
  if ((doc.defaultView?.innerWidth ?? 0) < MIN_WIDTH) return;
  if (!doc.getElementById(STYLE_ID)) {
    const st = doc.createElement('style'); st.id = STYLE_ID; st.textContent = STAGE_CSS; doc.head.append(st);
  }
  let stage = doc.getElementById(STAGE_ID);
  if (!stage) {
    stage = doc.createElement('div');
    stage.id = STAGE_ID;
    stage.setAttribute('aria-hidden', 'true');
    const fig = doc.createElement('div'); fig.className = 'ss-figure';
    const img = doc.createElement('img'); img.alt = ''; img.draggable = false;
    fig.append(img);
    const name = doc.createElement('div'); name.className = 'ss-name';
    stage.append(fig, name);
    doc.body.append(stage);
  }
  const img = stage.querySelector('img');
  if (img.getAttribute('src') !== t.url) img.src = t.url;
  img.classList.toggle('flip', t.flip);
  stage.querySelector('.ss-name').textContent = t.name;
  stage.hidden = false;
  doc.documentElement.dataset.speaker = '';
}

const _figures = new Map();
const rgbaUrl = (width, height, rgba) => {
  const c = globalThis.document.createElement('canvas');
  c.width = width; c.height = height;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return c.toDataURL('image/png');
};
/** A mod's picture for the record: a loose PNG's own bytes, else the decoded picture of any other source (an attached
 *  mod pack such as Weeberfall, a vendored or derived texture), as the world draws it. */
async function modFigureUrl(archive, record, frame) {
  if (!hasTextureReplacement(archive, record, frame)) return null;
  const bytes = await textureReplacementBytes(archive, record, frame).catch(() => null);
  if (bytes) return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
  await preloadTextureRecord(archive, record, frame).catch(() => null);
  const pic = decodedTextureTopDown(archive, record, frame);
  return pic?.width ? rgbaUrl(pic.width, pic.height, pic.rgba) : null;
}
/** The figure's picture: a mod's replacement first, else the game's own record in the world's palette. */
function figureUrl(archive, record, frame) {
  // Keyed by the texture tiers too: a mod attached, removed or switched off after a talk draws the new picture.
  const key = `${archive}_${record}-${frame}@${textureTierEpoch()}`;
  if (!_figures.has(key)) {
    _figures.set(key, (async () => {
      const mod = await modFigureUrl(archive, record, frame).catch(() => null);
      if (mod) return mod;
      const tex = await _art?.getTexture?.(archive);
      if (!tex || !(record < (tex.recordCount ?? Infinity))) return null;
      const bm = tex.getDFBitmap?.(record, frame);
      if (!bm?.width || !_art?.palette) return null;
      const pic = classicRecordRgba(bm, _art.palette);
      return rgbaUrl(pic.width, pic.height, pic.data);
    })().then((url) => { if (!url) _figures.delete(key); return url; }, () => { _figures.delete(key); return null; }));
  }
  return _figures.get(key);
}
