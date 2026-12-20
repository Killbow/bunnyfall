import { CifRciFile } from '../formats/cifRciFile.js';
import { raceArt } from '../characters/races.js';
import { classicFaceRecord } from '../characters/roxArgonians.js';
import { bitmapToColor32 } from '../formats/color32Order.js';
import { isTouchDevice } from './touch.js';
import { t } from './textManager.js';
import { PARTY_GREEN_CSS, lastOnlineText } from '../net/social.js';
import { PARTY_MAX } from '../net/wire.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS, PIXEL_TEXT_SHADOW } from './pixelifyFive.js';
import { partyFxKey, partyFxAbbrev, partyHealOf } from '../net/partyBuffs.js';
import { portraitRenderer } from '../render/portraitRenderer.js';
import { spellIconUrl } from './enhancedArt.js';

export const PARTY_STYLE_ID = 'dagger-party-style';

export const LEADER_MARK = '★';
export const VITALS_BLANK = '- / -';
export const FACE_BLANK_MARK = '?';
export const FACE_BOX_W = 32;
export const FACE_BOX_H = 34;

export const PARTY_CSS = `
${PIXELIFY_FIVE_FACE}
/* AUDIT SOC C6: 92, NOT 40. The FPS read-out is the other thing in this corner (ui/fpsCounter.js: top 8, z 9) and
   it is FOUR LINES tall with the renderer's counts on - measured at 76px in Chromium, bottom edge 84 - so a HUD at
   40 put its first card's portrait straight through the middle of it. 92 clears the read-out with eight pixels to
   spare; the touch value stays 76, which is the number that clears the touch layer's own top-right buttons. */
/* GUIDE4: ...and it steps under the quest tracker's card, which stands on the same line (ui/quest/questTracker.js publishes
   its height as --dfquest-h, 0 with no card), so the two never cover each other. */
.dfparty { position: fixed; right: calc(8px + env(safe-area-inset-right, 0px)); top: calc(92px + var(--dfquest-h, 0px) + env(safe-area-inset-top, 0px));
  width: 200px; max-width: calc(100vw - 16px); z-index: 5; pointer-events: none;
  /* AUDIT GUIDE U17: stepped under the card, a full party is cut at the window's foot - never pushed off it */
  max-height: calc(100dvh - 100px - var(--dfquest-h, 0px) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); overflow: hidden;
  display: flex; flex-direction: column; gap: 3px;
  ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text));
  -webkit-user-select: none; user-select: none; }
/* below the touch layer's own top-right row of buttons (ui/touch/touch.js: top 16, 44 tall) */
.dfparty.touch { top: calc(76px + var(--dfquest-h, 0px) + env(safe-area-inset-top, 0px)); }
/* AUDIT SOC C7: A PHONE HAS NO TOP-RIGHT CORNER TO SPARE. At 430x860 with the touch skin the HUD covered most of every
   chat peek line and the open friends panel under it besides. Narrower AND out of that corner: the HUD drops to the
   bottom right, above the touch layer's own jump and sheathe column (ui/touch/touch.js: bottom 16, 48 tall, so 76 clears
   them), where nothing is written and the finger never goes (the HUD takes no pointer). */
@media (max-width: 560px) {
  .dfparty, .dfparty.touch { width: 180px; top: auto; bottom: calc(76px + env(safe-area-inset-bottom, 0px)); }
}
/* AUDIT PARTY8: A PHONE HELD SIDEWAYS is wider than 560 and shorter than the stack - seven rows from top 76 ran to
   438 on a 430-tall screen, over the touch layer's jump and sheathe row (bottom 16, 48 tall). Capped so the bottom
   clears that row by the same 76 the portrait rule keeps; what does not fit is cut, never drawn over the buttons. */
@media (max-height: 560px) and (min-width: 561px) {
  .dfparty.touch { max-height: calc(100dvh - 152px - var(--dfquest-h, 0px) - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); overflow: hidden; }
}
/* AUDIT PRE-MERGE 1003 U4: A BOUT'S VERSUS BAR (ui/arena/arenaHud.js, 560 wide, centred under the compass) reaches this corner on
   a screen under 980 - its half and this list's 208 from the edge - and stood on the list there; the list steps aside
   while the bar stands, as the quest card does. A phone's list is at the foot (above), clear of it. */
@media (min-width: 561px) and (max-width: 980px) { body:has(.arena-hud.on) .dfparty { visibility: hidden; } }
.dfparty-title { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; text-align: right;
  color: var(--dim, var(--ui-text-dim)); text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.dfparty-count { margin-left: 6px; letter-spacing: 0; color: var(--bone, var(--ui-text)); font-variant-numeric: lining-nums tabular-nums; }
/* AUDIT WK-U6: MY COMPANIONS ARE NEVER THE FIRST CUT. Under the height cap (a phone held sideways, a short window under
   the quest card) the panel cuts at its foot what does not fit, and my companions' cards stood last - a full party cut
   them whole, every time. They stand in a list of their own after the seats', never shrunk; the seats' list shrinks
   instead and is cut at its own foot, the order kept. Being cut, it reaches up into the title's line by as much as it
   is drawn back, so a heal's "+N" rising off the first seat (.dfparty-heal, 12px over its card) is not cut with it. */
.dfparty-list { display: flex; flex-direction: column; gap: 3px; min-height: 0; overflow: hidden; padding-top: 14px; margin-top: -14px; }
.dfparty-mates { display: flex; flex-direction: column; gap: 3px; flex: none; }
.dfparty-list:empty, .dfparty-mates:empty { display: none; }
/* PARTY8-B: QUIET ROWS - no plate behind a card (no border, no fill, no blur: seven boxed cards were fourteen edges
   over the world). A row is a portrait, a name and thin lines under it; the text carries the HUD's hard shadow. */
.dfparty-card { position: relative; display: flex; gap: 6px; padding: 3px 0; }   /* relative: PARTY-BUFFS' heal floats off it */
/* away: the whole card goes quiet - the portrait too, so a grey face is never mistaken for a live one */
.dfparty-card.away { opacity: .46; filter: grayscale(1); }
.dfparty-card.mate .dfparty-thin { display: none; }   /* COMPANION-KIT: the crew carry no stamina or magicka */
.dfparty-face { flex: none; box-sizing: content-box; width: ${FACE_BOX_W}px; height: ${FACE_BOX_H}px; overflow: hidden;   /* AUDIT PARTY8: the sheet's border-box took the 1px border out of the plate and squashed a 31-wide head */
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(180deg, #232830, #14171b); border: 1px solid var(--iron, var(--ui-line));
  box-shadow: 2px 2px 0 rgba(0,0,0,0.6); }
.dfparty-facepix { display: none; max-width: 100%; max-height: 100%; image-rendering: pixelated; }
.dfparty-face.has .dfparty-facepix { display: block; }
.dfparty-face.has .dfparty-facemark { display: none; }
.dfparty-facemark { font-size: 13px; font-weight: 600; color: var(--dim, var(--ui-text-dim)); opacity: .45; }
/* AUDIT WK-U4: A COMPANION'S LETTER IS HIS ROLE, WRITTEN - not the hole a face is still on its way to, which the dim
   mark at .45 is (1.9:1 on the plate). In the name's own bone, whole (11.7:1 on the plate's lighter stop); his role
   line under the bar is a member's place line, at its weight (it was dimmed again, 2.5:1 over snow). The mark is the
   plate's, read by nobody: the card's name says who he is (aria-hidden on the node). */
.dfparty-card.mate .dfparty-facemark { opacity: 1; color: var(--bone, var(--ui-text)); }
.dfparty-body { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; gap: 3px; }
.dfparty-head { display: flex; align-items: baseline; gap: 4px; min-width: 0; text-shadow: 2px 2px 0 rgba(0,0,0,0.85); }
.dfparty-name { min-width: 0; flex: 0 1 auto; font-weight: 600; font-size: var(--ui-fs-xs, 12px); line-height: 1.2;
  color: ${PARTY_GREEN_CSS}; letter-spacing: 0;   /* AUDIT FONT3 L7: a long name loses no more of itself to the tracking */ overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfparty-lead { flex: none; font-size: 11px; line-height: 1; color: var(--brass, var(--ui-accent)); }
.dfparty-lead.off { display: none; }
/* the health digits, at the row's right edge: drawn ONLY while the seat is under half health (.low), in the
   health's own red - a healthy party is names and bars and nothing else. The node is written for every pose. */
.dfparty-hp { margin-left: auto; flex: none; font-size: 11px; line-height: 1.2; color: #e2554c; font-variant-numeric: lining-nums tabular-nums; }
.dfparty-hp.off { display: none; }
.dfparty-hp.blank { color: var(--dim, var(--ui-text-dim)); }   /* AUDIT PARTY8: a seat with no pose yet - dashes, dim */
/* the health is the one real bar; stamina and magicka are two hairlines under it, side by side - their shape, not
   their weight. The tracks are square-cornered and black, the enhanced HUD's own. */
.dfparty-bars { display: flex; flex-direction: column; gap: 3px; }
.dfparty-vital { display: flex; align-items: center; }
.dfparty-track { flex: 1; min-width: 0; height: 5px; overflow: hidden;
  background: rgba(0, 0, 0, .65); box-shadow: 0 0 0 1px rgba(0, 0, 0, .5); }
.dfparty-thin { display: flex; gap: 3px; }
.dfparty-thin .dfparty-vital { flex: 1; min-width: 0; }
.dfparty-thin .dfparty-track { height: 2px; }
.dfparty-fill { height: 100%; width: 0%; }
/* the skin's own hues - the blood red, a moss green, a dusk blue - not the web's primaries */
.dfparty-vital.health .dfparty-fill { background: linear-gradient(180deg, #d9463c, #7d1b15); }
.dfparty-vital.fatigue .dfparty-fill { background: linear-gradient(180deg, #4faa58, #2d6b34); }
.dfparty-vital.magicka .dfparty-fill { background: linear-gradient(180deg, #5d74d8, #33418f); }
/* a hit: the health fill flares for a beat, so the eye is pulled to the seat that took it. Two names for one
   animation - a fresh hit on a fill still flaring takes the other name, which restarts it with no reflow forced. */
@keyframes dfparty-hit { 0% { filter: brightness(2.6); } 100% { filter: brightness(1); } }
@keyframes dfparty-hit2 { 0% { filter: brightness(2.6); } 100% { filter: brightness(1); } }
.dfparty-fill.hit { animation: dfparty-hit .6s ease-out; }
.dfparty-fill.hit2 { animation: dfparty-hit2 .6s ease-out; }
/* the digits beside a bar are kept on the node (a pin reads them) and drawn nowhere: the bar says the shape */
.dfparty-num { display: none; }
/* the place line: drawn only for a seat that is NOT where I am (.off otherwise) - a party walking together says
   nothing under the bars; the one who wandered into a dungeon says where. An away seat says when it was last seen. */
.dfparty-where { font-size: 11px; line-height: 1; letter-spacing: 0;   /* AUDIT FONT3 L2: the floor's 11px on a 1.2 line took a row past PARTY8's 48px budget */ color: var(--dim, var(--ui-text-dim)); text-shadow: 2px 2px 0 rgba(0,0,0,0.85);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfparty-where.off { display: none; }
/* PARTY-BUFFS (2026-09-27, Tabitha: "buff timers or SOME sort of indicator that we have placed a buff on a party teammate
   [preferably on their party portrait]"): the member's own live effects, under the bars - the spell's icon (its words
   while the art is on its way) with the rounds left over its corner, a debuff outlined in the health's red. Drawn
   only while there are any, so a party with nothing on it is still names and bars. */
.dfparty-fx { display: flex; flex-wrap: wrap; gap: 2px; }
.dfparty-fx.off { display: none; }
.dfparty-fxe { position: relative; width: 16px; height: 16px; flex: none; box-sizing: border-box;
  background: rgba(0,0,0,.55); box-shadow: 0 0 0 1px rgba(0,0,0,.6); }
.dfparty-fxe.debuff { box-shadow: 0 0 0 1px #e2554c; }
.dfparty-fxe img { display: block; width: 16px; height: 16px; image-rendering: pixelated; }
.dfparty-fxw { display: block; font-size: 7px; line-height: 16px; text-align: center; color: var(--bone, var(--ui-text)); overflow: hidden; }
.dfparty-fxr { position: absolute; right: -1px; bottom: -2px; font-size: 7px; line-height: 1; color: #fff;
  text-shadow: 1px 1px 0 #000, -1px 0 0 #000; font-variant-numeric: lining-nums tabular-nums; }
/* ...and a heal the member gained: "+N" in green, rising off the health bar and gone (Tabitha: "floating Heal numbers") */
@keyframes dfparty-heal { 0% { opacity: 0; transform: translateY(4px); } 15% { opacity: 1; } 100% { opacity: 0; transform: translateY(-14px); } }
.dfparty-heal { position: absolute; left: ${FACE_BOX_W + 8}px; top: 2px; font-size: 11px; font-weight: 600; color: #7ee07a;
  text-shadow: 2px 2px 0 rgba(0,0,0,0.85); animation: dfparty-heal 1.2s ease-out forwards; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .dfparty-heal { animation-name: dfparty-heal-still; } @keyframes dfparty-heal-still { 0%, 80% { opacity: 1; } 100% { opacity: 0; } } }
`;

export function injectPartyStyle(doc = document) {
  if (doc.getElementById?.(PARTY_STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = PARTY_STYLE_ID;
  el.textContent = PARTY_CSS;
  (doc.head ?? doc.body).append(el);
}

export const PARTY_VITALS = Object.freeze([
  Object.freeze({ key: 'health', now: 'h', max: 'hm', label: 'Health' }),
  Object.freeze({ key: 'fatigue', now: 'f', max: 'fm', label: 'Stamina' }),
  Object.freeze({ key: 'magicka', now: 'm', max: 'mm', label: 'Magicka' }),
]);

export const faceKeyOf = (p) => `${p?.race ?? 'Breton'}|${p?.gender === 'female' ? 'female' : 'male'}|${classicFaceRecord(p?.face ?? 0)}`;

export function placeText(p) {
  if (!p) return '';
  const loc = String(p.loc ?? '').trim();
  const kind = p.in === 1 ? 'dungeon' : p.in === 2 ? 'inside' : '';
  if (loc && kind) return `${loc} - ${kind}`;
  return loc || kind || t('party.panel.wilderness', 'the wilderness');
}

export function barPercent(v, max) {
  const m = Number(max), x = Number(v);
  if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(x)) return 0;
  return Math.max(0, Math.min(100, Math.round((x / m) * 100)));
}

export const HP_DIGITS_BELOW = 50;
export const withMe = (p, here) => !!p && !!here
  && p.px === here.px && p.py === here.py && (p.in ?? 0) === (here.in ?? 0)
  && ((p.in ?? 0) !== 2 || (p.bk ?? null) === (here.bk ?? null));
export const hereKeyOf = (h) => (h ? `${h.px},${h.py},${h.in ?? 0},${h.bk ?? ''}` : '');

export function vitalsText(v, max) {
  const x = Number(v), m = Number(max);
  if (!Number.isFinite(x) || !Number.isFinite(m)) return VITALS_BLANK;
  return `${Math.max(0, Math.round(x))} / ${Math.max(0, Math.round(m))}`;
}

let _heads = null, _headsAsked = false;
export function headSuffix() {
  if (!portraitRenderer()) return '';
  if (!_heads) {
    if (!_headsAsked) { _headsAsked = true; import('../characters/headPortraits.js').then((m) => { _heads = m; }).catch(() => {}); }
    return '';
  }
  const g = _heads.headDataStamp();
  return g ? `|mw${g}` : '';
}
async function morrowindFaceOf(pose) {
  const { poseHeadImage, HEAD_RECORD } = await import('../characters/headPortraits.js');
  const img = await poseHeadImage(pose, { px: HEAD_RECORD.w * HEAD_RECORD.scale, ph: HEAD_RECORD.h * HEAD_RECORD.scale });
  if (!img) return null;
  const colors = new Uint8ClampedArray(img.width * img.height * 4);
  colors.set(img.data);
  return { width: img.width, height: img.height, colors, scale: HEAD_RECORD.scale };
}
// Equal to PORTRAIT_ARCHIVE.CommonFaces in src/ui/nativeTalk.js; copied, not imported, to keep the party HUD light.
export const COMMON_FACES_FILE = 'TFAC00I0.RCI';
export function createFaceLoader({ fetchBytes, palette } = {}) {
  const files = new Map();
  const load = (name) => {
    let p = files.get(name);
    if (!p) {
      p = (async () => { const cif = new CifRciFile(); cif.load(await fetchBytes(name), name, palette); return cif; })();
      files.set(name, p);
    }
    return p;
  };
  return async (pose) => {
    const head = portraitRenderer() ? await morrowindFaceOf(pose).catch(() => null) : null;
    if (head) return head;
    if (!fetchBytes || !palette) return null;
    if (Number.isInteger(pose?.common) && pose.common >= 0) {
      const cif = await load(COMMON_FACES_FILE);
      const bmp = cif.getDFBitmap(pose.common, 0);
      return bmp ? bitmapToColor32(bmp, palette) : null;
    }
    const art = raceArt(pose?.race ?? 'Breton', pose?.gender === 'female' ? 'female' : 'male');
    const record = classicFaceRecord(pose?.face ?? 0);
    const cif = await load(art.heads);
    const bmp = cif.getDFBitmap(record, 0);
    return bmp ? bitmapToColor32(bmp, palette) : null;
  };
}

export const companionKey = (c) => `${c?.key}|${c?.name}|${c?.role}|${Math.round(Number(c?.h) || 0)}/${Math.round(Number(c?.hm) || 0)}|${partyFxKey(c?.fx)}`;
export function createPartyPanel({ social, doc = document, art = null, faceLoader = null, touch = isTouchDevice(), here = null, fxIcon = null, companions: companionsIn = null } = {}) {
  let companions = companionsIn;
  injectPartyStyle(doc);
  const iconOf = fxIcon ?? ((i) => { try { return spellIconUrl(i); } catch { return null; } });
  const herePose = () => here?.() ?? null;
  const hereKey = () => hereKeyOf(herePose());
  const loader = faceLoader ?? createFaceLoader(art ?? {});
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const setCls = (n, c) => { if (n.className !== c) n.className = c; };
  const setWidth = (n, w) => { if (n.style.width !== w) n.style.width = w; };

  const root = el('div', `dfparty${touch ? ' touch' : ''}`);
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', t('party.panel.title', 'Party'));
  const title = el('div', 'dfparty-title', t('party.panel.title', 'Party'));
  const count = el('span', 'dfparty-count', '');
  title.append(count);
  const list = el('div', 'dfparty-list');
  const mateList = el('div', 'dfparty-mates');
  root.append(title, list, mateList);
  doc.body.append(root);
  root.style.display = 'none';

  const cards = new Map();
  const faces = new Map();
  const pending = new Map();
  let painted = -1;
  let paintedPose = -1;
  let hereWas = '';
  let covered = false;
  let showing = false;
  let compPainted = null;
  const comps = () => { try { const l = companions?.() ?? []; return Array.isArray(l) ? l : []; } catch { return []; } };
  let alive = true;
  let warned = false;
  let spire = null;
  let spireWas = null;
  let spireTap = null;

  const applyVisible = () => {
    const want = (!covered && showing) ? '' : 'none';
    if (root.style.display !== want) root.style.display = want;
  };
  const setCovered = (value) => {
    const v = !!value;
    if (v === covered) return;
    covered = v;
    // Covering forgets each card's measured health, so a heal that happened under the cover floats no "+N".
    if (covered) for (const c of cards.values()) c.hpH = null;
    // Lifting the cover repaints companions, whose cards are otherwise painted only when their words move.
    if (!covered) compPainted = null;
    applyVisible();
  };

  const drawFace = (card, key, img) => {
    if (card.drawn === key || !img?.width || !img?.height) return;
    if (img.colors?.byteLength !== img.width * img.height * 4) return;
    const ctx = card.pix.getContext?.('2d');
    if (!ctx?.createImageData || !ctx.putImageData) return;
    card.pix.width = img.width;
    card.pix.height = img.height;
    const s = img.scale > 0 ? 1 / img.scale : Math.max(1, Math.min(Math.floor(FACE_BOX_W / img.width), Math.floor(FACE_BOX_H / img.height)));
    card.pix.style.width = `${img.width * s}px`;
    card.pix.style.height = `${img.height * s}px`;
    card.pix.style.imageRendering = img.scale > 0 ? 'auto' : '';
    const px = ctx.createImageData(img.width, img.height);
    px.data.set(new Uint8ClampedArray(img.colors.buffer));
    ctx.putImageData(px, 0, 0);
    card.drawn = key;
    setCls(card.facebox, 'dfparty-face has');
  };

  const wantFace = (card, key, pose) => {
    if (faces.has(key)) { const img = faces.get(key); if (img) drawFace(card, key, img); return; }
    let job = pending.get(key);
    if (!job) {
      job = Promise.resolve().then(() => loader(pose)).then(
        (img) => { pending.delete(key); faces.set(key, img ?? null); return img ?? null; },
        (e) => {
          pending.delete(key); faces.set(key, null);
          if (!warned) { warned = true; console.warn('[party] portrait art unavailable:', e?.message ?? e); }
          return null;
        });
      pending.set(key, job);
    }
    job.then((img) => { if (alive && img && card.faceKey === key) drawFace(card, key, img); });
  };

  const makeCard = () => {
    const node = el('div', 'dfparty-card');
    const facebox = el('div', 'dfparty-face');
    const pix = doc.createElement('canvas');
    pix.className = 'dfparty-facepix';
    const facemark = el('span', 'dfparty-facemark', FACE_BLANK_MARK);
    facemark.setAttribute('aria-hidden', 'true');
    facebox.append(pix, facemark);
    const body = el('div', 'dfparty-body');
    const head = el('div', 'dfparty-head');
    const name = el('span', 'dfparty-name');
    const lead = el('span', 'dfparty-lead off', LEADER_MARK);
    lead.setAttribute('title', t('party.panel.leader', 'Party leader'));
    lead.setAttribute('aria-label', t('party.panel.leader', 'Party leader'));
    const hp = el('span', 'dfparty-hp off', VITALS_BLANK);
    head.append(name, lead, hp);
    const where = el('div', 'dfparty-where off');
    const bars = el('div', 'dfparty-bars');
    const vitals = PARTY_VITALS.map((v) => {
      const row = el('div', `dfparty-vital ${v.key}`);
      const track = el('div', 'dfparty-track');
      const fill = el('div', 'dfparty-fill');
      const num = el('span', 'dfparty-num', VITALS_BLANK);
      track.append(fill);
      row.append(track, num);
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', v.label);
      return { row, fill, num };
    });
    const thin = el('div', 'dfparty-thin');
    thin.append(vitals[1].row, vitals[2].row);
    bars.append(vitals[0].row, thin);
    const fx = el('div', 'dfparty-fx off');
    body.append(head, bars, fx, where);
    node.append(facebox, body);
    // The flare class comes off when its animation ends, or it replays whenever the row is shown again.
    for (const slot of vitals) slot.fill.addEventListener?.('animationend', () => setCls(slot.fill, 'dfparty-fill'));
    return { node, facebox, pix, facemark, name, lead, where, hp, vitals, fx, fxKey: '#', faceKey: null, drawn: null, away: null, hpPct: null, hpH: null, hmH: null, hitFlip: false };
  };

  const paintFx = (card, fx) => {
    const list = Array.isArray(fx) ? fx : [];
    const urls = list.map((e) => iconOf(e.i));
    const key = `${partyFxKey(list)}#${urls.map((u) => (u ? 1 : 0)).join('')}`;
    if (key === card.fxKey) return;
    card.fxKey = key;
    card.fx.replaceChildren?.();
    list.forEach((e, k) => {
      const tile = el('span', `dfparty-fxe${e.d ? ' debuff' : ''}`);
      const url = urls[k];
      if (url) { const img = doc.createElement('img'); img.src = url; img.alt = ''; tile.append(img); }
      else tile.append(el('span', 'dfparty-fxw', partyFxAbbrev(e.n)));
      tile.append(el('span', 'dfparty-fxr', String(e.r)));
      tile.setAttribute('title', `${e.n || t('party.panel.spell', 'Spell')} - ${e.r} rounds${e.d ? ' (harmful)' : ''}`);
      card.fx.append(tile);
    });
    setCls(card.fx, `dfparty-fx${list.length ? '' : ' off'}`);
  };
  const floatHeal = (card, n) => {
    const node = el('span', 'dfparty-heal', `+${n}`);
    card.node.append(node);
    const gone = () => node.remove?.();
    node.addEventListener?.('animationend', gone);
    setTimeout(gone, 1500);
  };

  const paintCard = (card, m, isLeader) => {
    const p = m.p ?? null;
    setCls(card.node, `dfparty-card${m.online ? '' : ' away'}`);
    const nm = m.name ?? '';
    if (card.name.textContent !== nm) { setText(card.name, nm); card.name.setAttribute('title', nm); }
    setCls(card.lead, `dfparty-lead${isLeader ? '' : ' off'}`);
    card.away = m.online ? null : { seen: m.seen };
    setText(card.where, m.online ? placeText(p) : lastOnlineText(false, m.seen, social.now()));
    setCls(card.where, `dfparty-where${!m.online || (p && !withMe(p, herePose())) ? '' : ' off'}`);
    for (let i = 0; i < PARTY_VITALS.length; i++) {
      const v = PARTY_VITALS[i], slot = card.vitals[i];
      setWidth(slot.fill, `${p ? barPercent(p[v.now], p[v.max]) : 0}%`);
      setText(slot.num, p ? vitalsText(p[v.now], p[v.max]) : VITALS_BLANK);
    }
    setText(card.hp, card.vitals[0].num.textContent);
    const pct = p ? barPercent(p.h, p.hm) : null;
    setCls(card.hp, `dfparty-hp${pct == null && m.online ? ' blank' : pct != null && pct < HP_DIGITS_BELOW && m.online ? '' : ' off'}`);
    const h = p && Number.isFinite(Number(p.h)) ? Number(p.h) : null;
    if (h != null && card.hpH != null && h < card.hpH && m.online) {
      card.hitFlip = !card.hitFlip;
      setCls(card.vitals[0].fill, `dfparty-fill ${card.hitFlip ? 'hit' : 'hit2'}`);
    }
    const healed = m.online ? partyHealOf(card.hpH, p) : 0;
    if (healed > 0) floatHeal(card, healed);
    card.hpH = h;
    paintFx(card, m.online ? p?.fx : null);
    card.hpPct = pct;
    const key = p ? `${faceKeyOf(p)}${headSuffix()}` : null;
    if (key !== card.faceKey) {
      card.faceKey = key;
      card.drawn = null;
      setCls(card.facebox, 'dfparty-face');
      if (key) wantFace(card, key, p);
    } else if (key && !card.drawn && faces.get(key)) {
      drawFace(card, key, faces.get(key));
    }
  };

  const paintLive = () => {
    const hk = hereKey();
    if (hk !== hereWas) {
      hereWas = hk;
      const hp = herePose();
      for (const [acct, card] of cards) {
        if (card.away || acct.startsWith('companion:')) continue;
        const p = social.party?.members?.find((x) => x.acct === acct)?.p ?? null;
        setCls(card.where, `dfparty-where${p && !withMe(p, hp) ? '' : ' off'}`);
      }
    }
    for (const card of cards.values()) {
      if (!card.away) continue;
      setText(card.where, lastOnlineText(false, card.away.seen, social.now()));
    }
    paintSpire();
  };

  const paintSpire = () => {
    let deco = null;
    try { deco = spire?.() ?? null; } catch { deco = null; }
    const key = deco ? [...deco].map(([s, d]) => `${s}|${d.num}|${d.cls}|${d.mark}|${d.ring == null ? '' : Math.round(d.ring * 100)}|${d.where ?? ''}|${d.title}`).join('#') : '';
    if (key === spireWas) return;
    spireWas = key;
    for (const [acct, card] of cards) {
      if (acct.startsWith('companion:')) continue;
      const d = deco?.get(acct) ?? null;
      if (d && !card.egNum) {
        const head = card.name.parentNode ?? card.name.parent;
        card.egNum = el('span', 'dfparty-egn'); card.egMark = el('span', 'dfparty-egm'); card.egRing = el('div', 'dfparty-egring');
        card.egMark.setAttribute('aria-hidden', 'true');
        head?.insertBefore?.(card.egNum, card.name); head?.insertBefore?.(card.egMark, card.lead);
        card.facebox.append(card.egRing);
        card.node.addEventListener?.('click', () => { if (String(card.node.className).split(/\s+/).includes('eg-tap')) spireTap?.(acct); });
      }
      if (!card.egNum) continue;
      setText(card.egNum, d ? d.num : '');
      setText(card.egMark, d ? d.mark : '');
      const base = String(card.node.className).split(/\s+/).filter((c) => c && !c.startsWith('eg-')).join(' ');
      setCls(card.node, d?.cls ? `${base} ${d.cls}` : base);
      card.node.setAttribute('title', d?.title ?? '');
      const ring = d?.ring == null ? '' : String(Math.round(d.ring * 1000) / 1000);
      if (card.egRing.style.getPropertyValue?.('--eg-ring') !== ring) card.egRing.style.setProperty?.('--eg-ring', ring);
      if (d?.where) { setText(card.where, d.where); setCls(card.where, 'dfparty-where'); card.egWhere = true; }
      else if (card.egWhere) { card.egWhere = false; painted = -1; }
    }
  };

  const paintCompanion = (card, c) => {
    setCls(card.node, 'dfparty-card mate');
    const nm = String(c.name ?? '');
    if (card.name.textContent !== nm) { setText(card.name, nm); card.name.setAttribute('title', nm); }
    setCls(card.lead, 'dfparty-lead off');
    setText(card.where, String(c.role ?? ''));
    setCls(card.where, `dfparty-where${c.role ? '' : ' off'}`);
    const h = Number(c.h), hm = Number(c.hm);
    const pose = Number.isFinite(h) && Number.isFinite(hm) && hm > 0 ? { h, hm } : null;
    setWidth(card.vitals[0].fill, `${pose ? barPercent(pose.h, pose.hm) : 0}%`);
    setText(card.vitals[0].num, pose ? vitalsText(pose.h, pose.hm) : VITALS_BLANK);
    setText(card.hp, card.vitals[0].num.textContent);
    const pct = pose ? barPercent(pose.h, pose.hm) : null;
    setCls(card.hp, `dfparty-hp${pct != null && pct < HP_DIGITS_BELOW ? '' : ' off'}`);
    if (pose && card.hmH != null && pose.hm !== card.hmH) card.hpH = null;
    card.hmH = pose ? pose.hm : null;
    if (pose && card.hpH != null && pose.h < card.hpH) {
      card.hitFlip = !card.hitFlip;
      setCls(card.vitals[0].fill, `dfparty-fill ${card.hitFlip ? 'hit' : 'hit2'}`);
    }
    const gained = pose ? partyHealOf(card.hpH, pose) : 0;
    if (gained > 0) floatHeal(card, gained);
    card.hpH = pose ? pose.h : null;
    paintFx(card, c.fx);
    card.hpPct = pct;
    const mark = (String(c.role ?? c.name ?? '?').trim()[0] ?? '?').toUpperCase();
    if (card.facemark && card.facemark.textContent !== mark) card.facemark.textContent = mark;
  };
  const paint = () => {
    hereWas = hereKey();
    const rows = social?.others?.() ?? [];
    const leader = social?.party?.leader ?? null;
    const mates = comps();
    compPainted = mates.map(companionKey).join('#');
    showing = rows.length > 0 || mates.length > 0;
    setText(count, social?.party ? `${(social?.party?.members?.length ?? rows.length + 1)}/${PARTY_MAX}` : '');
    const keep = new Set([...rows.map((m) => m.acct), ...mates.map((c) => `companion:${c.key}`)]);
    for (const [acct, card] of cards) if (!keep.has(acct)) { card.node.remove?.(); cards.delete(acct); }
    const order = [];
    for (const m of rows) {
      let card = cards.get(m.acct);
      if (!card) { card = makeCard(); cards.set(m.acct, card); }
      paintCard(card, m, m.acct === leader);
      order.push(card.node);
    }
    const mateOrder = [];
    for (const c of mates) {
      const id = `companion:${c.key}`;
      let card = cards.get(id);
      if (!card) { card = makeCard(); cards.set(id, card); }
      paintCompanion(card, c);
      mateOrder.push(card.node);
    }
    const same = (into, nodes) => into.children.length === nodes.length && nodes.every((n, i) => into.children[i] === n);
    if (!same(list, order)) list.replaceChildren(...order);
    if (!same(mateList, mateOrder)) mateList.replaceChildren(...mateOrder);
    applyVisible();
    spireWas = null; paintSpire();
  };

  return {
    root,
    list,
    mates: mateList,
    setHidden: setCovered,
    render({ covered: cover = false } = {}) {
      if (!alive) return;
      setCovered(cover);
      if (covered) return;
      const ck = comps().map(companionKey).join('#');
      if (!social) { if (ck !== compPainted) paint(); return; }
      if (ck !== compPainted) { painted = social.version; paintedPose = social.poseVersion ?? 0; paint(); return; }
      if (social.version === painted && (social.poseVersion ?? 0) === paintedPose) { paintLive(); return; }
      painted = social.version; paintedPose = social.poseVersion ?? 0;
      paint();
    },
    setCompanions(fn) { companions = typeof fn === 'function' ? fn : null; compPainted = null; },
    setSpire(fn, onTap = null) { spire = typeof fn === 'function' ? fn : null; spireTap = typeof onTap === 'function' ? onTap : null; spireWas = null; },
    cardCount: () => cards.size,
    cardFor: (acct) => cards.get(acct) ?? null,
    destroy() {
      if (!alive) return;
      alive = false;
      cards.clear();
      root.remove?.();
    },
  };
}
