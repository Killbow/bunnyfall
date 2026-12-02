// Paperdolls: custom skins players upload, waiting for staff. Front and back side by side at a size you can judge,
// approve in one click, reject with a reason the player reads, and stop a player from uploading.
import { h, call, why, toast } from '../core.js';
import { chip, stamp, tabs, empty, load, dialog, field, table, confirmAct } from '../ui.js';
import { who } from '../readable.js';
import { page } from '../nav.js';

/** How many skins wait, for the Home page and the nav badge. @returns {Promise<number|null>} */
export async function skinsWaiting() {
  const j = await call('/v1/staff/skins/queue', { status: 'pending' }, { keep: 30_000 });
  return j.error ? null : (j.skins ?? []).length;
}

/** @param {any} s @param {string} status @param {() => void} again */
function skinCard(s, status, again) {
  const pic = (/** @type {string} */ label, /** @type {string|null} */ data) => h('figure', null, data ? h('img', { src: `data:image/png;base64,${data}`, alt: `${s.name}, ${label}` }) : h('div', { class: 'no-pic' }, 'no picture'), h('figcaption', { class: 'dim' }, label));
  const review = async (/** @type {'approve'|'reject'} */ verdict, note = '') => {
    const r = await call('/v1/staff/skins/review', { id: s.id, verdict, note });
    if (r.error) return why(r);
    toast(verdict === 'approve' ? `${s.name} approved.` : `${s.name} rejected.`);
    again();
    return undefined;
  };
  const reject = () => {
    const note = h('input', { type: 'text', maxLength: 200, placeholder: 'the player reads this' });
    const quick = h('div', { class: 'row' }, ['Not a paperdoll', 'Too revealing', 'Copied art', 'Wrong size or blank'].map((t) => h('button', { class: 'ghost small', onclick: () => { note.value = t; } }, t)));
    dialog(`Reject ${s.name}`, `By ${s.owner}`, [field('Why', note), quick], { label: 'Reject', danger: true, run: async () => (note.value.trim() ? review('reject', note.value.trim()) : 'Say why: the player reads it.') });
  };
  return h('div', { class: 'skin-card' },
    h('div', { class: 'pics' }, pic('Front', s.front), pic('Back', s.back)),
    h('div', { class: 'skin-info' },
      h('h3', null, s.name), h('div', null, 'by ', who(s.player, s.owner)),
      h('div', { class: 'dim' }, `${Math.round(s.height * 100)}% of a player's height · ${s.w}x${s.h} px · sent `, stamp(s.createdAt)),
      s.note ? h('div', { class: 'note-box' }, s.note) : null,
      status === 'pending' ? h('div', { class: 'row' }, h('button', { class: 'primary', onclick: async () => { const e = await review('approve'); if (e) toast(e, true); } }, 'Approve'), h('button', { class: 'danger', onclick: reject }, 'Reject'))
        : chip(status, status === 'approved' ? 'on' : 'bad'),
      h('button', { class: 'ghost small', onclick: () => banDialog(s.player, s.owner, again) }, 'Stop them uploading')));
}

/** @param {string} target @param {string} name @param {() => void} again */
function banDialog(target, name, again) {
  const note = h('input', { type: 'text', maxLength: 200, placeholder: 'why (they read it)' });
  dialog(`Stop ${name} using skins`, 'Their worn skin comes off and they cannot upload or wear one until you allow it again.', [field('Why', note)], { label: 'Stop', danger: true, run: async () => {
    const r = await call('/v1/staff/skins/ban', { target, note: note.value.trim(), on: true });
    if (r.error) return why(r);
    toast(`${name} can no longer use skins.`); again();
    return undefined;
  } });
}

/** @param {HTMLElement} out */
function stopped(out) {
  load(out, () => call('/v1/staff/skins/banned', {}), (j) => table(j.banned ?? [], [
    { key: 'owner', label: 'Player', show: (r) => who(r.player, r.owner) }, { key: 'note', label: 'Why' }, { key: 'at', label: 'Since', show: (r) => stamp(r.at) },
    { key: 'x', label: '', sort: false, show: (r) => h('button', { class: 'small', onclick: async () => {
      if (!await confirmAct('Allow skins again', `${r.owner} can upload and wear skins again.`, { label: 'Allow', danger: false })) return;
      const x = await call('/v1/staff/skins/ban', { target: r.player, on: false });
      if (x.error) toast(why(x), true); else { toast('Allowed again.'); stopped(out); }
    } }, 'Allow again') }], { empty: 'Nobody is stopped.' }));
}

page({
  key: 'skins', label: 'Paperdolls', nav: true, hint: 'Custom skins waiting for review',
  draw(root) {
    const box = h('div', { class: 'card' });
    root.append(box);
    const list = (/** @type {string} */ status) => (/** @type {HTMLElement} */ out) => {
      const again = () => list(status)(out);
      load(out, () => call('/v1/staff/skins/queue', { status }, { fresh: true, keep: 30_000 }), (j) => {
        const skins = j.skins ?? [];
        if (!skins.length) return empty(status === 'pending' ? 'Nothing waiting. New uploads show here.' : 'None.');
        return h('div', null, h('div', { class: 'dim' }, `${skins.length}${skins.length >= 20 ? '+' : ''} ${status === 'pending' ? 'waiting, oldest first' : status}`), h('div', { class: 'skins' }, skins.map((s) => skinCard(s, status, again))));
      });
    };
    tabs(box, [['pending', 'Waiting', list('pending')], ['approved', 'Approved', list('approved')], ['rejected', 'Rejected', list('rejected')],
      ['banned', 'Stopped players', stopped]]);
  },
});

