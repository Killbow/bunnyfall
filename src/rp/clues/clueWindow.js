// @ts-check
// RP8: the clue window, opened with /clues. Lists the clues a player wrote, holds or takes part in; reads one; hands it
// over; for its author, names participants, reveals it, and writes new clues. Built from the kit. The rule of who may
// read is the account service's (server-account/src/clues.js); this window only asks.
import { openWindow, uiButton, uiPanel, uiNote, uiChip, uiInput, uiField, uiEmpty, uiLoading, uiRow as kitRow, h, toast } from '../../ui/kit/kit.js';
import { t } from '../../ui/textManager.js';
import { CLUE_TITLE_MAX, CLUE_BODY_MAX } from '../../net/clueLaw.js';

const uiRow = (/** @type {{ label: any, note?: any, value?: any, onPress?: any }} */ o) => /** @type {any} */ (kitRow)(o);
export const clueAsWord = (/** @type {string} */ as) => ({
  author: t('clue.as.author', 'Yours'), holder: t('clue.as.holder', 'Held'), participant: t('clue.as.participant', 'In the scene'), revealed: t('clue.as.revealed', 'Revealed'),
})[as] ?? as;

/** @param {{ api: any, refusal: (e: string) => string }} deps */
export function openClueWindow({ api, refusal }) {
  const body = h('div', { class: 'clue-body' }, uiLoading());
  const win = openWindow({ title: t('clue.title', 'Clues'), body, size: 'md' });
  const said = (/** @type {any} */ r, /** @type {string} */ ok) => { toast(r?.ok ? ok : refusal(r?.error ?? 'offline')); return !!r?.ok; };

  async function list() {
    const r = await api.mine();
    body.replaceChildren();
    if (!r?.ok) { body.append(uiEmpty(refusal(r?.error ?? 'offline'))); return; }
    const clues = r.data.clues ?? [];
    body.append(clues.length ? uiPanel({ heading: t('clue.yours', 'Your clues') }, ...clues.map((/** @type {any} */ c) => uiRow({ label: c.title,
      note: clueAsWord(c.revealed && c.as !== 'author' ? 'revealed' : c.as), onPress: () => void read(c.id) })))
      : uiEmpty(t('clue.none', 'You have no clues.'), t('clue.noneHint', 'Write one below, or wait for someone to hand you one.')));
    const title = uiInput({ maxLength: CLUE_TITLE_MAX, label: t('clue.newTitle', 'Title') });
    const text = uiInput({ maxLength: CLUE_BODY_MAX, multiline: true, label: t('clue.newBody', 'Words') });
    body.append(uiPanel({ heading: t('clue.write', 'Write a clue') }, uiField(t('clue.newTitle', 'Title'), title), uiField(t('clue.newBody', 'Words'), text),
      uiNote(t('clue.writeNote', 'Only you can read it until you hand it to someone, name them in your scene, or reveal it.')),
      uiButton({ label: t('clue.writeGo', 'Write it'), kind: 'primary', onPress: () => api.write(title.value, text.value)
        .then((/** @type {any} */ x) => { if (said(x, t('clue.written', 'The clue is written.'))) void read(x.data.id); return x?.ok; }) })));
  }

  async function read(/** @type {string} */ id) {
    const r = await api.read(id);
    if (!r?.ok) { toast(refusal(r?.error ?? 'offline')); void list(); return; }
    const c = r.data.clue;
    body.replaceChildren();
    win.setTitle(c.title);
    body.append(uiPanel({}, h('p', {}, uiChip(clueAsWord(c.as)), ' ', uiNote(t('clue.by', 'Written by {author}', { author: c.author }))),
      h('p', { style: 'white-space: pre-wrap' }, c.body)));
    const who = uiInput({ maxLength: 24, label: t('clue.who', 'Player name') });
    const acts = [];
    if (c.as === 'author' || c.as === 'holder') {
      acts.push(uiButton({ label: c.as === 'holder' ? t('clue.passOn', 'Pass it on') : t('clue.give', 'Hand it over'),
        onPress: () => api.give(id, who.value).then((/** @type {any} */ x) => { if (said(x, t('clue.given', '{name} now holds the clue.', { name: x?.data?.to ?? who.value })) && c.as === 'holder') void list(); return x?.ok; }) }));
    }
    if (c.as === 'author') {
      acts.push(uiButton({ label: t('clue.cast', 'Add to the scene'), onPress: () => api.cast(id, who.value, true).then((/** @type {any} */ x) => said(x, t('clue.cast.done', '{name} can read it as part of your scene.', { name: who.value }))) }),
        uiButton({ label: t('clue.uncast', 'Remove from the scene'), onPress: () => api.cast(id, who.value, false).then((/** @type {any} */ x) => said(x, t('clue.uncast.done', '{name} can no longer read it.', { name: who.value }))) }));
    }
    if (acts.length) body.append(uiPanel({ heading: t('clue.share', 'Share') }, uiField(t('clue.who', 'Player name'), who), h('div', { class: 'acts' }, ...acts),
      c.as === 'holder' ? uiNote(t('clue.passNote', 'Passing it on gives it away: you will no longer hold it.')) : null));
    const foot = [uiButton({ label: t('clue.back', 'Back'), onPress: () => { win.setTitle(t('clue.title', 'Clues')); void list(); } })];
    if (c.as === 'author' && !c.revealed) {
      foot.push(uiButton({ label: t('clue.reveal', 'Reveal to everyone'), kind: 'danger', onPress: () => api.reveal(id).then((/** @type {any} */ x) => { if (said(x, t('clue.revealed', 'Anyone with this clue\'s mark can read it now.'))) void read(id); return x?.ok; }) }));
    }
    body.append(h('div', { class: 'acts' }, ...foot));
  }

  void list().catch(() => body.replaceChildren(uiEmpty(refusal('offline'))));
  return win;
}
