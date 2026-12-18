import { HOLD_NAME, REWARDS, holdPhase, HOLD_DAILY_CAP, HOLD_POOL_TEXT } from '../net/hopersHold.js';
import { call, equipTitle, equipAura } from '../net/accountClient.js';
import { materialLabel } from '../professions/profItems.js';
import { characterIdOf } from '../characters/characterId.js';
import { isEquipped } from '../characters/equip.js';
import { itemIsIdentified } from '../trade/tradeModes.js';
import { hasMakerRows, holdsTwoPowers, IMPRINT_LAW } from '../items/lootRarity.js';
import { registerOverlay } from './enhancedOverlays.js';
import { APP_ROOT } from '../platform/appRoot.js';
import { holdStyle } from './hopersHoldStyle.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { t } from './textManager.js';

const topics = [
  ['The outpost', "Welcome to Hoper's Hold. The camp stands; now we make it an outpost. See the stakes by my ledger? They mark the storehouse, the workshops and the palisade to come. An outpost is built from timber, stone and metal, roofed with hides and cloth, and fed with food. Bring what you gathered or made with your own hands, and I will arrange delivery from your Stores and enter your share here."],
  ['The island', 'Our island lies off Valenwood. My village stood between a freshwater stream and the forest. In summer my aunt took me for berries and healing roots. When storms closed the coast, we ate the fish she had smoked. I still remember which stream goes dry first.'],
  ['Hunters and wizards', 'You would hear my sister loose her bow before you heard her footsteps. We move lightly for our height, see and hear keenly, and heal quickly. Children learn bow and blade. Magic comes harder. The first wizard I met was old enough to have taught my grandmother.'],
  ['The villages', 'About four children in five grow into women. As children we look alike, until adulthood around thirteen. Senior women lead our villages. My mother once closed a hunting ground for two seasons so the herds could return. She heard every hungry household before she decided.'],
  ['A place by the hearth', 'Most grown men keep a shelter of their own. Every three to five years they visit their birth villages to seek mates. We always kept a place for my uncle. Once he brought word of a washed-out crossing. My little sister remembers the story better than his face.'],
  ['Choosing a name', 'At my coming of age I guided the youngest gatherers home. At supper I spoke my forest name, Theja, for myself. Say the j like the y in yes. Some choose a new name. You cannot tell our clan or gender from it. Abroad we often take a city name. Call my cousin Fran here and she turns. At home her mother still calls her Nojra.'],
];
export function openHold(deps) {
  injectEnhancedStyle(); injectEnhancedFonts(); holdStyle();
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; };
  const previousFocus = document.activeElement;
  const shell = el('div', null, 'hold-backdrop'), win = el('section', null, 'hold-window');
  shell.setAttribute('role','dialog'); shell.setAttribute('aria-modal','true'); shell.setAttribute('aria-label',HOLD_NAME);
  const button = (label, fn) => { const b = el('button', label, 'act'); b.type = 'button'; b.onclick = fn; return b; };
  const note = el('p', null, 'hold-message'), words = el('blockquote'), nav = el('nav'), ledger = el('div',null,'hold-content');
  const story = el('div'), chapters = el('div', null, 'hold-topics'), progress = el('div', null, 'hold-progress');
  const heading = el('header'), portrait = el('img'), title = el('div'), closeButton = button('Close',close);
  portrait.src = new URL('art/bunnyfall-npcs/Theja.png',APP_ROOT).href; portrait.alt = '';
  title.append(el('h2', HOLD_NAME),el('p','Theja, Lungaris Noble'));
  heading.append(portrait,title,closeButton);
  note.setAttribute('role','status'); nav.setAttribute('aria-label','Settlement menu');
  let done = false, pending = false, state, page = 'Supplies';
  function close() { if (done) return; done = true; off(); window.removeEventListener('keydown', key, true); shell.remove(); previousFocus?.focus?.(); }
  function key(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    if (e.key !== 'Tab') return;
    const controls = [...win.querySelectorAll('button:not(:disabled), input, select')].filter(n => n.offsetWidth && !n.closest('[inert]'));
    const first = controls[0], last = controls.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  }
  const off = registerOverlay(close);
  window.addEventListener('keydown', key, true);
  function chooseTopic(i) {
    words.textContent = t('hold.lore.'+i,topics[i][1]);
    [...chapters.children].forEach((b,j) => b.setAttribute('aria-pressed',String(j === i)));
  }
  topics.forEach(([label],i) => chapters.append(button(t('hold.topic.'+i,label),() => chooseTopic(i))));
  chooseTopic(0); story.append(chapters,words);
  for (const name of ['Supplies','Rewards','Conversation']) nav.append(button(name,() => { page = name; render(); }));
  const refresh = button('Refresh ledger',() => request('status'));
  win.append(heading,progress,nav,ledger,note,refresh); shell.append(win); document.body.append(shell); closeButton.focus();
  const count = n => n.toLocaleString();
  const dailyCap = () => state?.dailyCap ?? HOLD_DAILY_CAP;
  const left = () => Math.max(0, dailyCap() - (state?.today ?? 0));
  const refusals = { 'hold-daily-cap': 'Theja closes the ledger on your share for today. Let others carry theirs, and come back tomorrow.',
    'hold-not-accepted': 'The outpost has no use for that. Theja takes only what we can build with or eat, gathered or made by you.', 'short-stores': 'Your Stores no longer hold that many.' };
  function showProgress() {
    const meter = el('progress'), ph = holdPhase(state?.total ?? 0);
    const label = 'Building the Lungaris outpost';
    meter.max = ph.target;
    meter.setAttribute('aria-label',label);
    progress.replaceChildren(el('h3',label),meter);
    if (!state) { progress.append(el('small','Awaiting the realm ledger')); return; }
    meter.value = ph.value;
    progress.append(el('strong',count(ph.value)+' / '+count(ph.target)+' supply points'),
      el('small',count(state.units)+' material units delivered across the realm · Your balance: '+count(state.balance)+' points'),
      el('small','Given today: '+count(state.today ?? 0)+' / '+count(dailyCap())+' points'));
    if (ph.done) progress.append(el('small','The outpost is built. Further deliveries still earn points.'));
    else progress.append(el('small','Phase three: the camp becomes an outpost. This count started from zero.'));
  }
  async function request(action, extra = {}) {
    if (pending) return;
    const io = deps.io?.();
    if (!io) { note.textContent = 'Sign in to read the supply ledger.'; return; }
    pending = true; refresh.disabled = true; ledger.inert = page !== 'Conversation';
    try {
      const r = await call(io,'/v1/hopers-hold',{ action, character: characterIdOf(deps.entity), ...extra });
      if (!r.ok) { if (refusals[r.error]) { note.textContent = refusals[r.error]; return; } throw Error(r.error); }
      state = r.data;
      note.textContent = action === 'give' ? 'Delivery recorded.' : action === 'buy' ? 'Reward unlocked.' : '';
      render();
    } catch { note.textContent = 'Could not confirm the ledger entry. Refresh the ledger to check your supplies.'; }
    finally { pending = false; refresh.disabled = false; ledger.inert = false; }
  }
  function render() {
    showProgress();
    [...nav.children].forEach(b => b.setAttribute('aria-pressed',String(b.textContent === page)));
    ledger.inert = pending && page !== 'Conversation';
    ledger.replaceChildren();
    if (page === 'Conversation') { ledger.append(story); return; }
    if (!state) { ledger.append(el('p','The ledger is needed to view '+page.toLowerCase()+'.')); return; }
    if (page === 'Rewards') { rewards(); return; }
    ledger.append(el('h3','Donate from Stores'),el('p','Help us raise the Lungaris outpost. Every delivery adds to the outpost’s count and earns points for your account.'),
      el('p','We take only what an outpost is built and fed with: '+HOLD_POOL_TEXT+', gathered or made with your own hands. Essences, gems and bought goods stay with you. Each account can give up to '+count(dailyCap())+' points a day.'));
    const select = el('select'), qty = el('input');
    select.setAttribute('aria-label','Material from Stores'); qty.setAttribute('aria-label','Quantity to donate');
    qty.type = 'number'; qty.min = '1'; qty.value = '1';
    for (const row of state.stores) select.append(el('option',`${materialLabel(row.material)} (${row.origin}) · ${row.qty} available · ${row.value} points each`));
    if (state.stores.length) {
      const form = el('div',null,'hold-donation'), item = el('label','Material'), amount = el('label','Quantity'), preview = el('strong');
      item.append(select); amount.append(qty);
      const update = () => {
        const row = state.stores[select.selectedIndex], n = qty.valueAsNumber, most = Math.min(row.qty, Math.floor(left() / row.value));
        qty.max = String(most); donate.disabled = !Number.isInteger(n) || n < 1 || n > most;
        preview.textContent = most < 1 ? 'Your share for today is given. Come back tomorrow.' : donate.disabled ? 'Choose 1 to '+count(most)+' units.' : '+'+count(n*row.value)+' supply points';
      };
      const donate = button('Donate', () => {
      const row = state.stores[select.selectedIndex], n = qty.valueAsNumber;
      if (!Number.isInteger(n) || n < 1 || n > row.qty || n * row.value > left()) { note.textContent = 'Choose a quantity available in Stores and within today’s limit.'; return; }
      request('give',{ key: row.material, origin: row.origin, qty: n, receipt: globalThis.crypto.randomUUID() });
      });
      select.onchange = () => { qty.value = '1'; update(); }; qty.oninput = update; update();
      form.append(item,amount,preview,donate); ledger.append(form);
    } else ledger.append(el('p','Your Stores hold nothing the outpost can use. Gather or make building materials or food, then come back.'));
  }
  function rewards() {
    ledger.append(el('h3','Supply rewards'));
    for (const r of REWARDS) {
      const row = el('div',null,'hold-reward'), info = el('div');
      info.append(el('strong',r.name),el('small',r.kind+' · '+count(r.price)+' points'),el('small',r.power?.brief ?? '')); row.append(info); ledger.append(row);
      if (!state.owned.includes(r.id)) {
        const buy = button('Buy',() => request('buy',{id:r.id})); buy.disabled = state.balance < r.price; row.append(buy); continue;
      }
      if (r.kind !== 'imprint') {
        row.append(button('Equip',async () => {
          const io = deps.io?.(); if (!io) return;
          const result = await (r.kind === 'title' ? equipTitle : equipAura)(io,r.id);
          if (result.ok) { deps.adopt?.(result.data); deps.self?.(result.data,io.secret); note.textContent = 'Equipped '+r.name+'.'; }
          else note.textContent = 'Could not equip '+r.name+'.';
        })); continue;
      }
      // R5.3 (EQP-06): one power to a Rare, so a piece the Item Maker enchanted takes no imprint; the stamp names the law.
      const eligible = it => it.group === 'Weapons' && it.rarity === 'rare' && !it.imprint && (!hasMakerRows(it) || holdsTwoPowers(it)) && !isEquipped(it) && itemIsIdentified(it);
      const weapons = deps.items().filter(eligible), choices = el('select');
      choices.setAttribute('aria-label','Weapon for '+r.name);
      if (!weapons.length) { row.append(el('span','Bring an identified, unequipped Rare weapon with no imprint and no Item Maker enchantment.')); continue; }
      for (const it of weapons) choices.append(el('option',it.shortName || it.name || 'Rare weapon'));
      row.append(choices, button('Apply imprint', () => {
        const it = weapons[choices.selectedIndex];
        if (deps.items().includes(it) && eligible(it)) { it.imprint = r.id; it.imprintLaw = IMPRINT_LAW; deps.saved?.(); note.textContent = 'Applied '+r.name+'.'; }
        render();
      }));
    }
  }
  render(); request('status');
  return { isChoiceWindow:true, get done(){return done;}, input(){}, click(){}, wheel(){}, hover(){}, tick(){}, draw(){}, dispose:close };
}
