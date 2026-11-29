// @ts-check
import { t } from '../textManager.js';
import { mintShelfId, POI_LIMITS } from '../../poi/poiLaw.js';
import { lawName } from '../../poi/poiEdit.js';
import { problemText, problemWhere } from '../../poi/poiText.js';
import { poiShelf, poiShelfEntry, poiShelve, poiUnshelve, poiPutAsset } from '../../poi/poiService.js';
import { decodePoiMesh } from '../../poi/poiMesh.js';
import { shelfEntryOf, putOnShelf, shelfDropsOf } from '../../poi/poiShelf.js';
import { bytesToBase64 } from '../../saves/saveTransfer.js';

export const POI_LIBRARY_STYLE_ID = 'dfpoi-library-style';
export const POI_LIBRARY_CSS = `
.dfpoi-shelf { width: min(640px, calc(100vw - 16px)); }
.dfpoi-shelf-list { display: flex; flex-direction: column; gap: 2px; margin-top: 6px; }
.dfpoi-shelf-row { display: flex; gap: 8px; align-items: center; padding: 4px; border-bottom: 1px solid #3a2f20; }
.dfpoi-shelf-thumb { width: 64px; height: 64px; flex: 0 0 64px; background: #121212; border: 1px solid #4b3c27; border-radius: 3px; object-fit: contain; display: flex; align-items: center; justify-content: center; color: #6b5230; font-size: 22px; }
.dfpoi-shelf-thumb img { width: 100%; height: 100%; object-fit: contain; }
.dfpoi-shelf-text { flex: 1 1 auto; min-width: 0; }
.dfpoi-shelf-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dfpoi-shelf-meta { color: #b9b2a3; font-size: 11px; }
.dfpoi-shelf-acts { display: flex; flex-direction: column; gap: 3px; }
`;
export function injectPoiLibraryStyle(doc = document) {
  if (doc.getElementById?.(POI_LIBRARY_STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = POI_LIBRARY_STYLE_ID;
  el.textContent = POI_LIBRARY_CSS;
  (doc.head ?? doc.body).append(el);
}

export const SHELF_PAGE = 60;

/** @param {Uint8Array} bytes */
export const dataUrlOf = (bytes, type = 'image/png') => `data:${type};base64,${bytesToBase64(bytes)}`;

export function shelfMatches(item, query) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [item.name, ...(item.tags ?? []), item.by].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** @param {string} text */
export const tagsOf = (text) => [...new Set(String(text ?? '').split(',').map((s) => lawName(s, POI_LIMITS.tag)).filter(Boolean))].slice(0, POI_LIMITS.tags);

/** @param {{ doc?: Document, host: any, io: () => any, feed: any, me: { handle: string | null, builder: boolean, approver: boolean }, act: (fn: (io: any) => Promise<any>) => Promise<any>, say: (text: string, kind?: string) => void, refusal: (r: any) => string, editor: { placeAsset: (asset: any, fallbackName?: string) => void }, decodeImage?: ((bytes: Uint8Array) => Promise<any>) | null, rand?: (b: Uint8Array) => Uint8Array, exportGlb?: ((model: { name: string, parts: any[], lights: any[] }) => any) | null, }} deps */
export function createPoiLibrary({ doc = document, host, io, feed, me, act, say, refusal, editor, decodeImage = null, rand = (b) => { globalThis.crypto.getRandomValues(/** @type {any} */ (b)); return b; }, exportGlb = null }) {
  injectPoiLibraryStyle(doc);
  const el = (tag, cls = '', text = null) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, onClick, cls = 'dfpoi-btn') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation?.(); onClick(); }); return b; };
  const swallow = (e) => e.stopPropagation?.();
  const box = (cls) => { const d = el('div', `dfpoi-dialog ${cls}`); for (const ty of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel', 'contextmenu', 'touchstart']) d.addEventListener(ty, swallow); return d; };
  const field = (label, ...controls) => { const r = el('div', 'dfpoi-row'); r.append(el('label', '', label), ...controls); return r; };
  const auth = () => io()?.secret ?? null;
  const mine = (item) => !!me.handle && String(item.by ?? '').toLowerCase() === me.handle.toLowerCase();
  const mayChange = (item) => mine(item) || me.approver;

  /** @type {any} */
  let dialog = null;
  /** @type {any[] | null} */
  let items = null;
  let query = '', mineOnly = false, shown = SHELF_PAGE;
  let editing = null;
  let dropping = null;
  /** @type {Map<string, Promise<string | null>>} */
  const thumbs = new Map();
  const thumbUrl = (sha) => {
    if (!thumbs.has(sha)) thumbs.set(sha, Promise.resolve().then(() => feed.asset(sha, { auth: auth() })).then((bytes) => dataUrlOf(bytes), () => { thumbs.delete(sha); return null; }));
    return thumbs.get(sha);
  };

  function close() { dialog?.remove?.(); dialog = null; editing = null; dropping = null; }

  async function open() {
    close();
    dialog = box('dfpoi-shelf');
    host.append(dialog);
    draw();
    await refresh();
  }
  async function refresh() {
    const r = await act((i) => poiShelf(i));
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    items = r.data.items ?? [];
    draw();
  }
  function draw() {
    if (!dialog || dialog.dataset?.kind === 'keep') return;
    const find = el('input', 'dfpoi-grow');
    find.type = 'search'; find.value = query; find.placeholder = t('poi.library.search', 'Search by name, tag, or author');
    const list = el('div', 'dfpoi-shelf-list');
    find.addEventListener('input', () => { query = find.value; shown = SHELF_PAGE; drawList(list); });
    const only = el('input');
    only.type = 'checkbox'; only.checked = mineOnly;
    only.addEventListener('change', () => { mineOnly = !!only.checked; shown = SHELF_PAGE; drawList(list); });
    const top = el('div', 'dfpoi-row');
    top.append(find, only, el('span', '', t('poi.library.mine', 'Mine')), btn(t('poi.editor.refresh', 'Refresh'), () => refresh()), btn(t('poi.editor.cancel', 'Cancel'), () => close()));
    dialog.replaceChildren(el('div', 'dfpoi-h', t('poi.library.title', 'Library')), el('div', 'dfpoi-sub', t('poi.library.hint', 'Models shared by all builders. Click Place, then click in the world to position the model.')), top, list);
    drawList(list);
  }
  function drawList(list) {
    if (!items) { list.replaceChildren(el('div', 'dfpoi-sub', t('poi.library.loading', 'Loading...'))); return; }
    const hits = items.filter((it) => (!mineOnly || mine(it)) && shelfMatches(it, query));
    const rows = hits.slice(0, shown).map((it) => (editing?.id === it.id ? editRow(it) : row(it)));
    if (!rows.length) rows.push(el('div', 'dfpoi-sub', items.length ? t('poi.library.none', 'No matching models in the library.') : t('poi.library.empty', 'The library is empty. Save a model to the library from its inspector or when importing.')));
    if (hits.length > shown) rows.push(btn(t('poi.library.more', 'Show more ({n} more)', { n: hits.length - shown }), () => { shown += SHELF_PAGE; drawList(list); }));
    list.replaceChildren(...rows);
  }
  function thumbOf(it) {
    const pic = el('div', 'dfpoi-shelf-thumb', (String(it.name || '?').trim()[0] ?? '?').toUpperCase());
    if (it.thumb) {
      thumbUrl(it.thumb).then((url) => {
        if (!url) return;
        const img = el('img');
        img.alt = it.name; img.src = url;
        pic.replaceChildren(img);
      });
    }
    return pic;
  }
  function row(it) {
    const r = el('div', 'dfpoi-shelf-row');
    const words = el('div', 'dfpoi-shelf-text');
    words.append(el('div', 'dfpoi-shelf-name', it.name));
    if (it.tags?.length) words.append(el('div', 'dfpoi-shelf-meta', it.tags.join(' · ')));
    words.append(el('div', 'dfpoi-shelf-meta', t('poi.library.facts', 'by {by} · {parts, plural, one {# part} other {# parts}} · {triangles, plural, one {# triangle} other {# triangles}}', { by: it.by, parts: it.parts, triangles: it.triangles })));
    const acts = el('div', 'dfpoi-shelf-acts');
    acts.append(btn(t('poi.library.place', 'Place'), () => place(it)));
    if (exportGlb) acts.append(btn(t('poi.export.glbShort', 'Save as .glb'), () => saveGlb(it)));
    if (mayChange(it)) {
      acts.append(btn(t('poi.library.change', 'Change...'), () => beginEdit(it)));
      acts.append(btn(dropping === it.id ? t('poi.library.dropSure', 'Remove from library?') : t('poi.library.drop', 'Remove from library'), () => drop(it)));
    }
    r.append(thumbOf(it), words, acts);
    return r;
  }
  async function place(it) {
    const at = dialog;
    const r = await act((i) => poiShelfEntry(i, it.id));
    // The library may have closed during the await, so a late answer places nothing.
    if (dialog !== at) return;
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    const item = r.data.item;
    close();
    editor.placeAsset({ name: item.name, parts: item.parts, lights: item.lights ?? [] }, t('poi.editor.newName', 'New place'));
    say(t('poi.editor.placeModel', 'Click where you want to place it. Press Esc to cancel.'));
  }
  async function saveGlb(it) {
    const r = await act((i) => poiShelfEntry(i, it.id));
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    await exportGlb?.({ name: r.data.item.name, parts: r.data.item.parts, lights: r.data.item.lights ?? [] });
  }
  async function beginEdit(it) {
    const at = dialog;
    const r = await act((i) => poiShelfEntry(i, it.id));
    if (dialog !== at) return;
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    const item = r.data.item;
    editing = { id: it.id, item, name: item.name, tags: (item.tags ?? []).join(', '), about: item.about ?? '' };
    draw();
  }
  function editRow(it) {
    const item = editing.item, typed = editing;
    const r = el('div', 'dfpoi-shelf-row');
    const form = el('div', 'dfpoi-shelf-text');
    const name = el('input', 'dfpoi-grow'); name.type = 'text'; name.value = typed.name; name.maxLength = POI_LIMITS.name;
    const tags = el('input', 'dfpoi-grow'); tags.type = 'text'; tags.value = typed.tags;
    const about = el('textarea'); about.value = typed.about; about.maxLength = POI_LIMITS.about;
    name.addEventListener('input', () => { typed.name = name.value; });
    tags.addEventListener('input', () => { typed.tags = tags.value; });
    about.addEventListener('input', () => { typed.about = about.value; });
    const save = btn(t('poi.library.save', 'Save'), async () => {
      const next = { ...item, name: lawName(name.value) };
      const tg = tagsOf(tags.value), words = about.value.trim();
      if (tg.length) next.tags = tg; else delete next.tags;
      if (words) next.about = words; else delete next.about;
      const res = await act((i) => poiShelve(i, next));
      if (!res) return;
      if (!res.ok) { say(res.problems?.length ? problemLine(res.problems[0], next) : refusal(res), 'bad'); return; }
      // Another entry's edit begun meanwhile stays open, with its typed words.
      if (editing === typed) editing = null;
      say(t('poi.library.changed', 'Changed: {name}.', { name: next.name }));
      await refresh();
    });
    form.append(field(t('poi.editor.name', 'Name'), name), field(t('poi.editor.tags', 'Tags'), tags), el('div', 'dfpoi-row', t('poi.editor.about', 'Description')), about);
    const acts = el('div', 'dfpoi-shelf-acts');
    acts.append(save, btn(t('poi.editor.cancel', 'Cancel'), () => { editing = null; draw(); }));
    r.append(thumbOf(it), form, acts);
    return r;
  }
  async function drop(it) {
    if (dropping !== it.id) { dropping = it.id; draw(); return; }
    dropping = null;
    const r = await act((i) => poiUnshelve(i, it.id));
    if (!r) return;
    if (!r.ok) { say(refusal(r), 'bad'); return; }
    say(t('poi.library.dropped', 'Removed from the library: {name}.', { name: it.name }));
    await refresh();
  }

  const problemLine = (p, item) => { const where = problemWhere(p.path, item); return where ? `${where}: ${problemText(p)}` : problemText(p); };
  const meshOfFor = (held) => async (sha) => {
    if (held?.has(sha)) return held.get(sha);
    const d = decodePoiMesh(await feed.asset(sha, { auth: auth() }));
    return 'error' in d ? null : d.mesh;
  };
  const pictureOf = async (sha) => (decodeImage ? decodeImage(await feed.asset(sha, { auth: auth() })) : null);

  async function keepNow(source, { name = source.name, tags = [], about = '' } = {}) {
    const entry = shelfEntryOf({ id: mintShelfId(rand), name: lawName(name) || t('poi.library.unnamed', 'A model'), about, tags, parts: source.parts, lights: source.lights ?? [] });
    const r = await act((i) => putOnShelf(entry, {
      meshOf: meshOfFor(source.meshes), pictureOf,
      putAsset: (bytes, kind) => poiPutAsset(i, bytes, kind), shelve: (item) => poiShelve(i, item),
    }));
    if (!r) return { ok: false };
    if (!r.ok) {
      say(r.problems?.length ? problemLine(r.problems[0], entry) : refusal(r), 'bad');
      return { ok: false, problems: r.problems ?? [] };
    }
    say(t('poi.library.kept', 'Saved to the library: {name}.', { name: entry.name }));
    if (items) await refresh();
    return { ok: true, id: r.id };
  }
  function keep(source) {
    close();
    dialog = box('dfpoi-shelf');
    dialog.dataset.kind = 'keep';
    const name = el('input', 'dfpoi-grow'); name.type = 'text'; name.value = lawName(source.name); name.maxLength = POI_LIMITS.name;
    const tags = el('input', 'dfpoi-grow'); tags.type = 'text'; tags.placeholder = t('poi.library.tagsHint', 'ruin, stone, small');
    const about = el('textarea'); about.maxLength = POI_LIMITS.about;
    const said = el('div');
    const self = dialog;
    const go = btn(t('poi.library.keep', 'Save'), async () => {
      go.disabled = true;
      const r = await keepNow(source, { name: name.value, tags: tagsOf(tags.value), about: about.value });
      go.disabled = false;
      // The answer is for this dialog only, never a keep dialog opened since.
      if (dialog !== self) return;
      if (r.ok) { close(); return; }
      said.replaceChildren(...(r.problems ?? []).slice(0, 12).map((p) => el('div', 'dfpoi-problem', problemLine(p, source))));
    });
    const acts = el('div', 'dfpoi-row');
    acts.append(go, btn(t('poi.editor.cancel', 'Cancel'), () => close()));
    dialog.append(
      el('div', 'dfpoi-h', t('poi.library.keepTitle', 'Save to library')),
      el('div', 'dfpoi-sub', t('poi.library.keepHint', 'Any builder can place this model. Its preview image is generated from its parts.')),
      el('div', 'dfpoi-sub', t('poi.library.keepWhat', '{parts, plural, one {# part} other {# parts}}, {lights, plural, one {# light} other {# lights}}', { parts: source.parts.length, lights: source.lights?.length ?? 0 })),
      ...(shelfDropsOf(source) ? [el('div', 'dfpoi-sub', t('poi.library.keepDrops', 'The library does not save groups or hidden and locked states. Only parts and lights are saved.'))] : []),
      field(t('poi.editor.name', 'Name'), name), field(t('poi.editor.tags', 'Tags'), tags), el('div', 'dfpoi-row', t('poi.editor.about', 'Description')), about, said, acts,
    );
    host.append(dialog);
  }

  return {
    open: () => open(),
    keep: (source) => keep(source),
    keepNow: (source, words) => keepNow(source, words),
    refresh: () => refresh(),
    close,
    dialog: () => dialog,
    items: () => items,
  };
}
