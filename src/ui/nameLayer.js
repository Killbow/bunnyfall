// @ts-check
import { PIXELIFY_FIVE_FACE, PIXEL_STACK } from './pixelifyFive.js';
import { NAME_GAP_PX, namePixelSize, nameViewportScale } from '../net/remotePlayers.js';
import { titleBadge, glyphBadges, glyphSvgNode, cssRgba, titlePaint, TITLE_PAINT_KEYS } from './playerBadge.js';
import { graphemesOf } from './graphemes.js';
import { renownText } from '../net/renown.js';
import { guildTagText } from '../net/guildLaw.js';
import { houseLine } from '../net/houseLaw.js';
import { ribbonColours, heraldryOf, heraldryColourOf, heraldryKey } from '../net/heraldryLaw.js';
import { heraldrySwatchSrc } from './heraldrySwatch.js';
import { RP_NAME_CSS, paintRpName } from './rpStoryView.js';   // BUNNYFALL RP suite: the RP status under the name

export const NAME_STYLE_ID = 'dagger-names-style';

export const BUBBLE_MS = 6000;
export const BUBBLE_HOLD = 0.75;
export const BUBBLE_MAX = 4;
export const BUBBLE_CHARS = 100;
export const BUBBLE_ELLIPSIS = '...';

export { cssRgba };

export function bubbleAlpha(age, life = BUBBLE_MS) {
  if (!(age >= 0) || age >= life) return 0;
  const hold = life * BUBBLE_HOLD;
  return age < hold ? 1 : Math.max(0, 1 - (age - hold) / (life - hold));
}

export function bubbleText(text) {
  const s = String(text ?? '');
  if (s.length <= BUBBLE_CHARS) return s;
  return graphemeCut(s, BUBBLE_CHARS).trimEnd() + BUBBLE_ELLIPSIS;
}

export function graphemeCut(s, max) {
  const text = String(s ?? '');
  if (text.length <= max) return text;
  let out = '';
  for (const g of graphemesOf(text)) { if (out.length + g.length > max) break; out += g; }
  return out;
}

export function bubbleSaid(text) {
  const said = bubbleText(text);
  return said.trim() ? said : '';
}

export function bubbleLineOk(line) {
  if (!line || typeof line !== 'object') return false;
  if (line.system || line.mine || line.kind === 'ooc' || line.kind === 'roll' || line.kind === 'me') return false;
  if (line.ch === 'whisper' || line.tab === 'whisper') return false;
  return typeof line.id === 'string' && !!line.id && typeof line.text === 'string' && !!line.text;
}

export function nameLayerWanted(doc = globalThis.document) {
  return !!doc;
}

export const NAME_CSS = `${PIXELIFY_FIVE_FACE}
/* AUDIT NAME1 F4: z-index 3, which is UNDER THE HUD - not level with it. At 4 this layer TIED with .hud (and with
   every readout the enhanced skin adds beside it at that level, ui/enhanced/enhancedStyle.js), and a tie is decided by
   document order: this layer is appended after them, so it won. A bubble stood over the mid-screen line and a low
   name over the vitals bars. Everything the player ACTS on is higher still (the chat and the party HUD at 5, the
   friends panel at 6, its confirm bar at 7, the FPS read-out at 9), because a label over somebody's head must
   never cover a conversation. And no pointer: the world takes every click that lands on a name. */
.dfnames { position: fixed; inset: 0; z-index: 3; pointer-events: none; overflow: hidden;
  font-family: ${PIXEL_STACK}; -webkit-font-smoothing: none; -moz-osx-font-smoothing: grayscale;
  -webkit-user-select: none; user-select: none; }
/* The anchor is the head point; the stack grows UP from it, so translate(-50%, -100%) puts the label's BOTTOM edge
   on the anchor and the host has already lifted the anchor NAME_GAP_PX clear of the skull. Nothing here can ever
   sit over the head, at any distance - which is the whole of Mac's first sentence. */
.dfname { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center;
  transform: translate(-50%, -100%); contain: layout style; }
/* PERF-NAMES1 (2026-10-10, Dudey: "big problems are caused by many players causing severe stutter"): A NAME IS MOVED
   BY ITS TRANSFORM, NOT BY ITS BOX. The anchor was \`left\`/\`top\`, so every frame a crowd moved through the view laid
   the layer out again - every label's flex column and its text, the browser's style and layout pass a frame
   (tools/nameLayerBench.mjs: 60 names, 3.0 ms of style and 4.8 of layout a frame on the measuring machine). The
   element stands at the origin and the render writes \`translate(x, y) translate(-50%, -100%)\` - the same point and
   the same lift - so a frame that only moves names lays out nothing; and \`contain\` keeps a label whose size or
   words changed from dirtying the rest. No \`will-change\`: a label on a layer of its own rasters its text and its
   shadow apart from the page, and the pixels differ (measured: 324 of 400,000, by up to 26) - the picture is kept. */
/* AUDIT NAME1 F12: the fallback is --bone's OWN value (ui/enhanced/enhancedStyle.js :root, #e9e4d9), the one the friends
   and party panels fall back to. It read #d8cfae, which is a real colour but a different one - .hud's text - so a
   page that reached this layer before the enhanced sheet loaded drew the names in the HUD's ivory and the panels
   beside them in bone. One token, one fallback. */
.dfname-tag { white-space: nowrap; line-height: 1; color: var(--bone, var(--ui-text));
  text-shadow: 0 1px 0 #000, 0 0 3px #000, 0 0 3px #000;
  /* ACC3: the name and its glyphs are ONE row, centred together, so a
     badged peer's label stays centred on their own skull. */
  display: flex; align-items: center; gap: .3em; }
/* ACC3 - THE TITLE, ABOVE THE NAME (Mac). Its own line in the column
   the label already is, smaller than the name because it is a label ON
   a name rather than a second name, and in ITS OWN COLOUR: gold IS the
   Founder title, so the party green colorOf paints the name with does
   not reach it. An EMPTY title takes no room at all - :empty drops the
   element - so an untitled label is exactly what it was before this
   existed, which is what every peer is today. */
.dfname-title { white-space: nowrap; line-height: 1; font-size: .78em; margin-bottom: .18em;
  letter-spacing: .04em; text-shadow: 0 1px 0 #000, 0 0 3px #000, 0 0 3px #000; }
.dfname-title:empty { display: none; }
/* ACC3 - THE GLYPHS, right of the name. Sized off the label's own em so
   they shrink with distance exactly as the name does, and drawn in
   currentColor so ui/playerBadge.js is the only place a colour is
   decided. An empty run takes no room and no gap. */
.dfname-glyphs { display: flex; align-items: center; gap: .18em; }
.dfname-glyphs:empty { display: none; }
/* GUILD1c - THE GUILD'S TAG, right of the name, before the glyphs: "<HND>"
   in angle brackets, the tag's own mark (the Renown's box is square), a
   little smaller than the name and in a cool steel so it reads as the
   company a player keeps - never the party's green, a title's colour or
   the Renown's amber. Empty takes no room: a peer in no guild wears
   exactly the label it wore before. */
.dfname-guild { font-size: .82em; letter-spacing: .04em; color: #a9c4dd; }
.dfname-guild:empty { display: none; }
/* LEGACY7 - THE HOUSE, a line under the name: "☠ Ysolde II of House Hlaalu" (net/houseLaw.js houseLine), smaller
   than the name and in an old parchment's tone so it reads as lineage - never the guild's steel or a title's colour.
   Empty takes no room: a character of no line wears exactly the label it wore before. */
.dfname-house { font-size: .72em; letter-spacing: .03em; color: #d8c79a; font-style: italic; white-space: nowrap; }
.dfname-house:empty { display: none; }
/* HERALDRY-SHOWN (Seats-Arc 8.1: "the frame of the guild tag") - A TAG WHOSE GUILD'S HERALDRY THE CLIENT KNOWS, FRAMED: a
   dark plate edged in the guild's border colour (written per peer), its shield (ui/heraldrySwatch.js) at the plate's left. */
.dfname-guild.armed { padding: .06em .3em .04em 1.25em; border: 1px solid; border-radius: .12em;
  background: rgba(14, 16, 19, .78) no-repeat .22em 50% / .82em auto; }
/* NOTICE1: a Notice Board's count - brass on a dark tab, never mistaken for a person's name */
.dfname-board .dfname-tag { padding: 1px 6px; background: rgba(14,12,11,0.78); border: 1px solid var(--ui-accent); }
.dfname-board .dfname-who { color: var(--ui-accent-hi); letter-spacing: .06em; }
/* RENOWN1 - THE RENOWN, LEFT OF THE NAME (Mac: "having their
   level appear on the left side of character name"). A small plate in
   the row the name and glyphs already are, so the whole run stays
   centred on the skull; amber, so it reads as a number about the player
   and never as a title's colour or the party's green. The number
   alone, IN A BOX (Mac: "Just have it read 12 inside a box") - square
   corners, a full border, at least as wide as it is tall so a 1 and a
   50 are the same kind of box. Empty takes no room: a peer whose token
   carried no level (an older build) wears exactly the label it wore
   before. */
.dfname-renown { font-size: .78em; line-height: 1; padding: .14em .3em .1em; border-radius: .12em;
  min-width: 1.2em; text-align: center; font-variant-numeric: lining-nums tabular-nums;
  color: #f2c46b; background: rgba(14, 16, 19, .78); border: 1px solid rgba(242, 196, 107, .8); }
.dfname-renown:empty { display: none; }
.dfname-glyph { width: .95em; height: .95em; display: block;
  filter: drop-shadow(0 1px 0 #000) drop-shadow(0 0 2px #000); }
/* The bubble wraps at a bounded WIDTH (15em of its own size, so it stays a bubble at every distance) and the text
   is cut at a bounded LENGTH before it ever gets here (bubbleText). */
.dfname-bubble { position: relative; max-width: 15em; margin-bottom: .45em; padding: .3em .55em;
  border-radius: .4em; background: rgba(14, 16, 19, .86); border: 1px solid var(--iron, var(--ui-line));
  color: var(--bone, var(--ui-text)); font-size: .92em; line-height: 1.3; text-align: center;
  white-space: pre-wrap; overflow-wrap: break-word; text-shadow: 0 1px 2px #000; }
/* the tail, toward the head: the bubble's own corner turned forty-five degrees under its bottom edge */
.dfname-bubble::after { content: ''; position: absolute; left: 50%; bottom: -4px; width: 7px; height: 7px;
  margin-left: -4px; background: rgba(14, 16, 19, .86);
  border-right: 1px solid var(--iron, var(--ui-line)); border-bottom: 1px solid var(--iron, var(--ui-line));
  transform: rotate(45deg); }
.dfname-bubble.off { display: none; }
/* SEASON1 part two (Seats-Arc 9.1) - A SEASON'S BANNER RIBBON, UNDER THE NAME: a thin band the label's own width in the
   guild's field colour, edged beneath in its border colour (the colours written per peer, only when they change). A
   peer wearing none has it off and takes no room: the label is the one it wore before. */
.dfname-ribbon { align-self: stretch; height: .2em; margin-top: .14em; border-bottom: .1em solid transparent;
  box-shadow: 0 1px 0 #000; }
.dfname-ribbon.off { display: none; }
${RP_NAME_CSS}`;

export function injectNameStyle(doc = document) {
  if (doc.getElementById?.(NAME_STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = NAME_STYLE_ID;
  el.textContent = NAME_CSS;
  (doc.head ?? doc.body).append(el);
}

export function createNameLayer({ doc = document, now = () => Date.now(), armsOf = null } = {}) {
  injectNameStyle(doc);
  const root = doc.createElement('div');
  root.className = 'dfnames';
  root.setAttribute('aria-hidden', 'true');
  doc.body.append(root);
  root.style.display = 'none';

  const tags = new Map();
  const bubbles = new Map();
  let seq = 0;
  let lastLog = null;
  let visible = 0;
  let shownRoot = false;
  let alive = true;
  let talk = null;   // BUNNYFALL RP-TALK: ui/talk/talkBubbles.js paints the bubbles when set

  const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const setCls = (n, c) => { if (n.className !== c) n.className = c; };
  const put = (tag, slot, v, write) => { if (tag[slot] !== v) { tag[slot] = v; write(v); } };
  const live = new Set();

  const makeTag = () => {
    const node = doc.createElement('div');
    node.className = 'dfname';
    const bubble = doc.createElement('div');
    bubble.className = 'dfname-bubble off';
    const title = doc.createElement('div');
    title.className = 'dfname-title';
    const tag = doc.createElement('div');
    tag.className = 'dfname-tag';
    const lv = doc.createElement('span');
    lv.className = 'dfname-renown';
    const name = doc.createElement('span');
    name.className = 'dfname-who';
    const glyphs = doc.createElement('span');
    glyphs.className = 'dfname-glyphs';
    const guild = doc.createElement('span');
    guild.className = 'dfname-guild';
    tag.append(lv, name, guild, glyphs);
    const ribbon = doc.createElement('div');
    ribbon.className = 'dfname-ribbon off';
    const house = doc.createElement('div');
    house.className = 'dfname-house';
    const rp = doc.createElement('div');
    rp.className = 'dfname-rp';
    node.append(bubble, title, tag, rp, house, ribbon);
    root.append(node);
    return { node, bubble, title, tag, lv, name, guild, glyphs, house, ribbon, rp, rpOf: 0, worn: null, titled: null, inked: undefined, banded: '', armed: '',
      at: null, size: null, lvOf: undefined, gtOf: undefined, houseOf: undefined, said: null, nameText: null, titleText: null, bubbleOn: null, bubbleText: null, bubbleAlpha: null };
  };

  const setGlyphs = (tag, peer) => {
    const badges = glyphBadges(peer);
    const key = badges.map((g) => g.key).join(',');
    if (tag.worn === key) return;
    tag.worn = key;
    tag.glyphs.textContent = '';
    for (const g of badges) {
      const svg = glyphSvgNode(doc, g, 'dfname-glyph', 1.6);
      if (!svg) return;
      tag.glyphs.append(svg);
    }
  };

  const say = (id, text, at = now()) => {
    const body = bubbleSaid(text);
    if (!id || !body || !Number.isFinite(at)) return false;
    bubbles.delete(id);
    bubbles.set(id, { text: body, at });
    while (bubbles.size > BUBBLE_MAX) bubbles.delete(bubbles.keys().next().value);
    return true;
  };

  const pump = (log) => {
    if (log !== lastLog) { lastLog = log; seq = 0; }
    const fresh = new Set();
    for (const tab of log?.tabs ?? []) {
      if (tab.id === 'whisper') continue;
      const msgs = tab.messages ?? [];
      for (let i = msgs.length - 1; i >= 0 && msgs[i].seq > seq; i--) fresh.add(msgs[i]);
    }
    for (const line of [...fresh].sort((a, b) => a.seq - b.seq)) {
      seq = line.seq;
      if (bubbleLineOk(line)) say(line.id, line.text, Number.isFinite(line.t) ? line.t : line.at);
    }
  };

  return {
    root,
    tagCount: () => tags.size,
    tagFor: (id) => tags.get(id) ?? null,
    bubbleCount: () => visible,
    setArmsOf: (fn) => { armsOf = typeof fn === 'function' ? fn : null; },
    setTalk: (bubbles) => { talk = bubbles && typeof bubbles.paint === 'function' ? bubbles : null; },
    storedCount: () => bubbles.size,
    say,
    render({ points = [], log = null, covered = false, colorOf = null, viewport = null, hudScale = 1 } = {}) {
      if (!alive) return 0;
      if (log && !talk) pump(log);
      const t = now();
      for (const [id, b] of [...bubbles]) if (t - b.at >= BUBBLE_MS) bubbles.delete(id);
      const want = !covered && points.length > 0;
      if (want !== shownRoot) { shownRoot = want; root.style.display = want ? '' : 'none'; }
      if (!want) { visible = 0; if (!covered && tags.size) { for (const tag of tags.values()) tag.node.remove?.(); tags.clear(); } return 0; }
      live.clear();
      visible = 0;
      const vp = nameViewportScale(viewport);
      for (const p of points) {
        if (!p || typeof p.id !== 'string') continue;
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        live.add(p.id);
        let tag = tags.get(p.id);
        if (!tag) { tag = makeTag(); tags.set(p.id, tag); }
        setCls(tag.node, p.kind === 'board' ? 'dfname dfname-board' : 'dfname');
        put(tag, 'at', `translate(${Math.round(p.x)}px, ${Math.round(p.y - NAME_GAP_PX)}px) translate(-50%, -100%)`, (v) => { tag.node.style.transform = v; });
        put(tag, 'size', `${namePixelSize(p.scale ?? 1, vp, hudScale).toFixed(1)}px`, (v) => { tag.node.style.fontSize = v; });
        if (tag.lvOf !== p.lv) { tag.lvOf = p.lv; setText(tag.lv, renownText(p.lv) ?? ''); }
        put(tag, 'nameText', p.name ?? '', (v) => setText(tag.name, v));
        if (tag.gtOf !== p.gt) { tag.gtOf = p.gt; setText(tag.guild, guildTagText(p.gt) ?? ''); }
        put(tag, 'rpOf', p.rp | 0, (v) => paintRpName(tag.rp, v));
        if (tag.houseOf !== p.house) { tag.houseOf = p.house; setText(tag.house, houseLine(p.house) ?? ''); }
        const arms = guildTagText(p.gt) && armsOf ? heraldryOf(armsOf(p.gt)) : null;
        const armed = arms ? heraldryKey(arms) : '';
        if (tag.armed !== armed) {
          tag.armed = armed;
          setCls(tag.guild, arms ? 'dfname-guild armed' : 'dfname-guild');
          tag.guild.style.borderColor = arms ? heraldryColourOf(arms.border)?.hex ?? '' : '';
          tag.guild.style.backgroundImage = arms ? `url("${heraldrySwatchSrc(arms)}")` : '';
        }
        const ink = cssRgba(colorOf?.(p.id)) ?? '';
        if (tag.inked !== ink) { tag.inked = ink; tag.name.style.color = ink; }
        const band = ribbonColours(p.rb);
        const banded = band ? `${band.field}/${band.border}` : '';
        if (tag.banded !== banded) {
          tag.banded = banded;
          setCls(tag.ribbon, band ? 'dfname-ribbon' : 'dfname-ribbon off');
          tag.ribbon.style.background = band?.field ?? '';
          tag.ribbon.style.borderBottomColor = band?.border ?? '';
        }
        const badge = titleBadge(p);
        put(tag, 'titleText', badge?.text ?? '', (v) => setText(tag.title, v));
        const titleKey = badge?.key ?? '';
        if (tag.titled !== titleKey) {
          tag.titled = titleKey;
          const paint = titlePaint(badge);
          for (const k of TITLE_PAINT_KEYS) tag.title.style[k] = paint[k];
        }
        if (p.glyphs?.length || tag.worn !== '') setGlyphs(tag, p);
        if (talk) { if (talk.paint(tag.bubble, p, t)) visible++; continue; }
        const b = bubbles.get(p.id);
        const alpha = b ? bubbleAlpha(t - b.at) : 0;
        if (alpha > 0) {
          put(tag, 'bubbleText', b.text, (v) => setText(tag.bubble, v));
          put(tag, 'bubbleAlpha', alpha.toFixed(2), (v) => { tag.bubble.style.opacity = v; });
          put(tag, 'bubbleOn', true, () => setCls(tag.bubble, 'dfname-bubble'));
          visible++;
        } else put(tag, 'bubbleOn', false, () => setCls(tag.bubble, 'dfname-bubble off'));
      }
      for (const [id, tag] of tags) { if (live.has(id)) continue; tag.node.remove?.(); tags.delete(id); }
      return visible;
    },
    destroy() {
      if (!alive) return;
      alive = false;
      tags.clear();
      bubbles.clear();
      root.remove?.();
    },
  };
}
