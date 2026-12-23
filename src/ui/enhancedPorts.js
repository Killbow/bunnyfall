import { t } from './textManager.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { pageHas } from '../platform/pageQuery.js';
import { dialFileUrl, grimoireDeskUrl } from './grimoireArt.js';
import { illustratedUiOn, paintBankArt } from './expanderArt.js';
import { GUILD_CLERK_ART } from '../guilds/guildClerkArt.js';
import { EMPIRE_BANK_OF } from '../world/buildingNames.js';
import { portWindow, centreOf } from './enhancedPort.js';
import { itemIconUrl, itemName, spellIconUrl, paintFrame } from './enhancedArt.js';
import { serviceLabel } from '../guilds/guildServiceFlow.js';
import { GUILD_RECTS, PANEL_X as GUILD_X, PANEL_Y as GUILD_Y, REFORGE_ROW, LIFT_ROW, HEAL_CURSE_ROW, LEAVE_ROW } from './guildServiceWindow.js';
import { COVEN_RECTS, COVEN_PANEL_X, COVEN_PANEL_Y } from './covenWindow.js';
import { BANK_RECTS, BANK_PANEL_X, BANK_PANEL_Y, MARKS_ENTRY } from './bankWindow.js';
import { MARKS_BANK, marksText } from '../net/marksLaw.js';
import { TRANSACTION_TYPE, goldRegion, EMPIRE_ACCOUNT_REGION } from '../trade/banking.js';
import { REGION_NAMES } from '../formats/mapsFile.js';
import { PURCHASE_RECTS, PURCHASE_PANEL_X, PURCHASE_PANEL_Y } from './bankPurchaseWindow.js';
import { TRANSPORT_MODES } from '../travel/transport.js';
import { POTION_RECTS } from './potionMakerWindow.js';
import { ITEM_RECTS, TAB_PAGES } from './itemMakerWindow.js';
import { enchantmentName, enchantmentParams, enchantmentParamName, PARAM_NONE } from '../magic/enchantmentCatalogue.js';
import {
  SPELL_MAKER_RECTS, SPELL_MAKER_TIPS, EFFECT_NAME_PANELS, TARGET_BUTTONS, ELEMENT_BUTTONS,
  EDITOR_RECTS, EDITOR_RAMP_RECT, SPINNER_UP, SPINNER_DOWN, spinnerPart,
} from './spellMakerWindow.js';
import { flagOfIndex, spinnerRange } from '../magic/spellMaker.js';
import { SPELLBOOK_RECTS, spellPointCost, spellEffects } from './spellbookWindow.js';
import { effectWords, spellFrame } from './enhancedSpellbook.js';
import { totalGoldAmount } from '../justice/court.js';
import { SPELL_ICON_TOTAL } from './spellIcons.js';
import { fortuneTempleLabel } from '../rp/rolls/fortunes.js';   // BUNNYFALL RP-ROLLS

const at = (win, rect, ox = 0, oy = 0) => () => { const [x, y] = centreOf(rect, ox, oy); win.click(x, y); };
const serviceArtEnabled = () => !isOnlinePage() && pageHas('bankart');
const servicePicture = (src, cls) => ({ type: 'picture', src, cls, alt: '' });

const guild = {
  kind: 'guild',
  view(w) {
    const member = !!w.hooks.member?.();
    const press = (r) => at(w, r, GUILD_X, GUILD_Y);
    const needs = member ? (w.hooks.rankNeeds?.() ?? null) : (w.hooks.wayBack?.() ?? null);
    const title = w.hooks.title?.() ?? t('enhancedPorts.guild.hall', 'Guild Hall');
    const clerk = illustratedUiOn() && Object.keys(GUILD_CLERK_ART)
      .find(key => title.toLowerCase().includes(key));
    return {
      title, sub: member ? t('enhancedPorts.guild.member', 'Member') : t('enhancedPorts.guild.notMember', 'Not a member'), size: 'narrow',
      blocks: [clerk ? servicePicture(dialFileUrl(GUILD_CLERK_ART[clerk].url.slice('./art/'.length)), 'port-clerk-portrait') : null,
        ...(needs ? [{ type: 'text', rows: needs, scroll: true }] : []), { type: 'actions', layout: 'column', items: [
        ...(member ? [] : [{ label: t('enhancedPorts.guild.join', 'Join guild'), act: press(GUILD_RECTS.join), primary: true }]),
        { label: 'Talk', act: press(GUILD_RECTS.talk) },
        { label: serviceLabel(w.hooks.service?.()) || t('enhancedPorts.guild.service', 'Service'), act: press(GUILD_RECTS.service), primary: member },
        ...(w.hooks.healCurse ? [{ label: HEAL_CURSE_ROW, act: () => w._healCurse() }] : []),
        ...(w.hooks.fortune ? [{ label: fortuneTempleLabel(), act: () => w._fortune() }] : []),   // BUNNYFALL RP-ROLLS
        ...(w.hooks.dusk ? [{ label: w.hooks.dusk.label(), act: () => w._dusk() }] : []),   // BUNNYFALL Dusk Dungeons
        ...(w.hooks.prayer ? [{ label: w.hooks.prayer.label(), act: () => w._prayer() }] : []),   // BUNNYFALL Devotion
        ...(w.hooks.work ? [{ label: w.hooks.work.label(), act: () => w._work() }] : []),   // BUNNYFALL hall work
        ...(w.hooks.reforge ? [{ label: REFORGE_ROW, act: () => w._reforge() }] : []),
        ...(!w.hooks.reforge && w.hooks.lift ? [{ label: LIFT_ROW, act: () => w._lift() }] : []),
        ...(member && w.hooks.leave ? [{ label: LEAVE_ROW, act: () => w._leave() }] : []),
      ] }],
      foot: [{ label: 'Exit', act: press(GUILD_RECTS.exit) }],
    };
  },
};

const coven = {
  kind: 'coven',
  view(w) {
    const press = (r) => at(w, r, COVEN_PANEL_X, COVEN_PANEL_Y);
    return {
      title: t('enhancedPorts.coven.title', "Witches' Coven"), sub: t('enhancedPorts.coven.sub', 'The daedra answer here'), size: 'narrow',
      blocks: [{ type: 'actions', layout: 'column', items: [
        { label: 'Talk', act: press(COVEN_RECTS.talk) },
        { label: t('enhancedPorts.coven.summon', 'Summon daedra'), act: press(COVEN_RECTS.summon), primary: true },
        { label: 'Quest', act: press(COVEN_RECTS.quest) },
        ...(w.hooks.prayer ? [{ label: w.hooks.prayer.label(), act: () => w._prayer() }] : []),   // BUNNYFALL Devotion
      ] }],
      foot: [{ label: 'Exit', act: press(COVEN_RECTS.exit) }],
    };
  },
};

const BANK_FIELD_LABEL = Object.freeze({
  [TRANSACTION_TYPE.Depositing_gold]: 'Amount to deposit',
  [TRANSACTION_TYPE.Withdrawing_gold]: 'Amount to withdraw',
  [TRANSACTION_TYPE.Withdrawing_Letter]: 'Letter of credit for',
  [TRANSACTION_TYPE.Repaying_loan]: 'Amount to repay',
  [TRANSACTION_TYPE.Borrowing_loan]: 'Amount to borrow',
  [MARKS_ENTRY]: 'Argents to sell',
});
const bank = {
  kind: 'bank',
  view(w) {
    const press = (name) => at(w, BANK_RECTS[name], BANK_PANEL_X, BANK_PANEL_Y);
    const L = w.labels();
    const busy = w.transactionType !== TRANSACTION_TYPE.None;
    const btn = (name, label, extra = {}) => ({ label, act: press(name), disabled: busy || (w.enabled ? w.enabled(name) === false : false), ...extra });
    const city = w.hooks.cityName?.();
    const empire = isOnlinePage();
    const illustrated = illustratedUiOn();
    const here = REGION_NAMES[w.region];
    const gold = goldRegion(w.accounts ?? [], w.region), one = empire && gold === EMPIRE_ACCOUNT_REGION;
    const elsewhere = (w.accounts ?? []).flatMap((a, i) => (i !== gold && a?.accountGold > 0 ? [[t('enhancedPorts.bank.bankedIn', 'Banked in {region}', { region: REGION_NAMES[i] ?? 'another region' }), String(a.accountGold)]] : []));
    return {
      title: empire ? t('enhancedPorts.bank.bankOf', 'Bank of {name}', { name: EMPIRE_BANK_OF }) : city ? t('enhancedPorts.bank.bankOf', 'Bank of {name}', { name: city }) : t('enhancedPorts.bank.title', 'The Bank'), sub: (empire ? city || w.hooks.regionName?.() : w.hooks.regionName?.()) ?? '', size: 'medium',
      blocks: [
        illustrated ? { type: 'cols', cls: 'port-bank-illustrations', cols: [
          [{ type: 'group', cls: 'port-bank-art-card', title: t('enhancedPorts.bank.accountLedger', 'Account ledger'), blocks: [
            { ...servicePicture(grimoireDeskUrl(), 'port-bank-ledger'), paint: cv => paintBankArt(cv, false) },
            { type: 'stats', items: [[one ? t('enhancedPorts.bank.empireAccount', 'Empire account') : here ? t('enhancedPorts.bank.accountIn', 'Account in {here}', { here }) : t('enhancedPorts.bank.accountBalance', 'Account balance'), L.account], ...elsewhere] },
            { type: 'actions', layout: 'column', items: [btn('withdrawGold', t('enhancedPorts.bank.withdrawGold', 'Withdraw gold')), btn('withdrawLetter', t('enhancedPorts.bank.letterOfCredit', 'Letter of credit'))] },
          ] }],
          [{ type: 'group', cls: 'port-bank-art-card', title: t('enhancedPorts.bank.cashOnHand', 'Cash on hand'), blocks: [
            { ...servicePicture(dialFileUrl('grimoire-dial-chest.png'), 'port-bank-vault'), paint: cv => paintBankArt(cv, true) },
            { type: 'stats', items: [[t('enhancedPorts.bank.goldCarried', 'Gold carried'), L.inventory]] },
            { type: 'actions', layout: 'column', items: [btn('depositGold', t('enhancedPorts.bank.depositGold', 'Deposit gold')), btn('depositLetters', t('enhancedPorts.bank.depositLetters', 'Deposit letters'))] },
          ] }],
        ] } : null,
        { type: 'stats', items: [
          ...(illustrated ? [] : [[one ? t('enhancedPorts.bank.empireAccount', 'Empire account') : here ? t('enhancedPorts.bank.accountIn', 'Account in {here}', { here }) : t('enhancedPorts.bank.accountBalance', 'Account balance'), L.account], ...elsewhere, [t('enhancedPorts.bank.goldCarried', 'Gold carried'), L.inventory]]),
          [t('enhancedPorts.bank.loanOwed', 'Loan owed'), L.loanDue, Number(L.loanDue) > 0 ? 'warn' : ''], [empire ? t('enhancedPorts.bank.loanDue', 'Loan due') : t('enhancedPorts.bank.loanDueBy', 'Loan due by'), L.loanByFull ?? L.loanBy],
        ] },
        busy ? { type: 'field', label: BANK_FIELD_LABEL[w.transactionType] ?? t('enhancedPorts.bank.amount', 'Amount'), value: w.value, active: true, numeric: true } : null,
        { type: 'cols', cls: illustrated ? 'port-bank-services' : '', cols: [
          ...(!illustrated ? [[{ type: 'group', title: 'Gold', blocks: [{ type: 'actions', layout: 'column', items: [
            btn('depositGold', t('enhancedPorts.bank.depositGold', 'Deposit gold')), btn('withdrawGold', t('enhancedPorts.bank.withdrawGold', 'Withdraw gold')),
            btn('depositLetters', t('enhancedPorts.bank.depositLetters', 'Deposit letters')), btn('withdrawLetter', t('enhancedPorts.bank.letterOfCredit', 'Letter of credit')),
          ] }] }]] : []),
          [{ type: 'group', title: 'Loans', blocks: [{ type: 'actions', layout: 'column', items: [
            btn('loanRepay', t('enhancedPorts.bank.repayLoan', 'Repay loan')), btn('loanBorrow', 'Borrow'),
          ] }] }],
          [{ type: 'group', title: 'Property', blocks: [{ type: 'actions', layout: 'column', items: [
            btn('buyHouse', t('enhancedPorts.bank.buyHouse', 'Buy house')), btn('sellHouse', t('enhancedPorts.bank.sellHouse', 'Sell house')),
            btn('buyShip', t('enhancedPorts.bank.buyShip', 'Buy ship')), btn('sellShip', t('enhancedPorts.bank.sellShip', 'Sell ship')),
          ] }] }],
        ] },
        w.hooks.accountVault?.() ? { type: 'group', title: t('enhancedPorts.bank.accountVault', 'Account vault'), blocks: [{ type: 'actions', layout: 'column', items: [
          { label: t('enhancedPorts.bank.openVault', 'Open the vault'), act: () => w.hooks.openAccountVault?.(), disabled: !!w.box },
        ] }] } : null,
        w.hooks.marks && w.hooks.marks.open() === true ? { type: 'group', title: t('enhancedPorts.bank.imperialArgents', 'Imperial Argents'), cls: 'port-argent', blocks: [
          { type: 'stats', items: [
            [t('enhancedPorts.bank.argentsHeld', 'Argents held'), marksText(w.hooks.marks.balance() ?? 0)],
            [t('enhancedPorts.bank.soldToday', 'Sold today'), marksText(w.hooks.marks.today()?.exchanged ?? 0)],
          ] },
          { type: 'text', rows: [`Today: combat ${(w.hooks.marks.today()?.combat ?? 0)}, loot ${(w.hooks.marks.today()?.found ?? 0)}, gathering ${(w.hooks.marks.today()?.gathered ?? 0)}. The Bank pays ${MARKS_BANK.goldPerMark} gold for each Imperial Argent.`] },
          { type: 'actions', layout: 'column', items: [
            { label: w.hooks.marks.pending() ? t('enhancedPorts.bank.countingSale', 'Counting a sale...') : t('enhancedPorts.bank.sellArgents', 'Sell Imperial Argents'), act: () => w._button('sellMarks'), disabled: !w.enabled('sellMarks') },
          ] },
        ] } : null,
      ],
      foot: busy
        ? [{ label: 'Confirm', key: 'Enter', primary: true, act: () => w.input('Enter') },
          { label: 'Cancel', act: () => { w.transactionType = TRANSACTION_TYPE.None; w.value = ''; } }]
        : [{ label: 'Exit', act: press('exit') }],
    };
  },
};

const bankPurchase = {
  kind: 'bankpurchase',
  view(w) {
    const press = (r) => at(w, r, PURCHASE_PANEL_X, PURCHASE_PANEL_Y);
    const items = w.items();
    return {
      title: w.isShips ? t('enhancedPorts.purchase.shipsForSale', 'Ships for sale') : t('enhancedPorts.purchase.housesForSale', 'Houses for sale'), size: 'narrow',
      blocks: [illustratedUiOn() ? servicePicture(dialFileUrl('grimoire-dial-chest.png'), 'port-property-art') : null,
      { type: 'rows', key: 'sale', maxHeight: 320, empty: t('enhancedPorts.purchase.nothingForSale', 'Nothing is for sale here.'),
        items: items.map((it, i) => ({ label: w.priceText(it), on: i === w.selected, act: () => { w.selected = i; } })) }],
      foot: [
        { label: 'Buy', key: 'B', primary: true, disabled: w.selected < 0, act: press(PURCHASE_RECTS.buy) },
        { label: 'Exit', act: press(PURCHASE_RECTS.exit) },
      ],
    };
  },
};

const transport = {
  kind: 'transport',
  view(w) {
    const pick = (mode) => () => w._pick(mode);
    return {
      title: 'Transport', sub: t('enhancedPorts.transport.sub', 'How will you travel?'), size: 'narrow',
      blocks: [{ type: 'actions', layout: 'column', items: [
        { label: t('enhancedPorts.transport.onFoot', 'On foot'), act: pick(TRANSPORT_MODES.Foot) },
        { label: 'Horse', act: pick(TRANSPORT_MODES.Horse), disabled: !w.enabled.horse, title: w.enabled.horse ? '' : t('enhancedPorts.transport.noHorse', 'You own no horse') },
        { label: 'Cart', act: pick(TRANSPORT_MODES.Cart), disabled: !w.enabled.cart, title: w.enabled.cart ? '' : t('enhancedPorts.transport.noCart', 'You own no cart') },
        { label: 'Ship', act: pick(TRANSPORT_MODES.Ship), disabled: !w.enabled.ship, title: w.enabled.ship ? '' : t('enhancedPorts.transport.noShip', 'No ship is at hand') },
      ] }],
      foot: [{ label: 'Exit', act: () => w.input('Escape') }],
    };
  },
};

const daedra = {
  kind: 'daedra',
  view(w) {
    const asking = w.lastChunk && !w.answerGiven;
    const last = w.lastChunk && w.answerGiven;
    return {
      title: w.hooks.daedraName?.() ?? t('enhancedPorts.daedra.answers', 'A daedra answers'), size: 'wide',
      blocks: [
        { type: 'canvas', paint: (cv) => paintFrame(cv, w.player?.frame) },
        { type: 'text', center: true, rows: w.chunk ?? [] },
      ],
      foot: asking
        ? [{ label: 'Accept', key: 'Y', primary: true, act: () => w.input('KeyY') }, { label: 'Refuse', key: 'N', act: () => w.input('KeyN') }]
        : [{ label: last ? t('enhancedPorts.common.close', 'Close') : t('enhancedPorts.common.continue', 'Continue'), primary: true, act: () => w.click(0, 0) }],
    };
  },
};

const tile = (item, act, extra = {}) => ({
  label: itemName(item), icon: itemIconUrl(item), badge: (item?.stackCount ?? 1) > 1 ? item.stackCount : '', act, ...extra,
});
const potionMaker = {
  kind: 'potion',
  view(w) {
    const pot = w.cauldron ?? [];
    const cauldron = pot.map((it, i) => tile(it, () => w._removeFromCauldron(i), { sub: t('enhancedPorts.potion.takeOut', 'Take out') }));
    return {
      title: t('enhancedPorts.potion.title', 'Potion Maker'), sub: w.nameLabel ? `Recipe: ${w.nameLabel}` : t('enhancedPorts.potion.chooseIngredients', 'Choose ingredients, or a known recipe'), size: 'wide',
      blocks: [
        { type: 'stats', items: [['Gold', String(w.hooks.gold?.() ?? 0)], [t('enhancedPorts.potion.inCauldron', 'In the cauldron'), `${pot.length} / 8`]] },
        { type: 'cols', template: 'minmax(0, 3fr) minmax(0, 2fr)', cols: [
          [{ type: 'tiles', title: t('enhancedPorts.potion.yourIngredients', 'Your ingredients'), key: 'ingr', maxHeight: 300, empty: t('enhancedPorts.potion.noIngredients', 'You carry no ingredients.'),
            items: w.ingredients().map((it) => tile(it, () => w._addToCauldron(it), { disabled: pot.length >= 8 })) }],
          [{ type: 'tiles', title: 'Cauldron', key: 'pot', maxHeight: 300, empty: t('enhancedPorts.potion.cauldronEmpty', 'The cauldron is empty.'), items: cauldron },
            { type: 'actions', layout: 'row', items: [
              { label: 'Recipes', key: 'R', act: at(w, POTION_RECTS.recipes) },
              { label: 'Mix', key: 'M', primary: true, disabled: !pot.length, act: at(w, POTION_RECTS.mix) },
            ] }],
        ] },
      ],
      foot: [{ label: 'Exit', act: at(w, POTION_RECTS.exit) }],
    };
  },
};

const TAB_WORDS = Object.freeze({ WeaponsAndArmor: 'Weapons & armor', MagicItems: 'Magic items', ClothingAndMisc: 'Clothing & misc', Ingredients: 'Ingredients' });
const enchantRows = (w, list) => list.map((e) => {
  const secondary = enchantmentParams(e.type).length > 0 && e.param !== PARAM_NONE ? enchantmentParamName(e.type, e.param) : '';
  const forced = (e.parentEnchantment ?? 0) !== 0;
  const kept = e.kept === true;
  // A row the piece already holds is removed for gold on a second press; a row it forced goes with its power.
  if (kept && !forced) {
    const armed = w.armed === e.at;
    return { label: enchantmentName(e.type), sub: secondary, muted: !armed, on: armed,
      value: armed ? t('enhancedPorts.itemMaker.removeSure', 'Sure? Press again') : t('enhancedPorts.itemMaker.removeFor', '\u2715 {price} {currency}', { price: w.removalPrice(), currency: w.removalCurrency() }),
      hint: t('enhancedPorts.itemMaker.removeOwn', 'Remove this enchantment for {price} {currency}', { price: w.removalPrice(), currency: w.removalCurrency() }), act: () => w._pressKept(e) };
  }
  return { label: enchantmentName(e.type), sub: secondary, muted: forced || kept, hint: kept ? t('enhancedPorts.itemMaker.pieceOwn', 'The piece\'s own') : forced ? t('enhancedPorts.itemMaker.addedWithPower', 'Added with its power') : t('enhancedPorts.itemMaker.remove', 'Remove'),
    act: forced ? null : () => w._removeRow(e) };
});
const itemMaker = {
  kind: 'itemmaker',
  view(w) {
    const L = w.labels();
    const sel = w.selected;
    const shown = w._lists();
    return {
      title: t('enhancedPorts.itemMaker.title', 'Item Enchanter'), sub: sel ? `Enchanting ${w.itemName || itemName(sel)}` : t('enhancedPorts.itemMaker.chooseItem', 'Choose an item to enchant'), size: 'wide',
      blocks: [
        { type: 'stats', items: [['Gold', L.availableGold], [t('enhancedPorts.itemMaker.goldCost', 'Gold cost'), L.goldCost], [t('enhancedPorts.itemMaker.enchantmentPoints', 'Enchantment points'), L.enchantmentCost]] },
        { type: 'cols', template: 'minmax(0, 5fr) minmax(0, 6fr)', cols: [
          [{ type: 'chips', items: TAB_PAGES.map((t, i) => ({ label: TAB_WORDS[t] ?? t, on: w.tab === t,
            act: at(w, ITEM_RECTS[['weaponsAndArmor', 'magicItems', 'clothingAndMisc', 'ingredients'][i]]) })) },
          { type: 'tiles', key: 'items', maxHeight: 300, empty: t('enhancedPorts.itemMaker.nothingOfKind', 'Nothing of that kind in your pack.'),
            items: w.items().map((it) => tile(it, () => w._selectItem(it), { on: it === sel })) }],
          [{ type: 'group', cls: 'port-card', blocks: [
            sel ? { type: 'tiles', list: true, key: 'sel', items: [tile(sel, () => w._deselect(), { sub: t('enhancedPorts.itemMaker.putBack', 'Put it back') })] }
              : { type: 'text', center: true, rows: [t('enhancedPorts.itemMaker.noItem', 'No item chosen.')] },
            { type: 'field', label: 'Name', value: w.itemName, placeholder: sel ? itemName(sel) : '', button: { label: 'Rename', disabled: !sel, act: at(w, ITEM_RECTS.nameItem) } },
            ...(sel ? [{ type: 'text', rows: [t('enhancedPorts.itemMaker.nameHint', 'Naming is free. The item shows your name exactly as you type it, and a crafted piece\'s card still says who made it. Leave the name empty to go back to the original name.')] }] : []),
          ] },
          { type: 'cols', cols: [
            [{ type: 'rows', title: 'Powers', key: 'pow', maxHeight: 170, empty: t('enhancedPorts.itemMaker.noPowers', 'No powers yet.'), items: enchantRows(w, shown.powers) },
              { type: 'actions', layout: 'row', items: [{ label: t('enhancedPorts.itemMaker.addPower', 'Add power'), act: at(w, ITEM_RECTS.powersButton), disabled: !sel }] }],
            [{ type: 'rows', title: t('enhancedPorts.itemMaker.sideEffects', 'Side effects'), key: 'side', maxHeight: 170, empty: t('enhancedPorts.itemMaker.noSideEffects', 'No side effects.'), items: enchantRows(w, shown.sideEffects) },
              { type: 'actions', layout: 'row', items: [{ label: t('enhancedPorts.itemMaker.addSideEffect', 'Add side effect'), act: at(w, ITEM_RECTS.sideEffectsButton), disabled: !sel }] }],
          ] }],
        ] },
      ],
      foot: [
        { label: w.renameOnly?.() ? t('enhancedPorts.itemMaker.saveName', 'Save name') : 'Enchant', primary: true, disabled: !sel, act: at(w, ITEM_RECTS.enchant) },
        { label: 'Exit', act: at(w, ITEM_RECTS.exit) },
      ],
    };
  },
};

const EDITOR_ROWS = Object.freeze([
  ['Duration', [['durationBase', 'Base'], ['durationMod', 'Plus'], ['durationPerLevel', 'Per level']]],
  ['Chance', [['chanceBase', 'Base'], ['chanceMod', 'Plus'], ['chancePerLevel', 'Per level']]],
  ['Magnitude', [['magnitudeBaseLow', 'Base min'], ['magnitudeBaseHigh', 'Base max'], ['magnitudeLevelBase', 'Plus min'],
    ['magnitudeLevelHigh', 'Plus max'], ['magnitudePerLevel', 'Per level']]],
]);
function spellEditorView(w) {
  const ed = w.editor;
  const slot = ed.deps.slot;
  const live = (fn) => (...a) => (w.editor === ed ? fn(...a) : undefined);
  const spin = (field, label) => {
    const range = spinnerRange(field, slot?.key, slot?.settings, slot?.ramp === true);
    return { type: 'spinner', label, value: slot?.settings?.[field] ?? 0, disabled: !ed.enabled(field),
      down: live(at(w, spinnerPart(EDITOR_RECTS[field], SPINNER_DOWN))), up: live(at(w, spinnerPart(EDITOR_RECTS[field], SPINNER_UP))),
      set: live((v) => ed.setValue(field, v)), min: range?.[0], max: range?.[1] };
  };
  return {
    title: ed.deps.effect?.name ?? t('enhancedPorts.spellMaker.effect', 'Effect'), sub: t('enhancedPorts.spellMaker.effectSettings', 'Effect settings'), size: 'medium',
    blocks: [
      { type: 'text', rows: ed.descriptionRows().map((r) => (typeof r === 'string' ? r : r?.text ?? '')) },
      ...EDITOR_ROWS.map(([title, fields]) => ({ type: 'group', title, cls: 'port-spins', blocks: [...fields.map(([f, l]) => spin(f, l)),
        ...(title === 'Duration' && ed.canRamp() ? [{ type: 'check', label: t('spellMaker.rampLabel', 'Ramp up'), on: slot?.ramp === true, act: live(at(w, EDITOR_RAMP_RECT)),
          title: t('spellMaker.rampTip', 'Damage starts at zero and climbs to full strength with 40% of the duration remaining. Costs less than steady damage.') }] : [])] })),
      { type: 'stats', items: [[t('enhancedPorts.spellMaker.spellPointCost', 'Spell point cost'), String(ed.cost())]] },
    ],
    foot: [{ label: 'Done', primary: true, act: at(w, EDITOR_RECTS.exit) }],
  };
}
function iconPickerView(w) {
  const p = w.picker;
  const choose = (i) => () => { p.selectedIcon = { key: null, index: i }; p._close(); };
  return {
    title: t('enhancedPorts.spellMaker.chooseIcon', 'Choose an icon'), size: 'medium',
    blocks: [{ type: 'iconGrid', key: 'icons', items: Array.from({ length: SPELL_ICON_TOTAL }, (_, i) => ({
      icon: spellIconUrl(i), label: String(i + 1), on: i === w.icon, act: choose(i), title: `Icon ${i + 1}` })) }],
    foot: [{ label: 'Cancel', key: 'Esc', act: () => p.cancel() }],
  };
}
const spellMaker = {
  kind: 'spellmaker',
  view(w) {
    if (w.editor) return spellEditorView(w);
    if (w.picker && w.picker === w.iconPicker) return iconPickerView(w);
    const L = w.labels();
    const R = SPELL_MAKER_RECTS;
    const slots = [0, 1, 2].map((i) => {
      const eff = w.effectOf(w.slots[i]);
      return { label: eff ? eff.name : t('enhancedPorts.spellMaker.emptySlot', 'Empty slot'), sub: eff ? t('enhancedPorts.spellMaker.editOrRemove', 'Edit or remove') : '', muted: !eff,
        act: eff ? at(w, EFFECT_NAME_PANELS[i]) : null };
    });
    const full = w.firstFreeSlot() === -1;
    return {
      title: 'Spellmaker', sub: w.name ? `\u201c${w.name}\u201d` : t('enhancedPorts.spellMaker.unnamedSpell', 'An unnamed spell'), size: 'wide',
      blocks: [
        { type: 'stats', items: [['Gold', L.money], [t('enhancedPorts.itemMaker.goldCost', 'Gold cost'), L.goldCost], [t('enhancedPorts.spellMaker.spellPointCost', 'Spell point cost'), L.spellPointCost], [t('enhancedPorts.spellMaker.maxSpellPoints', 'Your max spell points'), L.maxSpellPoints]] },
        { type: 'cols', template: 'minmax(0, 3fr) minmax(0, 2fr)', cols: [
          [{ type: 'rows', title: 'Effects', key: 'fx', items: slots },
            { type: 'actions', layout: 'row', items: [{ label: t('enhancedPorts.spellMaker.addEffect', 'Add effect'), disabled: full, act: at(w, R.addEffect) }] },
            { type: 'field', label: 'Name', value: w.name, placeholder: 'Unnamed', button: { label: t('enhancedPorts.spellMaker.nameSpell', 'Name spell'), act: at(w, R.nameSpell) } }],
          [{ type: 'chips', label: 'Target', items: TARGET_BUTTONS.map((k, i) => ({ label: SPELL_MAKER_TIPS[k], on: w.rangeType === i,
            disabled: !(w.allowedTargets & flagOfIndex(i)), act: at(w, R[k]) })) },
          { type: 'chips', label: 'Element', items: ELEMENT_BUTTONS.map((k, i) => ({ label: SPELL_MAKER_TIPS[k].replace(' based', ''), on: w.element === i,
            disabled: !(w.allowedElements & flagOfIndex(i)), act: at(w, R[k]) })) },
          { type: 'group', title: 'Icon', cls: 'port-iconrow', blocks: [
            { type: 'picture', src: spellIconUrl(w.icon), alt: String(w.icon + 1), cls: 'port-spellicon' },
            { type: 'actions', layout: 'row', items: [
              { label: '\u2039', act: at(w, R.previousIcon), title: t('enhancedPorts.spellMaker.previousIcon', 'Previous icon') },
              { label: 'Choose', act: at(w, R.selectIcon) },
              { label: '\u203a', act: at(w, R.nextIcon), title: t('enhancedPorts.spellMaker.nextIcon', 'Next icon') },
            ] },
          ] }],
        ] },
      ],
      foot: [
        { label: t('enhancedPorts.spellMaker.buySpell', 'Buy spell'), primary: true, act: at(w, R.buySpell) },
        { label: t('enhancedPorts.spellMaker.newSpell', 'New spell'), act: at(w, R.newSpell) },
        { label: 'Exit', act: at(w, R.exit) },
      ],
    };
  },
};

const SB_X = (320 - SPELLBOOK_RECTS.main[2]) / 2, SB_Y = (200 - SPELLBOOK_RECTS.main[3]) / 2;
function priceOfRow(w, i) {
  const was = w.selectedIndex;
  w.selectedIndex = i;
  try { return w.tradePrice(); } finally { w.selectedIndex = was; }
}
const spellShop = {
  kind: 'spellshop',
  view(w) {
    const rows = w._rows ?? [];
    const gold = totalGoldAmount(w.deps.entity);
    const shelf = rows.map((r, i) => {
      const price = priceOfRow(w, i);
      return { label: r.spell?.name ?? '', value: `${price} gp`, on: i === w.selectedIndex, muted: price > gold,
        hint: price > gold ? t('enhancedPorts.spellShop.moreThanYouHave', 'More than you have') : '',
        act: () => { if (w.selectedIndex !== i) { w.selectedIndex = i; w._click?.(); } } };
    });
    const sp = w.selected;
    const fr = spellFrame(sp);
    const fx = sp ? effectRowsOf(w, sp) : [];
    const price = sp ? w.tradePrice() : 0;
    const castSp = sp ? spellPointCost(sp, w.deps.castCost) : 0;
    const canPay = price <= gold;
    return {
      title: t('enhancedPorts.spellShop.title', 'Buy Spells'), sub: w.deps.shopName?.() || t('enhancedPorts.spellShop.sub', 'The guild\u2019s spells for sale'), size: 'wide',
      blocks: [
        { type: 'stats', items: [[t('enhancedPorts.spellShop.yourGold', 'Your gold'), `${gold} gp`], [t('enhancedPorts.spellShop.spellsOnOffer', 'Spells on offer'), String(rows.length)], ['Price', sp ? `${price} gp` : '-', canPay ? '' : 'port-warn']] },
        { type: 'cols', template: 'minmax(0, 5fr) minmax(0, 6fr)', cols: [
          [{ type: 'rows', title: t('enhancedPorts.spellShop.onShelf', 'On the shelf'), key: 'offer', items: shelf, maxHeight: 360, empty: t('enhancedPorts.spellShop.nothingForSale', 'Nothing for sale here.') }],
          sp ? [
            { type: 'group', title: sp.name, cls: 'port-iconrow', blocks: [
              { type: 'picture', src: spellIconUrl(sp.icon ?? 0), alt: sp.name, cls: 'port-spellicon' },
              { type: 'stats', items: [[t('enhancedPorts.spellShop.castingCost', 'Casting cost'), `${castSp} spell points`], ['Target', fr.target ?? '-'], ['Element', fr.element ?? '-']] },
            ] },
            { type: 'rows', title: 'Effects', key: 'fx', items: fx, empty: t('enhancedPorts.spellShop.noEffects', 'This spell has no effects.') },
            { type: 'text', rows: [canPay ? `${price} gold to learn it.` : `It costs ${price} gold. You have ${gold}.`] },
          ] : [{ type: 'text', center: true, rows: [t('enhancedPorts.spellShop.chooseSpell', 'Choose a spell on the shelf.')] }],
        ] },
      ],
      foot: [
        { label: sp ? `Buy for ${price} gp` : 'Buy', key: 'B', primary: true, disabled: !sp, act: () => w.buyButton() },
        { label: 'Leave', key: 'E', act: at(w, SPELLBOOK_RECTS.exit, SB_X, SB_Y) },
      ],
    };
  },
};
function effectRowsOf(w, sp) {
  return spellEffects(sp).slice(0, 3).map((e, k) => {
    const wd = effectWords(e);
    const name = wd ? [wd.group, wd.subgroup].filter(Boolean).join(' ') : t('enhancedPorts.spellShop.effect', 'Effect');
    return { label: name, sub: wd?.parts?.join(' \u00b7 ') ?? '', hint: t('enhancedPorts.spellShop.whatItDoes', 'What it does'),
      act: at(w, SPELLBOOK_RECTS.effect[k], SB_X, SB_Y) };
  });
}

export const PORT_SPECS = Object.freeze({ guild, coven, bank, bankPurchase, transport, daedra, potionMaker, itemMaker, spellMaker, spellShop });

export function enhancedWindow(win, kind) {
  const spec = PORT_SPECS[kind];
  if (!spec || !win || typeof document === 'undefined') return win;
  return portWindow(win, spec);
}
