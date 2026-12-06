// Bestiary: every enemy the game knows (src/bestiary/entries.js), searchable and filtered by family. A kit enemy shows
// its pictures, combos, stance and places; Spawn near me stands one by your character, through the game's /spawn
// (only in the panel the game opens). Card: tools/codex/cards/bestiary-kit-overview.md.
import { h, toast, embedded } from '../core.js';
import { card, chip, empty, field, sel, kv } from '../ui.js';
import { page } from '../nav.js';
import { spawnNear } from '../game.js';
import { bestiaryEntries, bestiaryFamilies } from '../../../bestiary/entries.js';

const PLACES_SHOWN = 8;
const levelsText = (/** @type {[number, number]|null} */ l) => (!l ? 'the player\'s' : l[0] === l[1] ? `${l[0]}` : `${l[0]}-${l[1]}`);
const placesText = (/** @type {string[]} */ p) => (!p.length ? '-' : p.length <= PLACES_SHOWN ? p.join(', ') : `${p.slice(0, PLACES_SHOWN).join(', ')} and ${p.length - PLACES_SHOWN} more`);

/** @param {import('../../../bestiary/entries.js').Entry} e */
function enemyCard(e) {
  const spawn = async () => {
    const line = await spawnNear(e.name);
    toast(line ?? 'Open the staff panel from the game (the ST button) to spawn.', line == null);
  };
  const pics = e.pictures?.length
    ? h('div', { class: 'thumbs bestiary-pics' }, e.pictures.map((src) => h('div', { class: 'thumb' }, h('img', { src: `/${src}`, alt: '', loading: 'lazy' }), h('span', { class: 'dim small' }, src.split('/').pop()?.replace(/\.png$/, '')))))
    : h('div', { class: 'dim small' }, 'Classic sprite (seen in the game).');
  return card(e.name, [
    h('div', { class: 'row' }, chip(e.family), chip(e.source), chip(`id ${e.id}`), e.on === false ? chip('switched off', 'bad') : null,
      e.hidden ? chip('hidden', 'warn', 'A hidden boss: found by its clues') : null),
    e.note ? h('div', { class: 'note-box' }, e.note) : null,
    kv([
      ['Levels', levelsText(e.levels)],
      ['Places', placesText(e.places)],
      e.weight != null ? ['Weight', String(e.weight)] : null,
      e.stance ? ['Stance', e.stance] : null,
      e.combos?.length ? ['Combos', e.combos.join(' · ')] : null,
      e.drops ? ['Drops', `table ${e.drops}`] : null,
      e.hidden ? ['Waking', e.hidden.waking] : null,
      e.hidden ? ['Clues', e.hidden.clues.join(' · ')] : null,
      e.hidden?.plaque ? ['Plaque', e.hidden.plaque] : null,
    ]),
    pics,
  ], { actions: embedded && e.on !== false ? [h('button', { class: 'small', onclick: spawn }, 'Spawn near me')] : [] });
}

page({
  key: 'bestiary', label: 'Bestiary', nav: true, hint: 'Every enemy: where it lives, its levels and fights; spawn one near you',
  draw(root) {
    const all = bestiaryEntries();
    const q = h('input', { type: 'search', placeholder: 'Name or id', maxLength: 60 });
    const family = sel([['', 'Every family'], ...bestiaryFamilies(all).map((f) => /** @type {[string, string]} */ ([f, f]))], '');
    const count = h('span', { class: 'dim' });
    const list = h('div', { class: 'grid' });
    const draw = () => {
      const text = q.value.trim().toLowerCase();
      const shown = all.filter((e) => (!family.value || e.family === family.value)
        && (!text || e.name.toLowerCase().includes(text) || String(e.id) === text));
      count.textContent = `${shown.length} of ${all.length}`;
      list.replaceChildren(...(shown.length ? shown.map(enemyCard) : [empty('No enemy by that name.')]));
    };
    q.addEventListener('input', draw); family.addEventListener('change', draw);
    root.append(h('div', { class: 'row filters' }, field('Search', q), field('Family', family), count), list);
    draw();
  },
});
