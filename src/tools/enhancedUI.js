import { SKILL_NAMES } from '../characters/skills.js';
import { ITEM_GROUPS } from '../characters/equipRules.js';
import { EQUIP_SLOTS } from '../characters/paperdoll.js';
import { mountFigure, itemTile, templateFor } from './enhancedVisuals.js';

const skills = Array.isArray(SKILL_NAMES) ? SKILL_NAMES : Object.values(SKILL_NAMES);
const groups = Object.keys(ITEM_GROUPS).filter((g) => g !== 'None');
const slots = Object.keys(EQUIP_SLOTS).filter((s) => s !== 'None' && !s.startsWith('Unknown'));

const HERO = {
  name: 'Vaerin of Daggerfall',
  klass: 'Spellsword',
  level: 9,
  health: [84, 112],
  magicka: [61, 96],
  fatigue: [140, 168],
  gold: 2417,
  weight: [82, 130],
  attributes: {
    Strength: 62,
    Intelligence: 71,
    Willpower: 58,
    Agility: 66,
    Endurance: 54,
    Personality: 49,
    Speed: 63,
    Luck: 51,
  },
  skilled: {
    'Long Blade': 68,
    Destruction: 61,
    Restoration: 44,
    Mysticism: 39,
    Dodging: 52,
    Etiquette: 31,
    Daedric: 22,
    Streetwise: 28,
    Mercantile: 35,
    'Critical Strike': 41,
  },
  equipped: {
    Head: 'Steel Helm',
    ChestArmor: 'Elven Cuirass',
    ChestClothes: 'Casual Shirt',
    RightHand: 'Silver Longsword',
    LeftHand: 'Steel Buckler',
    Gloves: 'Leather Gauntlets',
    LegsArmor: 'Steel Greaves',
    Feet: 'Leather Boots',
    Ring0: 'Ring of Feather',
    Amulet0: "Mara's Charm",
    Cloak1: 'Formal Cloak',
  },
};

const BAG = [
  { base: 'Longsword', name: 'Silver Longsword', group: 'Weapons', w: 6, v: 1200, note: 'Silver · 42 / 48 condition' },
  { base: 'Cuirass', name: 'Elven Cuirass', group: 'Armor', w: 22, v: 3400, note: 'Elven · worn' },
  { base: 'Ring', name: 'Ring of Feather', group: 'Jewellery', w: 0, v: 5200, note: 'Feather · 14 charges' },
  { base: 'Buckler', name: 'Steel Buckler', group: 'Armor', w: 4, v: 180, note: 'Steel · equipped' },
  { base: 'Spellbook', name: 'Spellbook', group: 'Books', w: 2, v: 0, note: '11 spells' },
  { base: "Daedra's Heart", name: "Daedra's Heart", group: 'CreatureIngredients1', w: 1, v: 400, note: 'Reagent' },
  { base: 'Map', name: 'Map of the Wrothgarians', group: 'Maps', w: 1, v: 60, note: '3 dungeons marked' },
  { base: 'Tall Boots', name: 'Leather Boots', group: 'Armor', w: 3, v: 65, note: 'Leather · worn' },
];

const SLOT_MAP = {
  Head: [50, 7],
  Amulet0: [37, 17],
  Amulet1: [63, 17],
  Cloak1: [22, 24],
  Cloak2: [78, 24],
  ChestClothes: [42, 30],
  ChestArmor: [58, 30],
  RightArm: [28, 34],
  LeftArm: [72, 34],
  Bracer0: [24, 46],
  Bracer1: [76, 46],
  Bracelet0: [17, 54],
  Bracelet1: [83, 54],
  RightHand: [26, 62],
  LeftHand: [74, 62],
  Gloves: [50, 60],
  Ring0: [34, 68],
  Ring1: [66, 68],
  Mark0: [40, 44],
  Mark1: [60, 44],
  Crystal0: [40, 51],
  Crystal1: [60, 51],
  LegsClothes: [42, 74],
  LegsArmor: [58, 74],
  Feet: [50, 92],
};

const SCREENS = ['Inventory', 'Character', 'Magic', 'Map', 'Journal'];
let screen = 'Inventory';
let group = 'All';
let picked = BAG[0];
let sheetOpen = false;

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};

const pretty = (s) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/Ingredients/g, 'Ingr.');

function bar(label, [now, max], tone) {
  const w = el('div', 'bar');
  const head = el('div', 'bar-head');
  head.append(el('span', 'bar-label', label), el('span', 'bar-num', `${now} / ${max}`));
  const track = el('div', 'bar-track');
  const fill = el('div', `bar-fill ${tone}`);
  fill.style.width = `${Math.round((now / max) * 100)}%`;
  track.append(fill);
  w.append(head, track);
  return w;
}

let figure = null;

function figurePane() {
  const wrap = el('div', 'figpane');

  const stage = el('div', 'stage');
  wrap.append(stage);

  const PAIRS = [
    ['Head'],
    ['Amulet0', 'Amulet1'],
    ['Cloak1', 'Cloak2'],
    ['ChestArmor', 'ChestClothes'],
    ['RightArm', 'LeftArm'],
    ['RightHand', 'LeftHand'],
    ['Gloves'],
    ['Bracer0', 'Bracer1'],
    ['Bracelet0', 'Bracelet1'],
    ['Ring0', 'Ring1'],
    ['Mark0', 'Mark1'],
    ['Crystal0', 'Crystal1'],
    ['LegsArmor', 'LegsClothes'],
    ['Feet'],
  ];
  const strip = el('div', 'slots');
  for (const pair of PAIRS) {
    const line = el('div', 'slotline');
    const label = pretty(pair[0]).replace(/ ?[01]$/, '').replace(/^Right |^Left /, '');
    line.append(el('span', 'slot-k', label));
    const pips = el('span', 'pips');
    for (const slot of pair) {
      const worn = HERO.equipped[slot];
      const pip = el('button', `pip${worn ? ' on' : ''}`);
      pip.title = `${pretty(slot)} — ${worn || 'empty'}`;
      pip.setAttribute('aria-label', pip.title);
      pip.onclick = () => {
        const found = BAG.find((i) => i.name === worn);
        if (found) {
          picked = found;
          sheetOpen = true;
          render();
        }
      };
      pips.append(pip);
    }
    line.append(pips);
    wrapText(line, pair);
    strip.append(line);
  }
  wrap.append(strip);

  const count = Object.keys(HERO.equipped).length;
  const cap = el('div', 'slotcap');
  cap.append(el('span', 'k', `${count} of ${slots.length}`), el('span', 'v', 'slots filled'));
  wrap.append(cap);

  // Mount after the node is in the document, or the stage measures zero.
  requestAnimationFrame(() => {
    if (figure) figure.dispose();
    figure = mountFigure(stage, { equipped: HERO.equipped });
  });
  return wrap;
}

function wrapText(line, pair) {
  const worn = pair.map((s) => HERO.equipped[s]).filter(Boolean);
  if (worn.length === 1) line.append(el('span', 'slot-v', worn[0]));
  else if (worn.length > 1) line.append(el('span', 'slot-v', `${worn.length} worn`));
}

function inventory() {
  const pane = el('div', 'panes');

  const cats = el('div', 'rail');
  for (const g of ['All', ...groups]) {
    const b = el('button', `railbtn${g === group ? ' on' : ''}`, pretty(g));
    const n = g === 'All' ? BAG.length : BAG.filter((i) => i.group === g).length;
    if (n) b.append(el('span', 'count', String(n)));
    else b.classList.add('empty');
    b.onclick = () => {
      group = g;
      render();
    };
    cats.append(b);
  }

  const list = el('div', 'list');
  const shown = BAG.filter((i) => group === 'All' || i.group === group);
  if (!shown.length) {
    const e = el('div', 'empty-state');
    e.append(el('p', null, `Nothing in ${pretty(group)}.`), el('p', 'dim', 'Loot, buy or craft to fill it.'));
    list.append(e);
  }
  for (const it of shown) {
    const row = el('button', `row${it === picked ? ' on' : ''}`);
    row.append(itemTile(it));
    const main = el('div', 'row-main');
    main.append(el('div', 'row-name', it.name), el('div', 'row-note', it.note));
    const side = el('div', 'row-side');
    side.append(el('div', 'row-val', it.v ? `${it.v} g` : '—'), el('div', 'row-w', `${it.w} kg`));
    row.append(main, side);
    row.onclick = () => {
      picked = it;
      sheetOpen = true;
      render();
    };
    list.append(row);
  }

  const detail = el('div', 'detail');
  if (picked) {
    const d = el('div', 'card');
    d.append(el('div', 'card-kicker', pretty(picked.group)));
    d.append(el('h2', null, picked.name));
    d.append(el('p', 'card-note', picked.note));
    const t = templateFor(picked);
    if (t) {
      const src = el('p', 'card-src');
      const archive = t.playerTextureArchive ?? t.worldTextureArchive;
      src.textContent = `${t.name} · TEXTURE.${archive}/${t.playerTextureRecord ?? t.worldTextureRecord} · ${t.baseWeight} kg base`;
      d.append(src);
    }
    const stats = el('dl', 'stats');
    for (const [k, v] of [
      ['Value', picked.v ? `${picked.v} gold` : 'Not for sale'],
      ['Weight', `${picked.w} kg`],
      ['Group', pretty(picked.group)],
    ]) {
      stats.append(el('dt', null, k), el('dd', null, v));
    }
    d.append(stats);
    const acts = el('div', 'acts');
    for (const a of ['Equip', 'Drop', 'Sell']) acts.append(el('button', a === 'Equip' ? 'act primary' : 'act', a));
    d.append(acts);
    detail.append(d);
  }
  detail.append(figurePane());

  if (sheetOpen) detail.classList.add('open');
  const close = el('button', 'sheet-close', 'Close');
  close.onclick = () => {
    sheetOpen = false;
    render();
  };
  detail.prepend(close);
  pane.append(cats, list, detail);
  return pane;
}

function character() {
  const pane = el('div', 'panes wide');

  const left = el('div', 'col');
  left.append(el('h3', 'colhead', 'Attributes'));
  const attrs = el('div', 'attrs');
  for (const [k, v] of Object.entries(HERO.attributes)) {
    const a = el('div', 'attr');
    a.append(el('span', 'attr-k', k), el('span', 'attr-v', String(v)));
    const t = el('div', 'attr-track');
    const f = el('div', 'attr-fill');
    f.style.width = `${v}%`;
    t.append(f);
    a.append(t);
    attrs.append(a);
  }
  left.append(attrs);

  const mid = el('div', 'col');
  mid.append(el('h3', 'colhead', 'Skills'));
  const sk = el('div', 'skills');
  const raised = Object.entries(HERO.skilled).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of raised) {
    const r = el('div', 'skill');
    r.append(el('span', 'skill-k', k), el('span', 'skill-v', String(v)));
    sk.append(r);
  }
  const more = el('button', 'more', `Show all ${skills.length} skills`);
  more.onclick = () => {
    sk.innerHTML = '';
    for (const name of skills) {
      const v = HERO.skilled[name] ?? 5 + ((name.length * 7) % 14);
      const r = el('div', `skill${HERO.skilled[name] ? ' raised' : ''}`);
      r.append(el('span', 'skill-k', name), el('span', 'skill-v', String(v)));
      sk.append(r);
    }
    more.remove();
  };
  mid.append(sk, more);

  const right = el('div', 'col');
  right.append(el('h3', 'colhead', 'Condition'));
  const vit = el('div', 'vitals');
  vit.append(
    bar('Health', HERO.health, 'blood'),
    bar('Magicka', HERO.magicka, 'verdigris'),
    bar('Fatigue', HERO.fatigue, 'brass'),
  );
  right.append(vit);
  right.append(figurePane());

  pane.append(left, mid, right);
  return pane;
}

function placeholder(title, line) {
  const p = el('div', 'placeholder');
  p.append(el('h2', null, title), el('p', null, line));
  return p;
}

const app = document.getElementById('app');

function render() {
  app.innerHTML = '';

  const hud = el('div', 'hud');
  const hb = el('div', 'hudbars');
  for (const [v, tone] of [
    [HERO.health, 'blood'],
    [HERO.magicka, 'verdigris'],
    [HERO.fatigue, 'brass'],
  ]) {
    const t = el('div', 'hudbar');
    const f = el('div', `hudfill ${tone}`);
    f.style.width = `${Math.round((v[0] / v[1]) * 100)}%`;
    t.append(f);
    hb.append(t);
  }
  hud.append(hb);

  const head = el('header', 'top');
  const who = el('div', 'who');
  who.append(el('div', 'who-name', HERO.name), el('div', 'who-sub', `${HERO.klass} · level ${HERO.level}`));
  const purse = el('div', 'purse');
  purse.append(
    el('span', 'purse-n', HERO.gold.toLocaleString()),
    el('span', 'purse-l', 'gold'),
    el('span', 'purse-n', `${HERO.weight[0]}`),
    el('span', 'purse-l', `/ ${HERO.weight[1]} kg`),
  );
  head.append(who, purse);

  const body = el('main', 'body');
  body.append(
    screen === 'Inventory'
      ? inventory()
      : screen === 'Character'
        ? character()
        : placeholder(screen, 'Not in this prototype yet — the shape is the argument, not the coverage.'),
  );

  const nav = el('nav', 'nav');
  for (const s of SCREENS) {
    const b = el('button', `navbtn${s === screen ? ' on' : ''}`, s);
    b.onclick = () => {
      screen = s;
      render();
    };
    nav.append(b);
  }

  app.append(hud, head, body, nav);
}

render();
