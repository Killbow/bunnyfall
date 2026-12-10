// @ts-check
import { STAGES, FIELDS, FIELD_SPEC, AGREEMENTS, AGREEMENT_SPEC, recoveryCodesText, recoveryCodesFileName } from './accountFlow.js';
import { profileIconNode, ICON_TEXT } from './profileIcons.js';
import { TITLE_TEXT, AURA_TEXT, glyphBadges, glyphArtNode, badgeClass } from './playerBadge.js';
import { duelRecordText } from '../net/duelRecord.js';
import { renownText, renownProgressText, renownProgress } from '../net/renown.js';
import { legendXpProgress, legendXpText } from '../net/legendLaw.js';
import { gateRecordText } from '../net/gateClaims.js';
import { marksText } from '../net/marksLaw.js';
import { raidRecordText } from '../net/raidClaims.js';
import { t, localizedTable, intlLocale } from './textManager.js';
import { serpentRecordText } from '../net/serpentClaims.js';
import { sdRecordText } from '../net/sdClaims.js';
import { ketchRecordText } from '../net/ketch/ketchClaims.js';
import { starRecordText } from '../net/starfall/starClaims.js';

export function renownTracksOfCard(r) {
  return Array.isArray(r) ? r.filter((t) => renownText(t?.level) && Number.isSafeInteger(t?.xp) && t.xp >= 0) : [];
}

export const NAME_AS_CHOICES = Object.freeze([['account', 'Account name'], ['character', 'Character name']]);

export const GLYPH_LABEL = localizedTable({
  sprout: () => t('account.glyph.sprout', 'New account'),
  dev: () => t('account.glyph.dev', 'Developer'),
  mod: () => t('account.glyph.mod', 'Moderator'),
  dm: () => t('account.glyph.dm', 'Dungeon Master'),
  disciple: () => t('account.glyph.disciple', 'Disciple'),
  apostle: () => t('account.glyph.apostle', 'Apostle'),
  hierophant: () => t('account.glyph.hierophant', 'Hierophant'),
  shadowfang: () => t('account.glyph.shadowfang', 'Shadow Fang'),
  penitent: () => t('account.glyph.penitent', 'Penitent'),
  herald: () => t('account.glyph.herald', 'Herald'),
  tower: () => t('account.glyph.tower', 'Seat Charter'),
  crownDF: () => t('account.glyph.crownDF', 'The Crown of Daggerfall'),
  crownWR: () => t('account.glyph.crownWR', 'The Crown of Wayrest'),
  crownSN: () => t('account.glyph.crownSN', 'The Crown of Sentinel'),
  laurel: () => t('account.glyph.laurel', 'Arena Champion'),
  aegis: () => t('account.glyph.aegis', 'Aegis of Oblivion'),
  primarch: () => t('account.glyph.primarch', 'Primarch'),
  crystalfist: () => t('account.glyph.crystalfist', 'Crystal Fist'),
  wikimaid: () => t('account.glyph.wikimaid', 'Maid'),
  nirnrootsage: () => t('account.glyph.nirnrootsage', 'Nirnroot Sage'),
});

export function registeredText(s) {
  if (!Number.isSafeInteger(s) || s <= 0) return null;
  const d = new Date(s * 1000);
  return new Intl.DateTimeFormat(intlLocale(), { month: 'short', day: 'numeric', year: 'numeric' }).format(d);
}
export function playedText(s) {
  const m = Math.floor((Number.isFinite(s) && s > 0 ? s : 0) / 60);
  const h = Math.floor(m / 60);
  return h ? t('account.card.playedHours', '{h}h {m}m', { h, m: m % 60 }) : t('account.card.playedMinutes', '{m}m', { m });
}

const ACCOUNT_TAG = 'Account';
const accountTag = () => t('account.card.tag', ACCOUNT_TAG);

export const STAGE_COPY = Object.freeze({
  loading: { get tag() { return accountTag(); }, get title() { return t('account.card.title.loading', 'One moment'); }, blurb: '' },
  out: { get tag() { return accountTag(); }, get title() { return t('account.card.title.out', 'Your account'); },
    get blurb() { return t('account.card.blurb.out', 'Online play needs an account, so nobody else can take your name.'); } },
  register: { get tag() { return accountTag(); }, get title() { return t('account.card.title.register', 'Create an account'); }, blurb: '' },
  login: { get tag() { return accountTag(); }, get title() { return t('account.card.title.login', 'Sign in'); }, blurb: '' },
  recover: {
    get tag() { return accountTag(); },
    get title() { return t('account.card.title.recover', 'Use your recovery code'); },
    get blurb() { return t('account.card.blurb.recover', 'This signs every device out, including this one.'); },
  },
  code: {
    get tag() { return t('account.card.tag.code', 'Write these down'); },
    get title() { return t('account.card.title.code', 'Your recovery codes'); },
    get blurb() { return t('account.card.blurb.code', 'These codes are shown only once. Each code works once if you forget your password, and you can make new ones from your profile.'); },
  },
  in: { get tag() { return accountTag(); }, get title() { return t('account.card.title.in', 'Signed in'); }, blurb: '' },
  password: {
    get tag() { return accountTag(); },
    get title() { return t('account.card.title.password', 'Change your password'); },
    get blurb() { return t('account.card.blurb.password', 'Every other device will be signed out.'); },
  },
  codes: {
    get tag() { return accountTag(); },
    get title() { return t('account.card.title.codes', 'New recovery codes'); },
    get blurb() { return t('account.card.blurb.codes', 'Enter your password and one of your current recovery codes. Your old recovery codes will stop working.'); },
  },
});

export const STAGE_ACTS = Object.freeze({
  register: { get submit() { return t('account.card.act.createAccount', 'Create account'); }, back: 'out' },
  login: { get submit() { return t('account.card.act.signIn', 'Sign in'); }, back: 'out' },
  recover: { get submit() { return t('account.card.act.setPassword', 'Set a new password'); }, back: 'login' },
  password: { get submit() { return t('account.card.act.changePassword', 'Change password'); }, back: 'in' },
  codes: { get submit() { return t('account.card.act.makeCodes', 'Make new codes'); }, back: 'in' },
});

/**
 * @param {Document} doc
 * @param {ReturnType<typeof import('./accountFlow.js').AccountFlow>} flow
 */
export function accountCard(doc, flow, { onClose = null, face = null, character = null } = {}) {
  const el = (t, cls, txt) => {
    const n = doc.createElement(t);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  };

  const root = el('div', 'card acct');

  let keyed = new Map();
  let wanted = null;
  let painted = null;
  const keyedAs = (n, key) => { n.acctKey = key; keyed.set(key, n); return n; };
  let host = root;

  let faceArt = null;
  if (face && typeof (/** @type {any} */ (face).then) === 'function') {
    /** @type {Promise<any>} */ (face).then((art) => { if (art) { faceArt = art; if (flow.stage === 'in') paint(); } }).catch(() => {});
  }
  function portrait() {
    const icon = typeof flow.wardrobe?.icon === 'string' ? profileIconNode(doc, flow.wardrobe.icon, 'accticon') : null;
    const well = el('div', icon || faceArt ? 'acctportrait hasface' : 'acctportrait');
    well.setAttribute?.('aria-hidden', 'true');
    well.append(icon ?? faceArt ?? el('span', 'acctsilhouette'));
    return well;
  }

  function plateFacts(into) {
    const w = flow.wardrobe;
    const worn = typeof w?.title === 'string' && w.title ? w.title : null;
    const off = Array.isArray(w?.glyphsOff) ? w.glyphsOff : [];
    const shown = glyphBadges(w).filter((g) => !off.includes(g.key));
    if (worn || shown.length) {
      const line = el('div', 'acctworn');
      if (worn) {
        const t = el('span', `acctworntitle ${badgeClass('tl', worn)}`);
        t.append(el('span', 'acctwornword', TITLE_TEXT[worn] ?? worn));
        line.append(t);
      }
      for (const g of shown) {
        const chip = el('span', `acctglyph ${badgeClass('gl', g.key)}`);
        chip.title = GLYPH_LABEL[g.key] ?? g.key;
        const svg = glyphArtNode(doc, g, 'acctglyphart', 1.6);
        if (!svg) continue;
        chip.append(svg);
        line.append(chip);
      }
      into.append(line);
    }
    if (typeof character === 'string' && character) into.append(el('span', 'acctcharline', character));
  }

  function field(key) {
    const spec = FIELD_SPEC[key];
    const wrap = el('label', 'field');
    wrap.append(el('span', 'fieldlabel', spec.label));
    const input = keyedAs(el('input'), `field:${key}`);
    // Some Linux input methods swallow every key in a password box, so draw dots in a text box.
    const maskOnly = spec.secret && /Linux/i.test(globalThis.navigator?.userAgent ?? '') && !/Android/i.test(globalThis.navigator?.userAgent ?? '');
    input.type = spec.secret && !maskOnly ? 'password' : 'text';
    if (maskOnly) { input.style.setProperty('-webkit-text-security', 'disc'); input.spellcheck = false; input.autocapitalize = 'off'; }
    input.maxLength = spec.max;
    input.value = flow.values[key] ?? '';
    if (key === 'password') input.autocomplete = flow.stage === 'login' ? 'current-password' : 'new-password';
    else if (key === 'confirm') input.autocomplete = 'new-password';
    else if (key === 'oldPassword') input.autocomplete = 'current-password';
    else if (key === 'handle') input.autocomplete = 'username';
    else input.autocomplete = 'off';
    if (key === 'handle') { input.autocapitalize = 'off'; input.spellcheck = false; }
    input.oninput = () => flow.set(key, input.value);
    input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); flow.submit(); } };
    wrap.append(input);
    if (spec.hint) wrap.append(el('span', 'fieldhint', spec.hint));
    return wrap;
  }

  function agreement(key) {
    const spec = AGREEMENT_SPEC[key];
    const wrap = el('label', 'acctagree');
    const box = keyedAs(el('input'), `agree:${key}`);
    box.type = 'checkbox';
    box.checked = flow.agreed?.[key] === true;
    box.onchange = () => flow.agree(key, box.checked);
    const link = keyedAs(el('a', null, spec.label), `doc:${key}`);
    link.href = spec.url;
    link.target = '_blank';
    link.rel = 'noopener';
    const words = el('span');
    const [before, after = ''] = t('account.card.agree', 'I have read and agree to the {doc}', { doc: '\u0001' }).split('\u0001');
    words.append(el('span', null, before), link);
    if (after) words.append(el('span', null, after));
    wrap.append(box, words);
    return wrap;
  }

  function act(label, onclick, { primary = false, disabled = false, key = label } = {}) {
    const b = keyedAs(el('button', `act${primary ? ' primary' : ''}`, label), `act:${key}`);
    b.type = 'button';
    if (disabled) b.disabled = true;
    b.onclick = onclick;
    return b;
  }

  function wardrobe() {
    const w = flow.wardrobe;
    const held = Array.isArray(w?.titles) ? w.titles : [];
    const glyphs = glyphBadges(w);
    const icons = Array.isArray(w?.icons) ? w.icons : [];
    const auras = Array.isArray(w?.auras) ? w.auras : [];
    if (!held.length && !glyphs.length && !auras.length && !icons.length) return;

    const box = el('div', 'acctwear');
    if (held.length) {
      box.append(el('span', 'fieldlabel', t('account.wear.title', 'Title')));
      const row = el('div', 'acctwearrow');
      for (const key of held) {
        const worn = w.title === key;
        const b = keyedAs(el('button', `acttitle ${badgeClass('tl', key)}${worn ? ' worn' : ''}`), `title:${key}`);
        b.append(el('span', 'acttitleword', TITLE_TEXT[key] ?? key));
        b.type = 'button';
        b.disabled = !!flow.busy;
        b.setAttribute('aria-pressed', worn ? 'true' : 'false');
        b.title = worn ? t('account.wear.worn', 'Worn. Press to remove.') : t('account.wear.wear', 'Wear {name}', { name: TITLE_TEXT[key] ?? key });
        b.onclick = () => flow.equip(key);
        row.append(b);
      }
      box.append(row);
    }
    if (auras.length) {
      box.append(el('span', 'fieldlabel', t('account.wear.aura', 'Aura')));
      const row = el('div', 'acctwearrow');
      for (const key of auras) {
        const worn = w.aura === key;
        const b = keyedAs(el('button', `acttitle actaura aura-${key}${worn ? ' worn' : ''}`), `aura:${key}`);
        b.append(el('span', 'actauraword', AURA_TEXT[key] ?? key));
        b.type = 'button';
        b.disabled = !!flow.busy;
        b.setAttribute('aria-pressed', worn ? 'true' : 'false');
        b.title = worn ? t('account.wear.worn', 'Worn. Press to remove.') : t('account.wear.wear', 'Wear {name}', { name: AURA_TEXT[key] ?? key });
        b.onclick = () => flow.wearAura(key);
        row.append(b);
      }
      box.append(row);
    }
    if (icons.length) {
      box.append(el('span', 'fieldlabel', t('account.wear.icon', 'Icon')));
      const row = el('div', 'acctwearrow');
      for (const key of icons) {
        const worn = w.icon === key;
        const b = keyedAs(el('button', ['acttitle', 'acticon', ...(worn ? ['worn'] : [])].join(' ')), `icon:${key}`);
        const art = profileIconNode(doc, key, 'acticonart', 22);
        if (art) { art.setAttribute('aria-hidden', 'true'); b.append(art); }
        b.append(el('span', 'acticonword', ICON_TEXT[key] ?? key));
        b.type = 'button';
        b.disabled = !!flow.busy;
        b.setAttribute('aria-pressed', worn ? 'true' : 'false');
        b.title = worn ? t('account.wear.worn', 'Worn. Press to remove.') : t('account.wear.wear', 'Wear {name}', { name: ICON_TEXT[key] ?? key });
        b.onclick = () => flow.wearIcon(key);
        row.append(b);
      }
      box.append(row);
    }
    if (glyphs.length) {
      box.append(el('span', 'fieldlabel', t('account.wear.glyphs', 'Glyphs')));
      const row = el('div', 'acctwearrow');
      const off = Array.isArray(w?.glyphsOff) ? w.glyphsOff : [];
      for (const g of glyphs) {
        const shown = !off.includes(g.key);
        const chip = keyedAs(el('button', `acctglyph ${badgeClass('gl', g.key)}${shown ? ' worn' : ''}`), `glyph:${g.key}`);
        chip.type = 'button';
        chip.disabled = !!flow.busy;
        chip.setAttribute('aria-pressed', shown ? 'true' : 'false');
        chip.title = shown ? t('account.wear.glyphShown', 'Shown. Press to hide.') : t('account.wear.glyphHidden', 'Hidden. Press to show.');
        chip.onclick = () => flow.toggleGlyph(g.key);
        const svg = glyphArtNode(doc, g, 'acctglyphart', 1.6);
        if (svg) chip.append(svg);
        chip.append(el('span', null, GLYPH_LABEL[g.key] ?? g.key));
        row.append(chip);
      }
      box.append(row);
    }
    host.append(box);
  }

  function paint() {
    const stage = STAGES.includes(flow.stage) ? flow.stage : 'out';
    const on = /** @type {any} */ (doc.activeElement);
    if (on && typeof on.acctKey === 'string' && keyed.get(on.acctKey) === on) {
      wanted = { key: on.acctKey, stage: painted, caret: typeof on.selectionStart === 'number' ? [on.selectionStart, on.selectionEnd] : null };
    } else if (on && on !== doc.body && on !== doc.documentElement) wanted = null;
    keyed = new Map();
    root.textContent = '';
    build(stage);
    painted = stage;
    focusBack(stage);
  }

  function focusBack(stage) {
    if (!wanted) return;
    if (wanted.stage !== stage) { wanted = null; return; }
    const n = keyed.get(wanted.key);
    if (!n || n.disabled || typeof n.focus !== 'function') return;
    n.focus();
    if (wanted.caret && typeof n.setSelectionRange === 'function') {
      try { n.setSelectionRange(wanted.caret[0], wanted.caret[1]); } catch { }
    }
    wanted = null;
  }

  function nameAsRow() {
    const a = flow.account;
    if (a?.nameAs !== 'account' && a?.nameAs !== 'character') return;
    const box = el('div', 'acctwear acctnameas');
    box.append(el('span', 'fieldlabel', t('account.nameAs.label', 'Name in game')));
    const row = el('div', 'acctwearrow');
    for (const [as, label] of NAME_AS_CHOICES) {
      const on = a.nameAs === as;
      const b = keyedAs(el('button', `acttitle${on ? ' worn' : ''}`), `nameas:${as}`);
      b.append(el('span', 'acttitleword', label));
      b.type = 'button';
      b.disabled = !!flow.busy;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.title = on ? t('account.nameAs.shown', 'Shown in game now') : `Show your ${label.toLowerCase()} in game`;
      b.onclick = () => flow.chooseName(as);
      row.append(b);
    }
    box.append(row);
    box.append(el('p', 'meta', a.nameAs === 'character'
      ? `Others see the name of the character you play online, or ${a.name} where it cannot be shown.`
      : `Others see ${a.name} over your head and in chat.`));
    host.append(box);
  }

  function patreonRow() {
    const p = flow.patreon;
    if (!p?.on || !flow.account?.handle) return;
    const titles = Array.isArray(p.titles) ? p.titles : [];
    const box = el('div', 'acctwear acctpatreon');
    box.append(el('span', 'fieldlabel', t('account.card.patreon', 'Patreon')));
    const row = el('div', 'acctwearrow');
    if (p.linked) row.append(el('span', 'acctpatreonstate', titles.length ? t('account.patreon.linked', 'Linked: {titles}', { titles: titles.map((k) => TITLE_TEXT[k] ?? k).join(', ') }) : t('account.patreon.noTier', 'Linked (no title yet)')));
    if (typeof p.link === 'string' && p.link.startsWith('https://')) {
      const a = keyedAs(el('a', 'act', p.linked ? t('account.patreon.refresh', 'Refresh') : t('account.patreon.link', 'Link Patreon')), 'patreon:link');
      a.href = p.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.onclick = () => flow.patreonOpened();
      row.append(a);
    }
    if (p.linked) row.append(act(t('account.patreon.unlink', 'Unlink'), () => flow.unlinkPatreon(), { disabled: !!flow.busy, key: 'patreon:unlink' }));
    box.append(row);
    host.append(box);
  }

  function recoveryRow() {
    if (!flow.account?.handle || !Number.isSafeInteger(flow.account.recoveryLeft)) return;
    const box = el('div', 'acctwear acctrecovery');
    box.append(el('span', 'fieldlabel', t('account.card.recoveryCodes', 'Recovery codes')));
    const row = el('div', 'acctwearrow');
    row.append(el('span', 'acctrecoverystate', t('account.card.codesLeft', '{n, plural, one {# left} other {# left}}', { n: flow.account.recoveryLeft })));
    row.append(act(t('account.card.act.makeCodes', 'Make new codes'), () => flow.go('codes'), { disabled: !!flow.busy, key: 'codes' }));
    box.append(row);
    host.append(box);
  }

  const win = doc.defaultView;
  let off = () => {};
  if (win && typeof win.addEventListener === 'function') {
    const onFocus = () => {
      if (!root.isConnected) { win.removeEventListener('focus', onFocus); return; }
      if (flow.stage === 'in' && flow.patreon?.on && typeof flow.refresh === 'function') Promise.resolve(flow.refresh()).catch(() => {});
    };
    win.addEventListener('focus', onFocus);
    off = () => win.removeEventListener('focus', onFocus);
  }

  function build(stage) {
    const copy = STAGE_COPY[stage];

    const signedIn = stage === 'in' && !!flow.account;
    root.className = signedIn ? 'card acct acctin' : 'card acct';
    host = root;
    let head = root;
    if (signedIn) {
      const plate = el('div', 'acctplate');
      plate.append(portrait());
      head = el('div', 'acctident');
      plate.append(head);
      root.append(plate);
    }

    if (copy.tag !== accountTag()) root.append(el('span', 'tag', copy.tag));
    const tracks = stage === 'in' ? renownTracksOfCard(flow.account?.renown) : [];
    const heading = stage === 'in' ? (flow.account?.name ?? copy.title) : copy.title;
    const lvText = renownText(tracks[0]?.level);
    if (lvText) {
      const h = el('h3', null, null);
      const chip = el('span', 'acctrenown', lvText);
      chip.title = typeof tracks[0].name === 'string' && tracks[0].name ? t('account.card.renownWhose', 'Renown {level} · {name}', { level: tracks[0].level, name: tracks[0].name })
        : t('account.card.renownLevel', 'Renown {level}', { level: tracks[0].level });
      h.append(chip, el('span', 'acctname', heading));
      head.append(h);
    } else head.append(el('h3', null, heading));
    if (signedIn) plateFacts(head);
    if (copy.blurb) root.append(el('p', 'meta', copy.blurb));

    if (signedIn) {
      const grid = el('div', 'acctgrid');
      const deeds = el('div', 'acctcol');
      const kept = el('div', 'acctcol');
      root.append(grid);
      let rows = null;
      let last = null;
      const section = (title, cls = '') => {
        const sec = el('section', 'acctsec');
        sec.append(el('h4', 'acctsechead', title));
        rows = el('ul', cls ? `acctfacts ${cls}` : 'acctfacts');
        sec.append(rows);
        return sec;
      };
      const keep = (into, sec) => { if (rows.children.length) into.append(sec); };
      const row = (k, v) => {
        const li = el('li');
        li.append(el('span', 'acctkey', k));
        li.append(el('span', 'acctval', v));
        rows.append(li);
        last = li;
      };
      const bar = (value, max, words) => {
        if (!last || !(max > 0)) return;
        const b = el('progress', 'acctbar');
        b.max = max;
        b.value = Math.max(0, Math.min(max, value));
        b.title = words;
        b.setAttribute?.('aria-label', words);
        last.append(b);
      };

      const record = section(t('account.card.record', 'Record'), 'acctrecord');
      const duels = duelRecordText(flow.account.duels);
      if (duels) row(t('account.card.duels', 'Duels'), duels);
      const won = Number.isSafeInteger(flow.account.duels?.wins) && flow.account.duels.wins > 0 ? flow.account.duels.wins : 0;
      const lost = Number.isSafeInteger(flow.account.duels?.losses) && flow.account.duels.losses > 0 ? flow.account.duels.losses : 0;
      if (duels && won + lost > 0) bar(won, won + lost, t('account.card.duelsWon', '{percent}% of duels won', { percent: Math.round((100 * won) / (won + lost)) }));
      const gates = gateRecordText(flow.account.gates);
      if (gates) row(t('account.card.gates', 'Breaches closed'), gates);
      const raids = raidRecordText(flow.account.raids);
      if (raids) row(t('account.card.raids', 'Towns defended'), raids);
      const serpents = serpentRecordText(flow.account.serpents);
      if (serpents) row(t('account.card.serpents', 'Serpents slain'), serpents);
      const hours = sdRecordText(flow.account.sds);
      if (hours) row(t('account.card.hours', 'Hours broken'), hours);
      const stars = starRecordText(flow.account.stars);
      if (stars) row(t('account.card.stars', 'Stars held'), stars);
      const voyages = ketchRecordText(flow.account.ketch);
      if (voyages) row(t('account.card.voyages', 'Voyages sailed'), voyages);
      if (Number.isSafeInteger(flow.account.marks)) row(t('account.card.silver', 'Imperial Argents'), marksText(flow.account.marks));
      keep(deeds, record);

      const chars = section(t('account.card.characters', 'Characters'), 'acctchars');
      for (const tr of tracks) {
        // Past Renown 50 a track shows the XP it has banked toward the next Legend gate.
        const g = legendXpProgress(tr.xp);
        const p = g ?? renownProgress(tr.xp);
        const progress = (g && legendXpText(tr.xp)) || renownProgressText(tr.xp);
        row(t('account.card.renown', 'Renown'), t('account.card.renownRow', '{name} · Renown {level}, {progress}', { name: typeof tr.name === 'string' && tr.name ? tr.name : t('account.card.aCharacter', 'A character'), level: tr.level, progress }));
        bar(p.need > 0 ? p.into : 1, p.need > 0 ? p.need : 1, progress);
      }
      keep(deeds, chars);

      host = el('section', 'acctsec');
      host.append(el('h4', 'acctsechead', t('account.card.wardrobe', 'Wardrobe')));
      wardrobe();
      if (host.children.length > 1) kept.append(host);

      const account = section('Account');
      if (flow.account.handle) row(t('account.card.username', 'Username'), flow.account.handle);
      else row(t('account.card.name', 'Name'), t('account.card.guestName', '{name} (guest)', { name: flow.account.guestName ?? flow.account.name }));
      if (flow.account.kind) row(t('account.card.kind', 'Kind'), flow.account.kind === 'linked' ? t('account.card.kindRegistered', 'Registered') : t('account.card.kindGuest', 'Guest'));
      const joined = registeredText(flow.account.registeredAt);
      if (joined) row(t('account.card.registered', 'Registered'), joined);
      row(t('account.card.played', 'Time played'), playedText(flow.account.playedS));
      kept.append(account);
      host = account;
      nameAsRow();
      patreonRow();
      recoveryRow();
      if (!flow.account.handle) {
        account.append(el('p', 'meta', t('account.card.guestNote', 'Adding a username keeps everything this account already has.')));
      }
      host = root;
      const both = deeds.children.length > 0;
      grid.className = both ? 'acctgrid acctgrid2' : 'acctgrid';
      if (both) grid.append(deeds);
      grid.append(kept);
    }
    if (stage === 'code' && flow.recoveryCodes?.length) {
      const plaque = el('div', 'acctcode');
      const list = el('ol');
      flow.recoveryCodes.forEach((c, i) => {
        const li = el('li');
        li.append(el('span', 'acctcodeno', `${i + 1}.`), el('code', null, c));
        list.append(li);
      });
      plaque.append(list);
      root.append(plaque);
    }

    for (const key of FIELDS[stage] ?? []) root.append(field(key));

    for (const key of AGREEMENTS[stage] ?? []) root.append(agreement(key));

    if (flow.error) root.append(el('p', 'meta acctwhy bad', flow.error));
    else if (flow.note) root.append(el('p', 'meta acctwhy good', flow.note));

    const acts = el('div', 'acts');
    const busy = flow.busy;
    if (stage === 'out') {
      acts.append(act(t('account.card.act.createAccount', 'Create account'), () => flow.go('register'), { primary: true, disabled: busy, key: 'register' }));
      acts.append(act(t('account.card.act.signIn', 'Sign in'), () => flow.go('login'), { disabled: busy, key: 'login' }));
    } else if (stage === 'in') {
      if (flow.account?.handle) {
        acts.append(act(t('account.card.act.changePassword', 'Change password'), () => flow.go('password'), { disabled: busy, key: 'password' }));
      } else {
        acts.append(act(t('account.card.act.giveUsername', 'Add username'), () => flow.go('register'), { primary: true, disabled: busy, key: 'username' }));
      }
      acts.append(act(busy ? t('account.card.act.signingOut', 'Signing out…') : t('account.card.act.signOut', 'Sign out'), () => flow.signOut(false), { disabled: busy, key: 'signout' }));
      acts.append(act(t('account.card.act.signOutAll', 'Sign out everywhere'), () => flow.signOut(true), { disabled: busy, key: 'signout-all' }));
    } else if (stage === 'code') {
      acts.append(act(t('account.card.act.copyCodes', 'Copy'), () => copyCodes(), { key: 'copy' }));
      acts.append(act(t('account.card.act.saveCodes', 'Save as a file'), () => saveCodes(), { key: 'save' }));
      acts.append(act(t('account.card.act.wroteIt', 'I wrote them down'), () => flow.acknowledgeCode(), { primary: true, key: 'acknowledge' }));
    } else if (stage === 'loading') {
    } else {
      const spec = STAGE_ACTS[stage];
      acts.append(act(busy ? t('account.card.act.working', 'Working…') : spec.submit, () => flow.submit(), { primary: true, disabled: busy, key: 'submit' }));
      acts.append(act(t('account.card.act.back', 'Back'), () => flow.go(spec.back), { disabled: busy, key: 'back' }));
      if (stage === 'login') {
        acts.append(act(t('account.card.act.lostPassword', 'Lost your password?'), () => flow.go('recover'), { disabled: busy, key: 'recover' }));
      }
    }
    if (onClose && stage !== 'code') acts.append(act(t('account.card.act.close', 'Close'), onClose, { key: 'close', disabled: busy }));
    if (acts.children.length) root.append(acts);
  }

  async function copyCodes() {
    try {
      await globalThis.navigator.clipboard.writeText(recoveryCodesText(flow.codesFor, flow.recoveryCodes ?? []));
      flow.say(t('account.codes.copied', 'Copied. Paste them somewhere only you can read.'));
    } catch {
      flow.say(t('account.codes.copyRefused', 'The browser blocked copying to the clipboard. Save them as a file instead.'), true);
    }
  }

  function saveCodes() {
    try {
      const name = recoveryCodesFileName(flow.codesFor);
      const url = URL.createObjectURL(new Blob([recoveryCodesText(flow.codesFor, flow.recoveryCodes ?? [])], { type: 'text/plain' }));
      const link = doc.createElement('a');
      link.href = url; link.download = name;
      doc.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      flow.say(t('account.codes.saved', 'Saving as {name}.', { name }));
    } catch {
      flow.say(t('account.codes.saveRefused', 'The file could not be saved. Copy them instead.'), true);
    }
  }

  paint();
  return { root, paint, off };
}
