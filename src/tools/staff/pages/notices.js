// Notices: what every notice board in the game shows. Write one (with a preview), see them all, take one down early.
import { h, call, why, toast, rid } from '../core.js';
import { card, chip, stamp, empty, load, field, sel, confirmAct } from '../ui.js';
import { page } from '../nav.js';

page({
  key: 'notices', label: 'Notices', nav: true, admin: true, hint: 'Post a notice on every notice board, see and take down old ones',
  draw(root) {
    const list = h('div');
    const subject = h('input', { type: 'text', maxLength: 80, placeholder: 'e.g. Server restart tonight' });
    const body = h('textarea', { maxLength: 1000, rows: 5, placeholder: 'What every player reads on the notice boards.' });
    const days = sel([[1, '1 day'], [3, '3 days'], [7, '1 week'], [14, '2 weeks'], [30, '30 days']], 7);
    const preview = h('div', { class: 'notice preview' });
    const msg = h('span', { class: 'dim' });
    let r = rid();
    const drawPreview = () => preview.replaceChildren(h('b', null, subject.value || 'Title'), h('div', { class: 'pre' }, body.value || 'The text.'));
    subject.addEventListener('input', drawPreview); body.addEventListener('input', drawPreview); drawPreview();
    const send = async () => {
      if (!subject.value.trim() || !body.value.trim()) { msg.textContent = 'Write a title and the text.'; msg.className = 'bad'; return; }
      if (!await confirmAct('Post this notice', `Every player sees "${subject.value.trim()}" on the notice boards for ${days.selectedOptions[0].textContent}.`, { label: 'Post', danger: false })) return;
      const j = await call('/v1/staff/notice', { subject: subject.value.trim(), body: body.value.trim(), days: Number(days.value), rid: r });
      if (j.error) { msg.textContent = why(j); msg.className = 'bad'; return; }
      toast('Notice posted.'); subject.value = ''; body.value = ''; r = rid(); drawPreview(); msg.textContent = '';
      drawList();
    };
    const drawList = () => load(list, () => call('/v1/staff/notices', {}), (j) => ((j.notices ?? []).length ? h('div', { class: 'list' }, j.notices.map((/** @type {any} */ n) => h('div', { class: 'notice' },
      h('div', { class: 'row' }, h('b', { class: 'grow' }, n.subject), n.live ? chip('showing', 'on') : chip('ended'),
        n.live ? h('button', { class: 'small ghost', onclick: async () => {
          if (!await confirmAct('Take this notice down', `"${n.subject}" disappears from every notice board now.`, { label: 'Take down' })) return;
          const x = await call('/v1/staff/notice/remove', { id: n.id });
          if (x.error) toast(why(x), true); else { toast('Taken down.'); drawList(); }
        } }, 'Take down') : null),
      h('div', { class: 'pre' }, n.body), h('div', { class: 'dim small' }, `by ${n.authorName ?? 'staff'} · `, stamp(n.at), n.live ? [' · ends ', stamp(n.until)] : null))))
      : empty('No notices yet.')));
    root.append(h('div', { class: 'split' },
      card('New notice', [field('Title', subject), field('Text', body), field('Shown for', days), h('div', { class: 'dim small' }, 'Preview'), preview,
        h('div', { class: 'row' }, h('button', { class: 'primary', onclick: send }, 'Post the notice'), msg)],
      { sub: 'Pinned on every notice board. To speak on everyone\'s screen right away, use /dm in the game\'s chat; to tell one player, open them and use Message on screen.' }),
      card('Notices', [list])));
    drawList();
  },
});
