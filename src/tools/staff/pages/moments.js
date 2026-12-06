// Moments: the shared moments players' quests have set for the whole world (server-account/src/moments.js). The first
// set stands; clearing one lets the next player's quest set it again.
import { h, call, why, toast } from '../core.js';
import { card, chip, empty, load, stamp, confirmAct } from '../ui.js';
import { page } from '../nav.js';

page({
  key: 'moments', label: 'Moments', nav: true, hint: 'Shared quest moments that stand for everyone, and who set them',
  draw(root) {
    const list = h('div');
    const draw = () => load(list, () => call('/v1/staff/moments', {}), (j) => ((j.moments ?? []).length ? h('div', { class: 'list' }, j.moments.map((/** @type {any} */ m) => h('div', { class: 'notice' },
      h('div', { class: 'row' }, h('b', { class: 'grow' }, m.key), m.value ? chip(m.value) : null,
        h('button', { class: 'small ghost', onclick: async () => {
          if (!await confirmAct('Clear this moment', `"${m.key}" stops standing. The next player whose quest sets it sets it for everyone.`, { label: 'Clear' })) return;
          const x = await call('/v1/staff/moments/clear', { key: m.key });
          if (x.error) toast(why(x), true); else { toast('Cleared.'); draw(); }
        } }, 'Clear')),
      h('div', { class: 'dim small' }, `${m.quest || 'a quest'} · by ${m.by ?? 'a player gone now'} · `, stamp(m.at)))))
      : empty('No quest has set a moment yet.')));
    root.append(card('Shared moments', [list], { sub: 'A quest sets a moment once for the whole world, e.g. wayrest.ferry-closed: the first one set stands, and every later player\'s quest reads it. tools/questCheck.mjs lists the moments each quest can set.' }));
    draw();
  },
});
