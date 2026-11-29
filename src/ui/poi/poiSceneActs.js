// @ts-check
import { t } from '../textManager.js';
import { pageStorage } from './poiStorage.js';
import { selItems, selectionOf } from '../../poi/poiEdit.js';
import { find, groupNodes, marksOf, movable, moveToGroup, parseId, removeNodes, renameNode, reorderNode, setFlag, ungroup } from '../../poi/poiScene.js';
import { CLIP_STORE_KEY, clipRows, clipText, copyNodes, duplicateNodes, pasteClip, readClip, topIds } from '../../poi/poiClip.js';
import { alignNodes, distributeNodes, groundNodes, moveNodes, resetNodes } from '../../poi/poiArrange.js';

export const POI_CLIPBOARD_WAIT_MS = 1500;

// Parts last, so the primary (the last item) of a paste is a part where there is one.
/** @param {string[]} ids */
const partsLast = (ids) => [...ids.filter((i) => !i.startsWith('part:')), ...ids.filter((i) => i.startsWith('part:'))];

/** @param {{ edit: any, say: (text: string, kind?: string) => void, facts?: any, editor?: any, storage?: Storage | null, clipboard?: { writeText?: (s: string) => Promise<void>, readText?: () => Promise<string> } | null }} deps */
export function createPoiSceneActs({ edit, say, facts = null, editor = null, storage = pageStorage(), clipboard = globalThis.navigator?.clipboard ?? null }) {
  let held = null;

  const current = () => { const s = edit.selection(); const d = s ? edit.docOf(s.id) : null; return s && d ? { s, d, items: selItems(s) } : null; };
  // The stored copy is read first, since another tab may have copied since.
  const stored = () => { try { return readClip(storage?.getItem(CLIP_STORE_KEY)); } catch { return null; } };

  function keep(clip) {
    held = clip;
    const text = clipText(clip);
    try { storage?.setItem(CLIP_STORE_KEY, text); } catch { }
    try { clipboard?.writeText?.(text)?.catch?.(() => {}); } catch { }
  }

  const acts = {
    copy(cut = false) {
      const c = current();
      if (!c) { say(t('poi.editor.copyNone', 'Select something to copy first.'), 'bad'); return false; }
      const ids = c.items.length ? c.items : topIds(c.d);
      const clip = copyNodes(c.d, ids);
      if (!clipRows(clip)) { say(t('poi.editor.copyNone', 'Select something to copy first.'), 'bad'); return false; }
      keep(clip);
      say(t('poi.editor.copied', '{n, plural, one {Copied # item. Press Ctrl+V to paste it into the selected POI.} other {Copied # items. Press Ctrl+V to paste them into the selected POI.}}', { n: clipRows(clip) }));
      if (cut && c.items.length) acts.remove();
      return true;
    },
    paste() {
      const clip = stored() ?? held;
      if (clip) return pasteInto(clip);
      if (!clipboard?.readText) { say(t('poi.editor.pasteNone', 'Nothing copied yet. Select something and press Ctrl+C.'), 'bad'); return false; }
      let read;
      try { read = clipboard.readText(); } catch { read = Promise.resolve(''); }
      return Promise.race([read, new Promise((r) => setTimeout(() => r(''), POI_CLIPBOARD_WAIT_MS))]).then((text) => {
        const got = readClip(/** @type {string} */ (text));
        if (!got) { say(t('poi.editor.pasteNone', 'Nothing copied yet. Select something and press Ctrl+C.'), 'bad'); return false; }
        held = got;
        return pasteInto(got);
      }, () => { say(t('poi.editor.pasteNone', 'Nothing copied yet. Select something and press Ctrl+C.'), 'bad'); return false; });
    },
    duplicate() {
      const c = current();
      if (!c || !c.items.length) return false;
      let out = null;
      edit.edit(c.s.id, 'duplicate', (x) => { out = duplicateNodes(x, c.items, { has }); }, () => made(c.s.id, out));
      return told(out);
    },
    remove() {
      const c = current();
      if (!c) return false;
      if (c.items.length) {
        if (lockedIn(c.d, c.items)) { say(t('poi.scene.deleteLocked', 'Locked items cannot be deleted. Unlock them first.'), 'bad'); return false; }
        const one = c.items.length === 1 ? parseId(c.items[0]) : null;
        const label = one?.kind === 'part' ? 'remove part' : one?.kind === 'npc' ? 'remove person' : one?.kind === 'light' ? 'light' : 'delete';
        return edit.edit(c.s.id, label, (x) => { removeNodes(x, c.items); }, { id: c.s.id, items: [] });
      }
      if (edit.entryOf(c.s.id)?.state === 'new' && !edit.entryOf(c.s.id)?.saved) return edit.remove(c.s.id);
      say(t('poi.editor.deleteSaved', 'To remove a saved POI from the world, request to retire it.'), 'bad');
      return false;
    },
    group() {
      const c = current();
      if (!c || !c.items.length) { say(t('poi.scene.groupNone', 'Select items to group first.'), 'bad'); return false; }
      const name = t('poi.scene.groupName', 'Group');
      const r = groupNodes(structuredClone(c.d), c.items, name);
      if ('refused' in r) { say(refusedText(/** @type {string} */ (r.refused)), 'bad'); return false; }
      return edit.edit(c.s.id, 'group', (x) => { groupNodes(x, c.items, name); }, { id: c.s.id, items: [`group:${r.key}`] });
    },
    ungroup() {
      const c = current();
      const groups = c ? c.items.filter((i) => i.startsWith('group:')).map((i) => parseId(i).key) : [];
      if (!c || !groups.length) return false;
      const freed = [];
      for (const k of groups) {
        for (const g of c.d.groups ?? []) if (g.parent === k) freed.push(`group:${g.key}`);
        for (const [name, kind] of [['parts', 'part'], ['lights', 'light'], ['npcs', 'npc'], ['flats', 'flat']]) (c.d[name] ?? []).forEach((r, i) => { if (r?.group === k) freed.push(kind === 'light' ? `light:${i}` : `${kind}:${r.key}`); });
      }
      return edit.edit(c.s.id, 'ungroup', (x) => { for (const k of groups) ungroup(x, k); }, { id: c.s.id, items: freed });
    },
    flag(/** @type {string} */ id, /** @type {string[]} */ ids, /** @type {'visible' | 'locked'} */ flag, /** @type {boolean} */ value) {
      return edit.edit(id, flag === 'visible' ? 'visibility' : 'lock', (x) => { setFlag(x, ids, flag, value); });
    },
    rename(/** @type {string} */ id, /** @type {string} */ rowId, /** @type {string} */ name) {
      return edit.edit(id, 'rename', (x) => { renameNode(x, rowId, name); });
    },
    regroup(/** @type {string} */ id, /** @type {string[]} */ ids, /** @type {string | null} */ groupKey) {
      const d = edit.docOf(id);
      if (!d) return false;
      const probe = structuredClone(d);
      const r = moveToGroup(probe, ids, groupKey);
      if (r.refused) { say(refusedText(r.refused), 'bad'); return false; }
      return edit.edit(id, 'regroup', (x) => { moveToGroup(x, ids, groupKey); });
    },
    reorder(/** @type {string} */ id, /** @type {string} */ rowId, /** @type {string | null} */ before) {
      const d = edit.docOf(id), f = d ? find(d, rowId) : null, b = d && before ? find(d, before) : null;
      if (!f) return false;
      const sel = edit.selection();
      let now = rowId;
      const lightAt = (i) => {
        const from = f.index, to = Number(parseId(now).key);
        if (i === from) return to;
        const j = i > from ? i - 1 : i;
        return j >= to ? j + 1 : j;
      };
      // A light's id is its place in the list, so every selected light is renamed for its new place.
      const remap = (i) => (f.kind === 'light' && i.startsWith('light:') ? `light:${lightAt(Number(parseId(i).key))}` : i);
      return edit.edit(id, 'reorder', (x) => {
        if (b && f.kind !== 'group' && b.kind !== 'group') moveToGroup(x, [rowId], b.row.group ?? null);
        now = reorderNode(x, rowId, before) ?? rowId;
      }, sel?.id === id ? () => ({ id, items: selItems(sel).map(remap) }) : undefined);
    },
    arrange(/** @type {'align' | 'distribute' | 'reset' | 'move' | 'ground'} */ how, /** @type {any} */ a = null, /** @type {any} */ b = null) {
      const c = current();
      if (!c || !c.items.length) { say(t('poi.scene.arrangeNone', 'Select items to arrange first.'), 'bad'); return 0; }
      let n = 0;
      edit.edit(c.s.id, 'arrange', (x) => {
        if (how === 'align') n = alignNodes(x, c.items, a, b);
        else if (how === 'distribute') n = distributeNodes(x, c.items, a);
        else if (how === 'reset') n = resetNodes(x, c.items);
        else if (how === 'move') n = moveNodes(x, c.items, a);
        else if (how === 'ground') n = groundNodes(x, c.items, (rowId) => editor?.liftToGround?.(c.s.id, rowId) ?? null);
      });
      if (!n) say(arrangeNone(how, c.d, c.items), 'bad');
      return n;
    },
    clip: () => stored() ?? held,
  };

  function arrangeNone(how, d, items) {
    const free = movable(d, items), all = movable(d, items, true);
    const kinds = new Set(free.map((i) => parseId(i).kind));
    if (!free.length && all.length) return t('poi.scene.arrangeLocked', 'Nothing changed: the selected items are locked.');
    if (how === 'align') return t('poi.scene.alignTwo', 'Select at least two unlocked items to align.');
    if (how === 'distribute') return t('poi.scene.spreadThree', 'Select at least three unlocked items to spread evenly.');
    if (how === 'reset') return t('poi.scene.resetNone', 'Nothing changed: people and lights have no turn or size to reset.');
    if (how === 'ground' && [...kinds].every((k) => k === 'light')) return t('poi.scene.groundLights', 'Nothing moved: lights cannot be dropped to the ground.');
    if (how === 'ground') return t('poi.scene.groundUnknown', 'Nothing moved: the ground below has not loaded yet.');
    return t('poi.scene.arrangeNothing', 'Nothing was changed.');
  }

  function has(/** @type {string} */ sha) { return !(facts?.known?.(sha) && facts.of(sha) === null); }

  function pasteInto(clip) {
    const s = editor?.placeInto?.() ?? edit.selection();
    if (!s || !edit.docOf(s.id)) { say(t('poi.editor.pasteWhere', 'Select the POI to paste into first.'), 'bad'); return false; }
    if (!clipRows(clip)) { say(t('poi.editor.pasteNone', 'Nothing copied yet. Select something and press Ctrl+C.'), 'bad'); return false; }
    const why = editor?.refusalOf?.(s.id);
    if (why && (why === 'shown' || !edit.selection())) { editor.placeRefused?.(why, s.id); return false; }
    let out = null;
    edit.edit(s.id, 'paste', (x) => { out = pasteClip(x, clip, { has }); }, () => made(s.id, out));
    return told(out);
  }
  const made = (id, out) => (out && out.top.length ? selectionOf(id, partsLast(out.top)) : undefined);
  function told(out) {
    if (!out) return false;
    if (out.missing.length) say(t('poi.clip.missing', 'Skipped {n, plural, one {# item} other {# items}} with a missing model or picture: {names}.', { n: out.missing.length, names: out.missing.slice(0, 4).join(', ') }), 'bad');
    else if (out.full.length) say(t('poi.editor.pasteFull', 'This POI is full: {n, plural, one {# item was} other {# items were}} left out.', { n: out.full.length }), 'bad');
    return out.ids.length > 0;
  }
  return acts;
}

/**
 * @param {any} d
 * @param {string[]} ids
 */
export function lockedIn(d, ids) {
  const marks = marksOf(d);
  if (ids.some((i) => marks.get(i)?.frozen)) return true;
  return movable(d, ids, true).some((i) => marks.get(i)?.frozen);
}

/** @param {string} why */
export function refusedText(why) {
  if (why === 'groups') return t('poi.scene.tooManyGroups', 'A POI can have at most {n} groups.', { n: 64 });
  if (why === 'depth') return t('poi.scene.tooDeep', 'Groups can be nested at most {n} levels deep.', { n: 8 });
  if (why === 'cycle') return t('poi.scene.cycle', 'A group cannot be placed inside itself.');
  return t('poi.scene.refused', 'Cannot group the selected items.');
}
