import { overlayOpen } from './enhancedOverlays.js';
import { isTextEntryTarget, swallowBrowserKey } from './input.js';
import { isTouchDevice } from './touch.js';
import { PARTY_MAX } from '../net/wire.js';
import { customSkinsOn, skinHiddenFor, setSkinHidden } from '../characters/skinHide.js';
import { setPref } from './uiPrefs.js';
import { lastOnlineText, PARTY_GREEN_CSS, FRIEND_CSS } from '../net/social.js';
import { NAME_ORDER } from '../net/roster.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { accountRefusalText, handleShapeOk, HANDLE_MAX_LEN } from '../net/accountClient.js';
import { letterAgeText, replySubject } from '../net/mail.js';
import { LETTER_SUBJECT_MAX, LETTER_BODY_MAX, LETTER_LINES_MAX, cleanBody } from '../net/letterLaw.js';
import {
  GUILD_FOUND_GOLD, GUILD_FOUND_RENOWN, GUILD_MEMBERS_MAX, GUILD_NAME_MAX, GUILD_RANK_NAME_MAX, GUILD_RANK_NAMES,
  guildMay, guildMayMove, guildOutranks, guildNameOf, guildTagOf, guildRankNamesOf, GUILD_MOVE_MAX,
  GUILD_RANK_MASTER, GUILD_RANK_OFFICER, GUILD_RANK_RECRUIT, GUILD_RENAME_GOLD,
} from '../net/guildLaw.js';
import { VAULT_RANK_DEFAULTS, VAULT_LIMIT_CHOICES, GUILD_VAULT_SLOTS, vaultStandingText, vaultMayTake, vaultMayPut } from '../net/guildVaultLaw.js';
import { tradeRefusal } from '../trade/tradePack.js';
import { isLocked } from '../items/itemLock.js';
import { GUILD_DEPOSIT_UNSURE, guildMemberOnline, guildSeenText } from '../net/guildBook.js';
import { LETTER_OF_CREDIT_TEXT } from '../trade/tradeModes.js';
import { writMay, guildMoveOk, writBudgetOk, GUILD_STORES_MAX, WRIT_BUDGET_MAX } from '../net/writLaw.js';
import { guildRankLines, GUILD_RANK_ACTS_NOTE } from '../net/guildPowers.js';
import { STORES_MAX } from '../net/professionLaw.js';
import { marksText, MARKS_FAUCETS, MARKS_MAX } from '../net/marksLaw.js';
import { glyphBadges, glyphSvgNode, titleBadge } from './playerBadge.js';
import { HERALDRY_COLOURS, HERALDRY_DEVICES, HERALDRY_UNHELD, HERALDRY_CHANGE_DRAKES, heraldryOf, heraldrySame, heraldryText, heraldryDeviceName,
  HERALDRY_DIVISIONS, HERALDRY_DIVISION_NAMES, heraldryColourOf, heraldryInk } from '../net/heraldryLaw.js';
import { bannerSvg, shieldSvg } from './heraldryArt.js';
import { GUILD_HALL_PRICE_MULT, GUILD_HALL_ENTRIES, GUILD_HALL_ENTRY_WORDS, hallMay } from '../net/hallLaw.js';
import { homeSaleRefund } from '../net/homeLaw.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { CHARTER_COMPANIES_MAX, charterNameOf, charterWordText } from '../net/charterLaw.js';
import { TERRITORY_YIELD_PCT, territoryKeepXp } from '../net/territoryLaw.js';
import { TROOPS, ROUTES, SUPPLIES, ROUTE_KEYS, garrisonWordText, troopOf, dismissFit, orderedTotal, marchMix, marchPushPx, marchLoss, marchSaved, patrolReachPx, patrolSlowPx } from '../net/garrisonLaw.js';
import { farmChoreDoneText } from '../guilds/farmDoor.js';
import { callingNodes } from '../guilds/callingNodes.js';
import { CROPS, CHORE_BONUS, farmWordText, cropOf } from '../net/farmLaw.js';
import { wagonItemName } from '../travel/wagonKinds.js';
import { noteFirstUse } from './tutorials.js';
import { t } from './textManager.js';
import { companyRenameCost } from '../net/bunnyGuildLaw.js';
import { bunnyMembershipOf } from '../guilds/bunnyMembership.js';
import { storeFilterAccepts, storeRarityAccepts, storeQuery, storeFilterOptions, storeRarityOptions } from './storeFilter.js';
import { showItemHover, hideItemHover } from './enhancedInventory.js';
import { playerEntity } from '../characters/playerEntity.js';
import { itemLongName } from '../items/itemInfo.js';
import { LOOSE_ORIGIN } from '../net/bagLaw.js';
import { walledText } from './storesWalled.js';
import { chatDock } from './chatDrawer.js';

const GUILD_BESIDE_MIN = 362;

export const ITEM_CARD = Object.freeze({
  show: (rec, row, { asked = false } = {}) => { showItemHover(rec, { entity: playerEntity }, row, 'shop', { asked }); },
  hide: () => hideItemHover(),
});
export const vaultRowName = (row) => String(wagonItemName(row?.rec) ?? (row?.rec?.group ? itemLongName(row.rec) : row?.name) ?? t('social.vault.anItem', 'an item'));
const childOfClass = (n, cls) => {
  if (String(n?.className ?? '').split(/\s+/).includes(cls)) return n;
  for (const c of n?.children ?? []) { const f = childOfClass(c, cls); if (f) return f; }
  return null;
};
const within = (n, anc) => { for (let x = n; x; x = x.parentNode ?? x.parent) if (x === anc) return true; return false; };
export function vaultRowAccepts(row, f) {
  const rec = row?.rec ?? {};
  const q = storeQuery(f?.query);
  const name = vaultRowName(row).toLowerCase();
  return storeFilterAccepts(rec, f?.cat ?? 'all') && storeRarityAccepts(rec, f?.rarity ?? 'all') && (!q || name.includes(q));
}
const vaultPieceName = (it) => String(wagonItemName(it) ?? it?.name ?? t('social.vault.pieceAnItem', 'an item'));

export const SOCIAL_STYLE_ID = 'dagger-social-style';

export const SOCIAL_NOTE_MS = 2500;
export const SOCIAL_CONFIRM_MS = 4000;
export const NO_FRIENDS_TEXT = 'No friends yet. Click a name in the chat roster, or press the interact key on a player.';
export const NO_PARTY_TEXT = 'You are not in a party.';
export const TRY_AGAIN_TEXT = 'Try again in a moment';
export const LETTER_KEPT_NOTE = 'A copy is in your journal, under Notes.';
export const LETTER_KEEP_FAILED_TEXT = 'Your journal cannot save it right now.';
export const NO_LETTERS_TEXT = 'No letters yet. Letters sent while you are away wait here.';
export const LETTERS_SIGNED_OUT_TEXT = 'Sign in to an account to send and read letters.';
export const LETTERS_LOOKING_TEXT = 'Looking for letters...';
export const LETTERS_FRESH_MS = 30_000;
export const GUILD_SIGNED_OUT_TEXT = 'Sign in to an account to found or join a company.';
export const GUILD_LOOKING_TEXT = 'Looking for your company...';
export const GUILD_NONE_TEXT = 'This character belongs to no company. Accept an invitation, or found one.';
export const GUILD_FOUND_COST_TEXT = `Founding a company costs ${GUILD_FOUND_GOLD.toLocaleString('en-US')} gold (from your purse, then this region's bank account) and Renown ${GUILD_FOUND_RENOWN}.`;
export const GUILD_GOLD_SHORT_TEXT = 'You do not have that much gold, even with this region\'s bank account.';
export const GUILD_HALL_NONE_TEXT = `Your company has no hall. The captain can buy one at any house's door with treasury gold, for its price plus ${Math.round((GUILD_HALL_PRICE_MULT - 1) * 100)}%.`;
export const guildHallGoldText = (hallGold, treasury) => guildRealmGoldText(hallGold, treasury, false);
export const guildRealmGoldText = (hallGold, treasury, hall = false) => (Number.isFinite(hallGold)
  ? `${hallGold.toLocaleString('en-US')} of the treasury's ${Number(treasury ?? 0).toLocaleString('en-US')} gold was put in by realm characters and can ${hall ? t('social.payForA', 'pay for a new name or tag') : t('social.buyAHall', 'buy a hall, or a new name or tag')}. Gold in a bank account cannot.`
  : null);
export const GUILD_PRIMER_LINES = Object.freeze([
  'Company members share a gold treasury, an Imperial Argents treasury and a vault for items. A company can also buy a hall under its own arms.',
  'Together they can hold seats of the Iliac Bay: a palace\'s or a crown\'s Charter, contested from that town\'s Notice Board.',
]);
export const GUILD_ELSEWHERE_TEXT = 'Seats and sieges are run from the Seat tab of a seat town\'s Notice Board, where you can also read its Chronicle. Company writs and contracts are posted from the Work tab of any Notice Board.';
export const guildPageWords = () => ({
  overview: t('social.guild.page.overview', 'The arms, the hall, and where the rest is run'),
  members: t('social.guild.page.members', 'The roster, its ranks, and invitations'),
  treasury: t('social.guild.page.treasury', 'Gold and Imperial Argents, and their ledgers'),
  vault: t('social.guild.page.vault', 'The pieces the company keeps'),
  stores: t('social.guild.page.stores', 'Materials, and the writ budget'),
  garrison: t('social.guild.page.garrison', 'Soldiers, their supplies and their orders'),
  farms: t('social.guild.page.farms', 'Farms in your territory, their crops and chores'),
  arms: t('social.guild.page.arms', 'The banner, the shield and the tag'),
  settings: t('social.guild.page.settings', 'A new name, the rank names, and leaving'),
});
export const guildOnlineText = (members, now) => t('social.guild.online', '{n, number} online', { n: (members ?? []).filter((m) => guildMemberOnline(m, now) === true).length });
const SOCIAL_LABEL = 'Friends and party';
const CLOSE_SOCIAL_LABEL = 'Close social';
export const GUILD_SMALL_QUERY = '(max-width: 760px), (max-height: 520px)';
export const guildPageNames = () => ({
  overview: t('social.guild.name.overview', 'Overview'), members: t('social.guild.name.members', 'Members'),
  treasury: t('social.guild.name.treasury', 'Treasury'), vault: t('social.guild.name.vault', 'Vault'),
  stores: t('social.guild.name.stores', 'Stores'), arms: t('social.guild.name.arms', 'Arms'),
  settings: t('social.guild.name.settings', 'Settings'),
});
export const GUILD_KEEPS_HEAD = 'Before the company can be disbanded';
export const GUILD_HOLD_CODES = Object.freeze(['guild-treasury', 'guild-stores', 'guild-writs', 'guild-writ-escrow', 'guild-contracts', 'guild-hall',
  'guild-vault', 'guild-seat', 'guild-battle', 'guild-patron', 'marks-full']);
export const GUILD_KEEPS_WORDS = Object.freeze({
  'marks-full': `The company's Imperial Argents go to you when it is disbanded, but your account cannot hold it (the most is ${MARKS_MAX.toLocaleString('en-US')} Imperial Argents). Spend some of yours first.`,
});
/**
 * @param {any} v
 * @param {readonly string[] | null} said
 */
export function guildKeepsOf(v, said) {
  const known = new Map([
    ['guild-master-leaves', false],
    ['guild-treasury', Number(v?.treasury ?? 0) > 0],
    ['guild-hall', !!v?.hall],
    ['guild-vault', (v?.vault?.used ?? 0) > 0],
  ]);
  const viewed = Array.isArray(v?.keeps) ? v.keeps : null;
  const told = (Array.isArray(said) ? said : []).filter((k) => !viewed || !GUILD_HOLD_CODES.includes(k));
  const out = [];
  for (const k of [...(viewed ?? []), ...told]) if (typeof k === 'string' && (known.has(k) ? known.get(k) : true) && !out.includes(k)) out.push(k);
  for (const [k, holds] of known) if (holds && !out.includes(k)) out.push(k);
  return out;
}
export const GUILD_HERALDRY_NONE_TEXT = 'Your company has no arms yet.';
const renameCost = () => companyRenameCost(GUILD_RENAME_GOLD, bunnyMembershipOf('adventurers')?.rank ?? -1);
export const GUILD_RENAME_COST_TEXT = `A new name or tag costs ${GUILD_RENAME_GOLD.toLocaleString('en-US')} gold from the treasury (gold put in by realm characters). You can rename again after two weeks. The old name is free for anyone at once.`;
export const guildRenameSoonText = (at, nowS) => {
  const days = Math.max(1, Math.ceil((at - nowS) / 86_400));
  return `The company was renamed recently. It can be renamed again in ${days} ${days === 1 ? 'day' : 'days'}.`;
};
export const GUILD_VAULT_REACH_TEXT = 'You can use the vault in any town. You can view it here, but items go in and out in town.';
export const GUILD_VAULT_EMPTY_TEXT = 'The vault is empty. Put an item in from your pack below.';
export function armsWhy(h) {
  if (!h) return t('social.armsToRaise', 'arms to raise');
  if (h.field === HERALDRY_UNHELD) return t('social.ashOnlyAs', 'Ash only as the border');
  if (h.field === h.border) return t('social.aBorderUnlike', 'a border unlike the field');
  const ink = h.charge ?? h.border;
  if (ink === h.field || (h.division && h.division !== 'plain' && ink === h.field2)) return t('social.aDeviceThat', 'a device that stands out from the field');
  if (h.division && h.division !== 'plain' && (h.field2 === h.field || h.field2 === HERALDRY_UNHELD)) return t('social.twoDifferentField', 'two different field colors, never Ash');
  if (h.division && h.division !== 'plain' && h.field2 === h.border) return t('social.aBorderUnlikeEither', 'a border unlike either field color');
  return t('social.armsTheRules', 'arms the rules allow');
}
export const guildDeedsText = (n) => `Company deeds today: ${Math.max(0, Number(n) || 0)}. When ${MARKS_FAUCETS.deed.members} members who joined at least ${Math.round(MARKS_FAUCETS.deed.tenureS / 86_400)} days ago defend the same town or close the same gate, the treasury earns ${marksText(MARKS_FAUCETS.deed.amount)}.`;
export const GUILD_LEDGER_WORDS = Object.freeze({ garrison: 'recruited soldiers for', farm: 'bought a farm for', 'farm-upgrade':t('farm.progress.goldUpgrade','improved a farm for'), 'farm-order':t('farm.progress.goldOrder','filled a bulk crop order for'), deposit: 'put in', withdraw: 'took out', hall: 'bought the hall for', 'hall-sale': 'sold the hall for', 'hall-piece': 'took down a hall piece, returned to the treasury:', rename: 'renamed the company for', grant: 'awarded the company' });
export const GUILD_MARKS_LEDGER_WORDS = Object.freeze({
  deposit: 'put in', withdraw: 'took out', heraldry: 'changed the company\'s arms for',
  deed: 'completed a company deed:', contract: 'put up a contract of', 'contract-return': 'came home with',
});
export const GUILD_SILVER_LINE_WORDS = Object.freeze({
  'farm-upgrade':t('farm.progress.argentUpgrade','paid for a farm improvement:'), 'farm-order':t('farm.progress.argentOrder','earned from a bulk crop order:'),
  'guild-deposit': 'put in', 'guild-withdraw': 'took out',
  heraldry: 'changed the company\'s arms for', 'guild-deed': 'completed a company deed:',
  'contract-escrow': 'put up a contract of', 'contract-return': 'had a contract\'s unpaid pay come home:',
  'writ-escrow': 'set aside a company writ\'s pay of', 'writ-return': 'had a company writ\'s unpaid pay come home:',
  tribute: 'paid Tribute of', 'seat-claim': 'paid a Charter\'s claim fee of', 'seat-upkeep': 'paid a Charter\'s upkeep of',
  'seat-edict': 'paid for an Edict:', fort: 'paid for the Works:', 'seat-strike-refund': 'had a struck Charter\'s fee refunded:',
  tithe: 'collected a Tithe of', 'bounty-escrow': 'set a Bounty aside:', 'bounty-return': 'had a Bounty\'s unpaid Imperial Argents come home:',
  'sellsword-escrow': 'hired a Sellsword for', 'sellsword-return': 'had a Sellsword\'s unpaid fee come home:',
  'royal-escrow': 'put up a Royal Tourney prize of', 'royal-return': 'had a Royal Tourney prize come home:',
  'patron-escrow': 'bid for a chapter\'s patronage:', 'patron-return': 'had a patronage bid come home:',
  conscription: Object.freeze({ in: 'received Conscription of', out: 'paid Conscription of' }),
  'fealty-tribute': Object.freeze({ in: 'received a vassal\'s fealty share of', out: 'paid its liege a fealty share of' }),
});
export const GUILD_SILVER_MEMBER_KINDS = Object.freeze(['guild-deposit', 'guild-withdraw', 'heraldry', 'guild-deed', 'contract-escrow', 'tribute', 'patron-escrow', 'farm-upgrade', 'farm-order']);
export function guildSilverLineText(l) {
  const amount = marksText(Number(l?.amount ?? 0));
  if (typeof l?.raw !== 'string') return `${l?.who} ${GUILD_MARKS_LEDGER_WORDS[l?.kind] ?? GUILD_MARKS_LEDGER_WORDS.deposit} ${amount}`;
  const w = Object.hasOwn(GUILD_SILVER_LINE_WORDS, l.raw) ? GUILD_SILVER_LINE_WORDS[l.raw] : null;
  const words = typeof w === 'string' ? w : w ? w[l.out === true ? 'out' : 'in'] : l.out === true ? 'paid' : 'received';
  return `${GUILD_SILVER_MEMBER_KINDS.includes(l.raw) ? l.who : t('social.theCompany', 'The company')} ${words} ${amount}`;
}
export const guildHallSoldText = (r) => `The hall is sold. ${Number(r?.data?.back ?? 0).toLocaleString('en-US')} gold went back into the treasury.`;
export const guildHallWhereText = (hall) => `Your hall stands in ${REGION_NAMES[hall?.region] ?? t('social.theIliacBay', 'the Iliac Bay')}.`;
export function guildWordText(error, r = null, nowS = Math.floor(Date.now() / 1000)) {
  if (error === 'gold') return GUILD_GOLD_SHORT_TEXT;
  if (error === 'guild-unsure') return GUILD_DEPOSIT_UNSURE;
  if (error === 'guild-name-word' && typeof r?.why === 'string' && r.why) return `A company's name and tag may not contain "${r.why}". That word is not allowed in names.`;
  if (error === 'guild-rank-word' && typeof r?.why === 'string' && r.why) return `A rank's name may not contain "${r.why}". That word is not allowed in names.`;
  if (error === 'guild-rename-soon' && Number.isSafeInteger(r?.at) && r.at > nowS) return guildRenameSoonText(r.at, nowS);
  if (typeof error === 'string' && error.startsWith('charter-')) return charterWordText(error);
  if (typeof error === 'string' && error.startsWith('garrison-')) return garrisonWordText(error);
  if (typeof error === 'string' && error.startsWith('farm-')) return farmWordText(error);
  return accountRefusalText(error);
}
export const guildDoneText = (okWord, r) => (r?.letter === true ? `${okWord} ${LETTER_OF_CREDIT_TEXT}` : okWord);

export async function guildPutAll(W, moves) {
  let moved = 0;
  for (const [material, units] of moves) {
    const r = await W.deposit(material, units);
    if (!r?.ok) return { ...(r ?? { ok: false, error: 'server' }), moved };
    moved++;
  }
  return { ok: true, moved };
}

// The body is a fixed-height flex column that scrolls, so every row, section, and note states flex: none.
export const SOCIAL_CSS = `
${PIXELIFY_FIVE_FACE}
.dfsocial { position: fixed; left: calc(14px + env(safe-area-inset-left, 0px)); top: calc(44px + env(safe-area-inset-top, 0px));
  width: min(360px, calc(100vw - 28px)); max-height: min(460px, 70vh); z-index: 6; display: none; flex-direction: column;
  background: rgba(14, 16, 19, .92); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px; backdrop-filter: blur(4px);
  ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfsocial[data-open="1"] { display: flex; }
.dfsocial.touch { top: calc(72px + env(safe-area-inset-top, 0px)); }
/* beside the chat where there is room for both (14 + 440 + 12) */
@media (min-width: 840px) { .dfsocial { left: calc(466px + env(safe-area-inset-left, 0px)); } }
/* AUDIT SOC C13: ...and BELOW it where there is not. Under 840px the panel and the open chat box shared the same
   corner to the pixel (both left 14, top 44), and the panel - z 6 over the chat's 5 - took the whole box: the lines,
   the field, the tab bar. Measured at 800x900 with both open, elementFromPoint at the box's centre answered
   the panel's own section heading. 390 clears the box's own ceiling (top 44 + tabs 34 + list min(220px, 34vh) + form ~45 = 343) on a
   desktop and the touch skin's 72 + 299 = 371, with room to spare; the max-height follows so the panel still ends
   on the screen it started on. */
@media (max-width: 839px) {
  .dfsocial, .dfsocial.touch { top: calc(390px + env(safe-area-inset-top, 0px)); max-height: min(460px, calc(100vh - 398px)); }
}
/* CHAT-SIZE (2026-09-23, Mac: "click and drag the chat to resize"): the chat is dragged to size now, so the two rules
   above are only a page's with no chat panel. The chat says which side of it this panel fits on (data-dfchat-fit on
   the document: beside when 14 + its box + 12 + this panel's 360 + 14 fits the screen, which at the chat's own size
   is exactly the 840px above) and publishes the width and the list height its own rules read. BESIDE: past the box's
   right edge, at the box's own top. BELOW: past the open box's floor - the list's height plus the box's fixed parts
   (top 44, tabs 34, the form, the jump bar), with the old 390's room to spare: min(220px, 34vh) + 170 IS 390 at the
   chat's own size - and a scaled field's growth on top. */
:root[data-dfchat-fit="beside"] .dfsocial { left: calc(26px + min(var(--dfchat-w, 440px), 100vw - 28px) + env(safe-area-inset-left, 0px));
  top: calc(44px + env(safe-area-inset-top, 0px)); max-height: min(460px, 70vh); }
:root[data-dfchat-fit="beside"] .dfsocial.touch { top: calc(72px + env(safe-area-inset-top, 0px)); }
:root[data-dfchat-fit="below"] .dfsocial, :root[data-dfchat-fit="below"] .dfsocial.touch { left: calc(14px + env(safe-area-inset-left, 0px));
  top: calc(var(--dfchat-list-h, min(220px, 34vh)) + 170px + 20px * (var(--dfchat-scale, 1) - 1) + env(safe-area-inset-top, 0px));
  max-height: min(460px, calc(100vh - var(--dfchat-list-h, min(220px, 34vh)) - 178px - 20px * (var(--dfchat-scale, 1) - 1))); }
.dfsocial-head { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfsocial-title { flex: 1; min-width: 0; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; }
.dfsocial-close { flex: none; background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text)); border: 0; border-radius: 3px; font: inherit; font-size: 13px; padding: 2px 8px; cursor: pointer; }
.dfsocial-err { flex: none; padding: 4px 8px; font-size: var(--ui-fs-xs, 12px); color: #e0704a; overflow-wrap: anywhere; }
.dfsocial-err:empty { display: none; }
.dfsocial-note { flex: none; padding: 4px 8px; font-size: var(--ui-fs-xs, 12px); color: #e0b070; }
.dfsocial-note:empty { display: none; }
/* GUILD3c: what each rank may do, folded under its line; what still holds a company that would go, one line a thing */
.dfsocial-ranks { flex: none; padding: 4px 0; font-size: var(--ui-fs-xs, 12px); color: var(--bone, var(--ui-text)); }
.dfsocial-ranks > summary { cursor: pointer; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); }
.dfsocial-ranks p { margin: 4px 0; overflow-wrap: anywhere; }
.dfsocial-keeps { flex: none; margin: 2px 0 4px; padding-left: 18px; font-size: var(--ui-fs-xs, 12px); color: #e0b070; }
.dfsocial-banner { flex: none; display: flex; gap: 10px; align-items: flex-start; padding: 4px 0; }
.dfsocial-banner img { flex: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
.dfsocial-tabs { flex: none; display: flex; gap: 2px; padding: 4px 4px 0; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfsocial-tab { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: 13px;
  letter-spacing: .05em; text-transform: uppercase; padding: 6px 10px; cursor: pointer; }
.dfsocial-tab.active { color: var(--bone, var(--ui-text)); border-bottom-color: var(--brass, var(--ui-accent)); }
.dfsocial-badge { margin-left: 6px; background: #c8503c; color: #f6efe2; border-radius: 8px; padding: 0 6px; font-size: 11px; }
.dfsocial-badge:empty { display: none; }
.dfsocial-body { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 8px 8px; display: flex; flex-direction: column; }
.dfsocial-sec { flex: none; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); padding: 8px 0 2px; }
.dfsocial-row { flex: none; display: flex; align-items: center; gap: 6px; padding: 3px 0; }
.dfsocial-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: #5a6068; }
.dfsocial-dot.on { background: ${PARTY_GREEN_CSS}; }
.dfsocial-who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.dfsocial-name { font-size: var(--ui-fs-sm, 14px); font-weight: 600; overflow-wrap: anywhere; }
.dfsocial-sub { font-size: 11px; color: var(--dim, var(--ui-text-dim)); overflow-wrap: anywhere; }
.dfsocial-lead { flex: none; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--brass, var(--ui-accent)); }
.dfsocial-left { flex: none; font-size: 11px; color: var(--dim, var(--ui-text-dim)); }
.dfsocial-btn { flex: none; background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text)); border: 0; border-radius: 3px; font: inherit; font-size: var(--ui-fs-xs, 12px); padding: 4px 8px; cursor: pointer; }
.dfsocial-btn[disabled] { opacity: .45; cursor: default; }
.dfsocial-btn.warn { background: #6b2f28; }
/* AUDIT SOC C11: the reason a button is dead, BESIDE the label and not only on its title - a title needs a mouse to
   hover, and half the machines this panel runs on have none. The F-menu's own shape (ui/socialMenu.js .dfpeer-why). */
.dfsocial-why { flex: none; font-size: 11px; font-style: italic; color: var(--dim, var(--ui-text-dim)); margin-left: 4px; }
.dfsocial-why:empty { display: none; }   /* GUILD-LIVE: a live button come alive keeps its span, empty */
.dfsocial-empty { flex: none; font-size: 13px; color: var(--dim, var(--ui-text-dim)); padding: 6px 0; overflow-wrap: anywhere; }
/* MAIL1 (tools/mailProbe.mjs photographed it): A FRIEND'S ACTS ARE ONE GROUP THAT WRAPS. Letter made them three - Invite,
   Letter, Remove - and at the touch skin's 44px buttons, each with its reason beside its label, three are wider than a
   phone's panel: the name beside them was squeezed to one letter a line. The row wraps its acts BELOW the name when it
   cannot hold both at a readable width, and the group wraps within itself when even it is wider than the panel; on a
   desktop the three still stand beside the name. */
.dfsocial-row.wrap { flex-wrap: wrap; }
.dfsocial-row.wrap .dfsocial-who { flex: 1 1 140px; }
.dfsocial-rowacts { flex: none; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; margin-left: auto; max-width: 100%; }
/* MAIL1: THE LETTERS TAB. A letter's row is a BUTTON (the keyboard reaches it, Enter opens it), drawn as a row: the
   brass dot for one not yet opened, who and what about, how long ago. The letter itself keeps its lines (pre-wrap)
   and breaks a word too long for the panel rather than widening it. The form's fields are the panel's own dress. */
.dfsocial-letter { flex: none; display: flex; align-items: flex-start; gap: 6px; padding: 4px 2px; width: 100%; box-sizing: border-box;
  background: none; border: 0; border-radius: 3px; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.dfsocial-letter:hover, .dfsocial-letter:focus-visible { background: rgba(125, 116, 96, .18); outline: none; }
.dfsocial-letter .dfsocial-dot { margin-top: 5px; background: transparent; }
.dfsocial-letter .dfsocial-dot.unread { background: var(--brass, var(--ui-accent)); }
.dfsocial-letter.read .dfsocial-name { font-weight: 400; color: var(--dim, var(--ui-text-dim)); }
.dfsocial-glyph { width: 12px; height: 12px; margin-left: 4px; vertical-align: -1px; }
.dfsocial-age { flex: none; font-size: 11px; color: var(--dim, var(--ui-text-dim)); padding-top: 2px; }
.dfsocial-letterhead { flex: none; display: flex; flex-direction: column; gap: 2px; padding: 6px 0; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfsocial-subject { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; }
.dfsocial-lettertext { flex: none; white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; line-height: 1.45; padding: 8px 0; }
.dfsocial-acts { flex: none; display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 0; }
.dfsocial-form { flex: none; display: flex; flex-direction: column; gap: 4px; padding: 6px 0; }
.dfsocial-label { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); margin-top: 4px; }
.dfsocial-field { box-sizing: border-box; width: 100%; background: rgba(0, 0, 0, .35); color: var(--bone, var(--ui-text)); border: 1px solid var(--iron, var(--ui-line));
  border-radius: 3px; font: inherit; font-size: 13px; padding: 5px 6px; }
.dfsocial-field:focus { outline: none; border-color: var(--brass, var(--ui-accent)); }
textarea.dfsocial-field { resize: vertical; min-height: 120px; line-height: 1.4; }
.dfsocial-count { font-size: 11px; color: var(--dim, var(--ui-text-dim)); text-align: right; }
.dfsocial-count.over { color: #e0704a; }

/* GUILD2 (bible/11-Multiplayer/Company-Overhaul.md): THE GUILD PAGE - its header (the banner beside the name), its page
   strip (wrapping: seven pages are wider than the panel at a phone's width), a member's vault grant beneath its row, and
   the arms' choices drawn - colour swatches and shield tiles, the one picked ringed in brass. */
.dfsocial-guildhead { flex-direction: row; align-items: center; gap: 10px; }
.dfsocial-guildhead img { flex: none; filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
.dfsocial-subtabs { flex: none; display: flex; flex-wrap: wrap; gap: 2px; padding: 4px 0; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfsocial-subtab { background: none; border: 0; border-bottom: 2px solid transparent; color: var(--dim, var(--ui-text-dim)); font: inherit; font-size: 11px;
  letter-spacing: .05em; text-transform: uppercase; padding: 4px 6px; cursor: pointer; }
.dfsocial-subtab.active { color: var(--bone, var(--ui-text)); border-bottom-color: var(--brass, var(--ui-accent)); }
.dfsocial-grant { flex: none; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; padding: 0 0 6px 14px; }
.dfsocial-grant .dfsocial-field { width: auto; flex: 1 1 120px; }
.dfsocial-arms { flex: none; display: flex; flex-direction: column; gap: 2px; }
.dfsocial-armspics { flex: none; display: flex; gap: 12px; align-items: flex-end; padding: 4px 0; }
.dfsocial-armspics img { filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
.dfsocial-tagchip { font-size: var(--ui-fs-xs, 12px); font-weight: 600; padding: 1px 6px; border: 2px solid; border-radius: 3px; }
.dfsocial-swatches, .dfsocial-tiles { flex: none; display: flex; flex-wrap: wrap; gap: 4px; padding: 2px 0 4px; }
.dfsocial-swatch { width: 20px; height: 20px; border: 1px solid rgba(0,0,0,.6); border-radius: 3px; padding: 0; cursor: pointer; }
.dfsocial-swatch.on, .dfsocial-tile.on { outline: 2px solid var(--brass, var(--ui-accent)); outline-offset: 1px; }
.dfsocial-swatch[disabled] { opacity: .25; cursor: default; }
.dfsocial-tile { background: rgba(0,0,0,.25); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; padding: 2px; cursor: pointer; line-height: 0; }
.dfsocial.touch .dfsocial-subtab { min-height: 44px; padding: 8px 10px; }
.dfsocial.touch .dfsocial-swatch { width: 44px; height: 44px; }
.dfsocial.touch .dfsocial-tile { padding: 8px; }

/* GUILD-WINDOW (2026-10-23, the owner: "overhaul the company tab to be more of a full fledged detailed window with easy
   navigation and readabity instead of being stuffed as a small window in the social tab" - Company-Overhaul.md
   GUILD-WINDOW): THE GUILD TAB IS A WINDOW OF ITS OWN. While it is up the panel is the Company window (data-mode
   "company"): large, the social tabs put away behind its Social button, the company's header and tiles over a column of
   its pages, the page up in cards in a column of its own that scrolls under them, at a reading size, and a foot
   where the last act's words stand. The panel's places beside and below the chat are its social mode's alone - the
   open mark and :root put these rules past every one of them (the chat's fit included, whatever size it is dragged
   to) - and nothing of the social mode's moves. Centred, or (AUDIT GUILD-WINDOW W7) beside the chat where the screen
   holds both. Its heights read 100dvh where the browser has it (W6: a phone's toolbar stood over its foot). */
:root .dfsocial[data-mode="guild"][data-open], :root .dfsocial.touch[data-mode="guild"][data-open] {
  --dfguild-w: min(1060px, calc(100vw - 28px));
  left: calc((100vw - var(--dfguild-w)) / 2); width: var(--dfguild-w);
  top: calc((100vh - min(740px, calc(100vh - 56px))) / 2); top: calc((100dvh - min(740px, calc(100dvh - 56px))) / 2);
  height: min(740px, calc(100vh - 56px)); height: min(740px, calc(100dvh - 56px)); max-height: none;
  box-shadow: 0 12px 48px var(--ui-shadow); }
/* AUDIT GUILD-WINDOW W7: BESIDE THE CHAT where the screen holds the chat and a window 760 wide - the chat stays read and
   typed into while the company is run (AUDIT SOC C13's law, the panel's own); a chat dragged too wide for both leaves the
   window 760 wide over its edge. */
@media (min-width: 1240px) and (min-height: 521px) {
  :root[data-dfchat-fit] .dfsocial[data-mode="guild"][data-open], :root[data-dfchat-fit] .dfsocial.touch[data-mode="guild"][data-open] {
    --dfguild-l: max(calc((100vw - var(--dfguild-w)) / 2), min(calc(26px + min(var(--dfchat-w, 440px), calc(100vw - 28px)) + env(safe-area-inset-left, 0px)), calc(100vw - 774px)));
    left: var(--dfguild-l); width: min(var(--dfguild-w), calc(100vw - 14px - var(--dfguild-l))); }
}
/* The chat's drawer open beside it (data-dfchat-drawer, ui/chatPanel.js): this window sits right of the chat and the
   drawer. Where that leaves too little room, the chat tucks its drawer away while the window is up. */
:root[data-dfchat-drawer] .dfsocial[data-mode="guild"][data-open], :root[data-dfchat-drawer] .dfsocial.touch[data-mode="guild"][data-open] {
  --dfguild-l: calc(var(--dfchat-right, 0px) + 12px); left: var(--dfguild-l); width: min(var(--dfguild-w), calc(100vw - 14px - var(--dfguild-l))); }
.dfsocial[data-mode="guild"] .dfsocial-tabs { display: none; }
.dfsocial-back { display: none; flex: none; background: none; color: var(--dim, var(--ui-text-dim)); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px;
  font: inherit; font-size: var(--ui-fs-xs, 12px); padding: 3px 10px; cursor: pointer; }
.dfsocial-back:hover, .dfsocial-back:focus-visible { color: var(--bone, var(--ui-text)); border-color: var(--brass, var(--ui-accent)); outline: none; }
.dfsocial[data-mode="guild"] .dfsocial-back { display: block; }
.dfsocial.touch .dfsocial-back { min-height: 44px; padding: 4px 12px; }   /* AUDIT SOC C8's finger, as Close has it */
.dfguild-backbadge { margin-left: 6px; background: var(--ui-danger); color: var(--ui-on-accent); border-radius: 8px; padding: 0 6px; font-size: 11px; }
.dfguild-backbadge:empty { display: none; }
.dfsocial[data-mode="guild"] .dfsocial-head { padding: 8px 12px; }
.dfsocial[data-mode="guild"] .dfsocial-title { font-size: 15px; color: var(--brass, var(--ui-accent)); }
.dfsocial[data-mode="guild"] .dfsocial-body { overflow: hidden; padding: 0; }
/* the header: the banner beside the name, and the tiles */
.dfsocial[data-mode="guild"] .dfsocial-guildhead { gap: 16px; padding: 12px 18px; background: linear-gradient(color-mix(in srgb, var(--ui-accent) 8%, transparent), color-mix(in srgb, var(--ui-accent) 0%, transparent)); }
.dfsocial[data-mode="guild"] .dfsocial-guildhead .dfsocial-subject { font-size: 22px; letter-spacing: .03em; }
.dfguild-stats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.dfguild-stat { flex: none; min-width: 84px; padding: 5px 10px; background: var(--ui-surface-sunk); border: 1px solid var(--iron, var(--ui-line)); border-radius: 4px; }
.dfguild-statlabel { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--dim, var(--ui-text-dim)); }
.dfguild-statvalue { font-size: 15px; color: var(--bone, var(--ui-text)); overflow-wrap: anywhere; }
.dfguild-statsub { font-size: 11px; color: var(--ui-ok); }
/* the pages beside the page */
.dfguild-layout { flex: 1; min-height: 0; display: flex; }
.dfsocial[data-mode="guild"] .dfguild-nav { width: 232px; flex-direction: column; flex-wrap: nowrap; gap: 2px; padding: 10px 8px; overflow-y: auto;
  border-bottom: 0; border-right: 1px solid var(--iron, var(--ui-line)); }
.dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab { display: flex; flex-direction: column; align-items: stretch; gap: 2px; text-align: left;
  border: 0; border-left: 3px solid transparent; border-radius: 0 4px 4px 0; padding: 8px 10px; color: var(--bone, var(--ui-text)); text-transform: none; letter-spacing: 0; }
.dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab:hover, .dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab:focus-visible { background: var(--ui-surface-hover); outline: none; }
.dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab.active { background: color-mix(in srgb, var(--ui-accent) 16%, transparent); border-left-color: var(--brass, var(--ui-accent)); }
.dfguild-navtop { display: flex; align-items: baseline; gap: 8px; }
.dfguild-navlabel { flex: 1; font-size: var(--ui-fs-sm, 14px); letter-spacing: .05em; text-transform: uppercase; }
.dfguild-navcount { flex: none; font-size: var(--ui-fs-xs, 12px); color: var(--dim, var(--ui-text-dim)); }
.dfguild-navsub { font-size: 11px; line-height: 1.35; color: var(--dim, var(--ui-text-dim)); }
/* the page: its column, its cards, and a reading size for everything in them */
.dfguild-main { flex: 1; min-width: 0; overflow-y: auto; padding: 14px 18px 18px; display: flex; flex-direction: column; gap: 12px; }
.dfguild-keepbar { flex: none; height: 6px; margin: 2px 0 6px; background: var(--ui-track); border: 1px solid var(--iron, var(--ui-line)); border-radius: 3px; overflow: hidden; }
.dfguild-keepbar > div { height: 100%; background: var(--brass, var(--ui-accent)); }
.dfguild-card { flex: none; display: flex; flex-direction: column; padding: 6px 14px 12px; background: var(--ui-surface-raised);
  border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px; }
.dfguild-alone { align-items: center; }
.dfguild-alone > * { box-sizing: border-box; width: 100%; max-width: 640px; }
/* AUDIT GUILD-WINDOW W13: the foot - always drawn, the last act's words in it */
.dfguild-foot { flex: none; box-sizing: border-box; min-height: 34px; display: flex; align-items: center; padding: 6px 18px;
  border-top: 1px solid var(--iron, var(--ui-line)); background: rgba(0, 0, 0, .3); }
.dfsocial[data-mode="guild"] .dfguild-foot .dfguild-said { padding: 0; font-size: 13px; line-height: 1.4; color: var(--bone, var(--ui-text)); overflow-wrap: anywhere; }
.dfsocial[data-mode="guild"] .dfguild-foot .dfguild-said.dfsocial-err { color: var(--ui-danger); }
.dfsocial[data-mode="guild"] .dfguild-card > .dfsocial-sec { font-size: var(--ui-fs-xs, 12px); color: var(--brass, var(--ui-accent)); padding: 6px 0; margin-bottom: 4px; border-bottom: 1px solid var(--iron, var(--ui-line)); }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-note { font-size: 13px; line-height: 1.5; color: var(--ui-text); padding: 3px 0; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-empty { font-size: 13px; line-height: 1.5; padding: 4px 0; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-err { font-size: 13px; padding: 4px 0; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-row { padding: 6px 2px; border-bottom: 1px solid var(--ui-line-soft); }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-row:last-child { border-bottom: 0; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-name { font-size: 15px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-sub { font-size: var(--ui-fs-xs, 12px); }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-btn { font-size: 13px; padding: 5px 12px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-why { font-size: var(--ui-fs-xs, 12px); }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-form { max-width: 460px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-label { font-size: 11px; margin-top: 6px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-field { font-size: var(--ui-fs-sm, 14px); padding: 6px 8px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-ranks { font-size: 13px; line-height: 1.5; padding: 6px 0; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-ranks > summary { font-size: var(--ui-fs-xs, 12px); }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-keeps { font-size: 13px; line-height: 1.5; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-grant { padding: 0 0 8px 18px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-grant .dfsocial-field { flex: 0 1 300px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-filter { max-width: none; flex-direction: row; flex-wrap: wrap; gap: 6px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-filter .dfsocial-field { width: auto; flex: 0 1 200px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-filter .dfsocial-field[type="search"] { flex: 1 1 240px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-swatch { width: 24px; height: 24px; }
.dfsocial[data-mode="guild"] .dfguild-main .dfsocial-armspics { gap: 18px; padding: 8px 0; }
/* AUDIT GUILD-WINDOW W2: THE FINGER'S SIZES OUTRANK THE WINDOW'S - the reading sizes above outweighed AUDIT SOC C8's touch
   rules: every swatch of the Arms 24px under a finger, and a field's 14px made a phone zoom the page into it */
.dfsocial.touch[data-mode="guild"] .dfguild-main .dfsocial-swatch { width: 44px; height: 44px; }
.dfsocial.touch[data-mode="guild"] .dfguild-main .dfsocial-field { font-size: var(--ui-fs-md, 16px); min-height: 44px; }
@media ${GUILD_SMALL_QUERY} {
  :root .dfsocial[data-mode="guild"][data-open], :root .dfsocial.touch[data-mode="guild"][data-open] {
    left: calc(6px + env(safe-area-inset-left, 0px)); top: calc(6px + env(safe-area-inset-top, 0px));
    width: calc(100vw - 12px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px));
    height: calc(100vh - 12px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
    height: calc(100dvh - 12px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); }
  .dfsocial[data-mode="guild"] .dfsocial-guildhead { padding: 8px 12px; gap: 10px; }
  .dfsocial[data-mode="guild"] .dfsocial-guildhead img { width: 20px; height: 60px; }
  .dfsocial[data-mode="guild"] .dfsocial-guildhead .dfsocial-subject { font-size: 17px; }
  .dfguild-stat { min-width: 0; padding: 3px 8px; }
  .dfguild-statvalue { font-size: 13px; }
  .dfguild-layout { flex-direction: column; }
  .dfsocial[data-mode="guild"] .dfguild-nav { width: auto; flex: none; flex-direction: row; overflow-x: auto; overflow-y: hidden; padding: 4px 6px;
    border-right: 0; border-bottom: 1px solid var(--iron, var(--ui-line)); background: rgba(14, 16, 19, .97); }
  .dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab { flex: none; border-left: 0; border-bottom: 2px solid transparent; border-radius: 0; padding: 6px 10px; }
  .dfsocial[data-mode="guild"] .dfguild-nav .dfsocial-subtab.active { border-bottom-color: var(--brass, var(--ui-accent)); }
  .dfguild-navsub { display: none; }
  .dfguild-main { padding: 10px 10px 14px; }
  .dfguild-foot { padding: 6px 12px; }
}
/* AUDIT GUILD-WINDOW W6: A SHORT SCREEN SCROLLS THE WINDOW AS ONE - a phone on its side kept the head, the tiles and the
   row of pages standing and left the page 99 to 169px of it; the row of pages and the foot stay in sight as it goes */
@media (max-height: 520px) {
  .dfsocial[data-mode="guild"] .dfsocial-body { overflow-y: auto; }
  .dfsocial[data-mode="guild"] .dfguild-layout { flex: none; }
  .dfsocial[data-mode="guild"] .dfguild-main { flex: none; overflow: visible; }
  .dfsocial[data-mode="guild"] .dfguild-nav { position: sticky; top: 0; z-index: 1; }
  .dfsocial[data-mode="guild"] .dfguild-foot { position: sticky; bottom: 0; background: var(--ui-surface); }
}
/* AUDIT GUILD-WINDOW W1: THE TOASTS' STRIP IS THEIRS. Where the window takes a narrow screen, an invitation's toast (z 7,
   this panel's) or a duel's (z 8, ui/duelPrompt.js) at the top centre stood over its head - a press on Close landed on
   Decline (AUDIT SOC C3's fault again). While one stands, the window starts below the strip: 76px, where
   duelPrompt.js already stacks a second toast, or below where this panel's toast was measured to end when a long name
   wraps it lower (--dfsocial-toast-b, paintToast); and below a second toast when it stands too. */
@media (max-width: 600px) {
  :root:has(.dfsocial-toast[data-up="1"]) .dfsocial[data-mode="guild"][data-open], :root:has(.dfduel-toast[data-up="1"]) .dfsocial[data-mode="guild"][data-open] {
    --dfguild-t: max(calc(76px + env(safe-area-inset-top, 0px)), calc(var(--dfsocial-toast-b, 0px) + 6px));
    top: var(--dfguild-t);
    height: calc(100vh - var(--dfguild-t) - 6px - env(safe-area-inset-bottom, 0px));
    height: calc(100dvh - var(--dfguild-t) - 6px - env(safe-area-inset-bottom, 0px)); }
  :root:has(.dfduel-toast.second[data-up="1"]) .dfsocial[data-mode="guild"][data-open] {
    top: calc(144px + env(safe-area-inset-top, 0px));
    height: calc(100vh - 150px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
    height: calc(100dvh - 150px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)); }
}

/* AUDIT SOC C8: THE FINGER'S OWN SIZES. Every control this panel draws was built at the mouse's scale - the tabs 29
   tall, Close 27x19, Invite and Remove 22 - and online forces the enhanced lane on a phone as readily as on a
   desktop. Under the touch skin each one is at least the 44px the platforms ask for (ui/touch/touch.js draws its own
   buttons at 48), and nothing moves on a desktop. */
.dfsocial.touch .dfsocial-tab { min-height: 44px; padding: 10px 12px; }
.dfsocial.touch .dfsocial-close { min-height: 44px; min-width: 44px; padding: 4px 12px; }
.dfsocial.touch .dfsocial-btn, .dfsocial-toast.touch .dfsocial-btn { min-height: 44px; padding: 8px 12px; font-size: 13px; }
/* MAIL1: a letter's row is a finger's target too, and a field under 16px makes a phone zoom the page into it */
.dfsocial.touch .dfsocial-letter { min-height: 44px; }
.dfsocial.touch .dfsocial-field { min-height: 44px; font-size: var(--ui-fs-md, 16px); }

/* THE TOAST stands in ITS OWN STRIP, centred at the top of the screen, because an invitation that lapses in two
   minutes is worth reading first - and because it must work with the panel closed, which is where a player who has
   not found the button yet will be.
   AUDIT SOC C3: it used to take the chat's own corner (left 14, top 44) at z 7, which is the chat's open TAB BAR to
   the pixel and, under 840px, the panel's own header: elementFromPoint over the World tab and over the panel's
   Close both answered the toast. Two things changed. It has its own strip now, and the STRIP TAKES NO POINTER at
   all - only its two buttons do, which is ui/chatPanel.js's own split (.dfchat none, .dfchat-box auto) and is what
   keeps a phone's top-left touch buttons pressable underneath a toast that is merely being read. */
.dfsocial-toast { position: fixed; left: 50%; transform: translateX(-50%); top: calc(8px + env(safe-area-inset-top, 0px));
  width: min(440px, calc(100vw - 28px)); z-index: 7; display: none; align-items: center; gap: 8px; box-sizing: border-box;
  pointer-events: none;
  background: rgba(14, 16, 19, .92); border: 1px solid var(--brass, var(--ui-accent)); border-radius: 6px; padding: 6px 8px;
  ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfsocial-toast[data-up="1"] { display: flex; }
.dfsocial-toast .dfsocial-btn { pointer-events: auto; }
`;

export function injectSocialStyle(doc = document) {
  if (doc.getElementById?.(SOCIAL_STYLE_ID)) return;
  const el = doc.createElement('style');
  el.id = SOCIAL_STYLE_ID;
  el.textContent = SOCIAL_CSS;
  (doc.head ?? doc.body).append(el);
}

export const MAKE_LEADER_TEXT = 'Make leader';

export function inviteLeftText(ms) {
  const s = Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000);
  if (s <= 0) return 'expired';
  if (s < 60) return `${s}s left`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left`;
}

export function partyPoseText(p) {
  if (!p) return '';
  const hp = `${Math.round(p.h ?? 0)}/${Math.round(p.hm ?? 0)} HP`;
  const loc = typeof p.loc === 'string' ? p.loc.trim() : '';
  return loc ? `${loc} - ${hp}` : hp;
}

export function friendOrder(friends) {
  const rows = friends?.values ? [...friends.values()] : [...(friends ?? [])];
  return rows.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0)
    || NAME_ORDER.compare(String(a.name), String(b.name))
    || (a.acct < b.acct ? -1 : a.acct > b.acct ? 1 : 0));
}

const TROOP_ROLE_TEXT = {
  spear: () => t('social.garrison.role.spear', 'The cheapest soldier: counts once at the front and falls first.'),
  xbow: () => t('social.garrison.role.xbow', 'On patrol, holds the blight back from a ring around the town.'),
  knight: () => t('social.garrison.role.knight', 'At the front, counts as two soldiers when pushing the blight.'),
  mage: () => t('social.garrison.role.mage', 'On patrol, slows the blight\'s growth in the town\'s direction.'),
  healer: () => t('social.garrison.role.healer', 'At the front, saves one soldier a day from falling; pushes nothing.'),
};
export const troopRoleText = (key) => TROOP_ROLE_TEXT[key]?.() ?? '';
/** What these orders would do each day, read from the shared garrison law. */
export function garrisonOrdersText(troops, orders) {
  const mix = marchMix(troops, orders.march);
  const bits = [];
  const push = marchPushPx(mix);
  if (push > 0) bits.push(t('social.garrison.orders.push', 'the front pushes the blight {px, number} px', { px: Math.round(push * 10) / 10 }));
  if (orders.march > 0) bits.push(t('social.garrison.orders.loss', '{n, number} fall', { n: marchLoss(mix) }));
  if (marchSaved(mix) > 0) bits.push(t('social.garrison.orders.saved', 'healers save {n, number}', { n: marchSaved(mix) }));
  const reach = patrolReachPx(troops, orders), slow = patrolSlowPx(troops, orders);
  if (reach > 0) bits.push(t('social.garrison.orders.reach', 'crossbowmen hold a ring of {px, number} px', { px: reach }));
  if (slow > 0) bits.push(t('social.garrison.orders.slow', 'battlemages slow the blight by {px, number} px', { px: slow }));
  return bits.length ? t('social.garrison.orders.each', 'Each day: {bits}.', { bits: bits.join(', ') }) : t('social.garrison.orders.none', 'These orders do nothing against the blight yet.');
}

export function createSocialPanel({ social, send = null, mail = null, guild = null, territory = () => null, garrison = () => null, farms = () => null, keepLetter = null, journey = () => null, canLead = () => false, canOpen = () => true, onOpen = null, onClose = null, above = () => false, overlay = overlayOpen, doc = document, win = globalThis, touch = isTouchDevice(), itemCard = ITEM_CARD, dock = chatDock() } = {}) {
  injectSocialStyle(doc);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };

  const root = el('div', `dfsocial${touch ? ' touch' : ''}`);
  root.dataset.open = '0';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', SOCIAL_LABEL);
  root.dataset.mode = 'social';
  const head = el('div', 'dfsocial-head');
  const closeBtn = el('button', 'dfsocial-close', '✕');
  closeBtn.type = 'button'; closeBtn.setAttribute('aria-label', CLOSE_SOCIAL_LABEL);
  const titleEl = el('div', 'dfsocial-title', t('social.panel.title', 'Social'));
  const backBtn = guild && !dock ? el('button', 'dfsocial-back', t('social.guild.back', '← Social')) : null;
  const backBadge = backBtn ? el('span', 'dfguild-backbadge') : null;
  if (backBtn) { backBtn.type = 'button'; backBtn.setAttribute('aria-label', t('social.guild.backLabel', 'Back to Social')); backBtn.append(backBadge); }
  head.append(...(backBtn ? [backBtn] : []), titleEl, closeBtn);
  const err = el('div', 'dfsocial-err');
  const note = el('div', 'dfsocial-note');
  const tabs = el('div', 'dfsocial-tabs');
  const body = el('div', 'dfsocial-body');
  const socialTabs = dock ? [] : [['friends', 'Friends'], ['party', 'Party'], ...(mail ? [['letters', 'Letters']] : [])];
  const tabBtns = new Map();
  tabs.setAttribute('role', 'tablist');
  for (const [id, label] of socialTabs) {
    const b = el('button', 'dfsocial-tab', label);
    b.type = 'button'; b.dataset.tab = id;
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', id === 'friends' ? 'true' : 'false');
    const badge = el('span', 'dfsocial-badge');
    b.append(badge);
    b.addEventListener('click', () => { if (tab === id) return; tab = id; confirm = null; ui++; if (id === 'letters') lookAtLetters(); if (id === 'guild') lookAtGuild(); if (open) repaint(); });
    tabs.append(b);
    tabBtns.set(id, { b, badge });
  }
  root.append(head, err, note, tabs, body);
  doc.body.append(root);

  const toast = el('div', `dfsocial-toast${touch ? ' touch' : ''}`);
  toast.dataset.up = '0';
  const toastWho = el('div', 'dfsocial-who');
  const toastName = el('div', 'dfsocial-name');
  const toastSub = el('div', 'dfsocial-sub');
  toastWho.append(toastName, toastSub);
  const toastYes = el('button', 'dfsocial-btn', t('social.toast.accept', 'Accept')); toastYes.type = 'button';
  const toastNo = el('button', 'dfsocial-btn', t('social.toast.decline', 'Decline')); toastNo.type = 'button';
  toast.append(toastWho, toastYes, toastNo);
  doc.body.append(toast);

  let alive = true;
  let open = false;
  let tab = 'friends';
  let socialTab = 'friends';
  let focusOwed = false;
  let resumeParty = false;
  let confirm = null, confirmAt = -Infinity;
  let noteMsg = '', noteAt = -Infinity;
  let ui = 0;
  let painted = -1, paintedUi = -1, paintedMail = -1, paintedGuild = -1;
  let paintedWho = '';
  let paintedHere = '';
  const farmsHere = () => (guildUi.page === 'farms' ? farms?.()?.hereKey?.() ?? '' : '');
  const guildWho = () => { try { return String(guild?.profStores?.character?.() ?? ''); } catch { return ''; } };
  let paintedJourney = '';
  let paintedLead = false;
  let ticking = [];
  let liveSubs = [];
  let liveBtns = [];
  let liveDots = [];
  const dotClass = (online) => `dfsocial-dot${online ? ' on' : ''}`;
  let toasted = null;
  let toastFoot = -1, toastSaid = ['', ''];
  const letters = { mode: 'list', id: null, draft: { to: '', subject: '', body: '' }, sending: false, del: null, delAt: -Infinity, word: '', kept: new Set() };
  const lookAtLetters = () => { if (mail && (!mail.at || mail.now() - mail.at > LETTERS_FRESH_MS)) mail.refresh(); };
  const guildUi = { word: '', bad: false, draft: { name: '', tag: '', handle: '', gold: '', ranks: null }, arm: null, armAt: -Infinity };
  const lookAtGuild = () => { guildUi.storesAsked = false; guildUi.vaultAsked = false; if (guild?.stale?.()) guild.refresh(); };

  // A refused send is the rate gate's: the button stays as it was and the note says to try again.
  const act = (a) => {
    const ok = send?.(a) === true;
    noteMsg = ok ? '' : TRY_AGAIN_TEXT;
    noteAt = social.now();
    ui++;
    if (open) repaint();
    return ok;
  };

  const btn = (label, { enabled = true, why = null, warn = false, run = null } = {}) => {
    const b = el('button', `dfsocial-btn${warn ? ' warn' : ''}`, label);
    b.type = 'button';
    if (!enabled) {
      b.disabled = true;
      if (why) { b.setAttribute('title', String(why)); b.append(b.whyEl = el('span', 'dfsocial-why', String(why))); }
    }
    b.addEventListener('click', () => { if (!b.disabled) run?.(); });
    return b;
  };

  const liveBtn = (label, of, opts = {}) => {
    const b = btn(label, { ...opts, ...of() });
    liveBtns.push({ b, of });
    return b;
  };
  const paintLiveBtns = () => {
    for (const { b, of } of liveBtns) {
      const { enabled = true, why = null } = of();
      const w = !enabled && why ? String(why) : '';
      if (b.disabled !== !enabled) b.disabled = !enabled;
      if ((b.attrs?.title ?? b.getAttribute?.('title') ?? '') !== w) b.setAttribute('title', w);
      if (w && !b.whyEl) b.append(b.whyEl = el('span', 'dfsocial-why', w));
      else if (b.whyEl && b.whyEl.textContent !== w) b.whyEl.textContent = w;
    }
  };

  const personRow = ({ name, sub = '', online = null, colour = null, lead = false, seen = '' }) => {
    const r = el('div', 'dfsocial-row');
    if (online !== null) { r.dotNode = el('div', dotClass(online)); r.append(r.dotNode); }
    const who = el('div', 'dfsocial-who');
    const nameEl = el('div', 'dfsocial-name', String(name ?? ''));
    if (colour) nameEl.style.color = colour;
    who.append(nameEl);
    // subNode stays on the row so liveSubs can refresh sentences that go stale between renders.
    if (sub) { const s = el('div', 'dfsocial-sub', String(sub)); who.append(s); r.subNode = s; }
    if (seen) { const s = el('div', 'dfsocial-sub', String(seen)); who.append(s); r.seenNode = s; }
    r.append(who);
    if (lead) r.append(el('span', 'dfsocial-lead', t('social.row.leader', 'Leader')));
    return r;
  };

  const inviteState = (r) => {
    const peer = r.peers?.[0] ?? null;
    if (!r.online || !peer) return { can: false, why: 'offline' };
    const a = social.actionsFor(peer);
    return { can: a.canInvite, why: a.whyNotInvite };
  };

  const friendsBody = () => {
    const out = [];
    const companyInvites = guild && !guild.guild ? (guild.invites?.length ?? 0) : 0;
    if (companyInvites) out.push(el('div', 'dfsocial-sec', t('social.guild.invitesAtHall', '{n, plural, one {A Company invitation waits} other {{n, number} Company invitations wait}} for you at any Adventurers Guild hall.', { n: companyInvites })));
    out.push(btn(customSkinsOn() ? t('social.customSkinsShown', 'Custom skins: shown') : t('social.customSkinsHidden', 'Custom skins: hidden'), { run: () => { setPref('graphics.customskins', !customSkinsOn()); ui++; if (open) repaint(); } }));
    const ins = social.in ?? [], outs = social.out ?? [];
    if (ins.length || outs.length) {
      out.push(el('div', 'dfsocial-sec', t('social.sec.requests', 'Requests')));
      for (const r of ins) {
        // A pending request carries no presence, so the row draws no dot and reads neither seen nor peers.
        const n = personRow({ name: r.name, sub: t('social.wantsToBe', 'wants to be your friend'), online: null });
        n.append(btn('Accept', { run: () => act({ k: 'friend.accept', acct: r.acct }) }),
          btn('Decline', { run: () => act({ k: 'friend.decline', acct: r.acct }) }));
        out.push(n);
      }
      for (const r of outs) {
        const n = personRow({ name: r.name, sub: t('social.requestSent', 'request sent'), online: null });
        n.append(btn('Cancel', { run: () => act({ k: 'friend.cancel', acct: r.acct }) }));
        out.push(n);
      }
    }
    const rows = friendOrder(social.friends);
    out.push(el('div', 'dfsocial-sec', `Friends (${rows.length})`));
    if (!rows.length) out.push(el('div', 'dfsocial-empty', NO_FRIENDS_TEXT));
    for (const r of rows) {
      const seated = social.inMyParty(r.acct);
      const n = personRow({
        name: r.name,
        sub: lastOnlineText(r.online, r.seen, social.now()),
        online: r.online,
        colour: seated ? PARTY_GREEN_CSS : FRIEND_CSS,
      });
      if (n.subNode) liveSubs.push({ el: n.subNode, of: () => lastOnlineText(r.online, r.seen, social.now()) });
      const inv = inviteState(r);
      n.className += ' wrap';
      const acts = el('div', 'dfsocial-rowacts');
      n.append(acts);
      acts.append(btn('Invite', { enabled: inv.can, why: inv.why, run: () => act({ k: 'party.invite', acct: r.acct }) }));
      if (mail) acts.append(btn('Letter', { run: () => { if (dock) { writeTo(r.name, '', r.acct); dock.show('letters'); } else { tab = 'letters'; writeTo(r.name, '', r.acct); } } }));
      if (r.acct) acts.append(btn(skinHiddenFor(r.acct) ? t('social.showSkin', 'Show skin') : t('social.hideSkin', 'Hide skin'), { run: () => { setSkinHidden(r.acct, !skinHiddenFor(r.acct), r.name); ui++; if (open) repaint(); } }));
      acts.append(confirm === r.acct
        ? btn(t('social.sure', 'Sure?'), { warn: true, run: () => { confirm = null; act({ k: 'friend.remove', acct: r.acct }); } })
        : btn('Remove', { run: () => { confirm = r.acct; confirmAt = social.now(); ui++; if (open) repaint(); } }));
      out.push(n);
    }
    return out;
  };

  const invitesBody = () => {
    const out = [];
    const invites = social.liveInvites();
    if (!invites.length) return out;
    out.push(el('div', 'dfsocial-sec', t('social.partyInvitations', 'Party invitations')));
    for (const inv of invites) {
      const n = personRow({ name: `${inv.from.name} invites you`, sub: inv.members.map((m) => m.name).join(', ') });
      const left = el('span', 'dfsocial-left', inviteLeftText(inv.expires - social.now()));
      ticking.push({ el: left, expires: inv.expires });
      n.append(left,
        btn('Accept', { run: () => act({ k: 'party.accept', party: inv.party }) }),
        btn('Decline', { run: () => act({ k: 'party.decline', party: inv.party }) }));
      out.push(n);
    }
    return out;
  };

  const journeyBody = () => {
    const j = journey?.();
    const st = j?.status?.();
    if (!st) return [];
    const said = (line) => { noteMsg = line ? String(line) : ''; noteAt = social.now(); ui++; if (open) repaint(); };
    let r = null;
    if (st.role === 'leader') {
      if (st.round?.set) r = personRow({ name: `Setting out for ${st.round.dest}` });
      else if (st.round) {
        r = personRow({ name: `To ${st.round.dest}`, sub: st.round.count });
        if (r.subNode) liveSubs.push({ el: r.subNode, of: () => j.status?.()?.round?.count ?? '' });
        r.append(btn(t('social.callOff', 'Call off'), { warn: true, run: () => said(j.command('travel')) }));
      } else {
        const why = !st.outdoors ? t('social.stepOutside', 'Step outside') : !st.hub ? t('social.needsTheServer', 'Needs the server\'s next update')
          : st.held ? t('social.thePartyIs', 'The party is still on its way') : !st.gathered ? t('social.gatherTheParty', 'Gather the party first') : null;
        r = personRow({ name: t('social.travelTogether', 'Travel together'), sub: t('social.chooseADestination', 'Choose a destination on the travel map. The party gathered with you is asked to come along.') });
        r.append(btn(t('social.travelMap', 'Travel map'), { enabled: !why, why, run: () => { resumeParty = true; j.openMap?.(); } }));
      }
    } else if (st.round) {
      const sub = st.round.ready ? t('social.youAreReady', 'You are ready.') : st.round.staying ? t('social.youStayBehind', 'You stay behind.') : `${st.leader} asks the party to come along.`;
      r = personRow({ name: `To ${st.round.dest}`, sub });
      const why = st.round.gathered ? null : `Gather with ${st.leader} to answer`;
      if (!st.round.ready) r.append(btn('Ready', { enabled: !why, why, run: () => said(j.respond(true)) }));
      if (!st.round.staying) r.append(btn(t('social.stayBehind', 'Stay behind'), { enabled: !why, why, run: () => said(j.respond(false)) }));
    } else if (st.following) r = personRow({ name: `Following ${st.leader}`, sub: t('social.youTravelOnce', 'You travel once they arrive.') });
    else if (st.away) {
      r = personRow({ name: `${st.leader} is elsewhere` });
      r.append(btn(`Travel to ${st.leader}`, { enabled: !!st.outdoors, why: t('social.stepOutside', 'Step outside'), run: () => said(j.command('leader')) }));
    }
    return r ? [el('div', 'dfsocial-sec', t('social.sec.journey', 'Journey')), r] : [];
  };
  const journeyKey = () => {
    if ((dock ? dock.view() : tab) !== 'party') return '';
    const st = journey?.()?.status?.();
    return st ? JSON.stringify(st, (k, v) => (k === 'count' ? undefined : v)) : '';
  };

  const partyBody = () => {
    const out = [];
    const p = social.party;
    if (social.acct) out.push(el('div', 'dfsocial-sec', t('social.honorBalance', 'Honor: {points}', { points: social.honorBalance ?? 0 })));
    if (!p) out.push(el('div', 'dfsocial-empty', NO_PARTY_TEXT));
    else {
      out.push(el('div', 'dfsocial-sec', `Your party (${p.members.length}/${PARTY_MAX})`));
      const leads = social.leads();
      for (const m of p.members) {
        const me = m.acct === social.acct;
        const n = personRow({
          name: m.name,
          // The pose line is rewritten in place on the live pass, because a repaint rebuilds every button.
          sub: partyPoseText(m.p),
          online: m.online,
          colour: me ? null : PARTY_GREEN_CSS,
          lead: m.acct === p.leader,
        });
        if (n.subNode) liveSubs.push({ el: n.subNode, of: () => partyPoseText(m.p) });
        if (!me && leads && canLead()) n.append(btn(MAKE_LEADER_TEXT, { enabled: m.online !== false, why: 'offline', run: () => act({ k: 'party.lead', acct: m.acct }) }));
        if (!me && leads) n.append(btn('Kick', { warn: true, run: () => act({ k: 'party.kick', acct: m.acct }) }));
        out.push(n);
      }
      out.push(...journeyBody());
      const leave = el('div', 'dfsocial-row');
      leave.append(btn(t('social.leaveParty', 'Leave party'), { warn: true, run: () => act({ k: 'party.leave' }) }));
      out.push(leave);
    }
    out.push(...invitesBody());
    return out;
  };

  const letterWordText = (error) => (error === 'signed-out' ? LETTERS_SIGNED_OUT_TEXT : accountRefusalText(error));
  const senderNode = (cls, text, l) => {
    const n = el('div', cls, text);
    for (const g of glyphBadges(l)) { const svg = glyphSvgNode(doc, g, 'dfsocial-glyph', 1.6); if (svg) n.append(svg); }
    return n;
  };
  const lettersTo = (mode, id = null) => { letters.mode = mode; letters.id = id; letters.del = null; lettersRev++; ui++; if (open) repaint(); };
  const writeTo = (to = null, subject = '', account = null) => {
    if (to != null) letters.draft = { to: String(to), account: typeof account === 'string' && account ? account : null, subject: String(subject ?? ''), body: '' };
    letters.word = '';
    lettersTo('write');
  };
  const openLetter = (id) => {
    letters.word = '';
    lettersTo('read', id);
    mail.open(id).then((r) => {
      if (r.ok) return;
      letters.word = letterWordText(r.error);
      if (r.error === 'no-letter') letters.mode = 'list';
      ui++;
    });
  };

  const listBody = () => {
    if (mail.state === 'signed-out') return [el('div', 'dfsocial-empty', LETTERS_SIGNED_OUT_TEXT)];
    if (mail.state === 'guest') return [el('div', 'dfsocial-empty', accountRefusalText('mail-needs-account'))];
    const out = [];
    const acts = el('div', 'dfsocial-acts');
    acts.append(btn(t('social.writeALetter', 'Write a letter'), { run: () => writeTo('') }));
    out.push(acts);
    if (letters.word) out.push(el('div', 'dfsocial-empty', letters.word));
    if (mail.state === 'error') out.push(el('div', 'dfsocial-err', letterWordText(mail.error)));
    if (mail.state === 'unknown') { out.push(el('div', 'dfsocial-empty', LETTERS_LOOKING_TEXT)); return out; }
    out.push(el('div', 'dfsocial-sec', `Letters (${mail.letters.length}/${mail.max})`));
    if (!mail.letters.length) out.push(el('div', 'dfsocial-empty', NO_LETTERS_TEXT));
    for (const l of mail.letters) {
      const row = el('button', `dfsocial-letter${l.read ? ' read' : ''}`);
      row.type = 'button';
      row.setAttribute('aria-label', `${l.read ? '' : t('social.unread', 'Unread. ')}From ${l.from}: ${l.subject}`);
      row.append(el('div', `dfsocial-dot${l.read ? '' : ' unread'}`));
      const who = el('div', 'dfsocial-who');
      who.append(senderNode('dfsocial-name', l.from, l), el('div', 'dfsocial-sub', l.subject));
      const age = el('span', 'dfsocial-age', letterAgeText(l.sentAt, mail.now()));
      liveSubs.push({ el: age, of: () => letterAgeText(l.sentAt, mail.now()) });
      row.append(who, age);
      row.addEventListener('click', () => openLetter(l.id));
      out.push(row);
    }
    return out;
  };

  const readBody = () => {
    const out = [];
    const top = el('div', 'dfsocial-acts');
    top.append(btn('Back', { run: () => { letters.word = ''; lettersTo('list'); } }));
    out.push(top);
    const l = mail.opened.get(letters.id);
    if (!l) { out.push(el('div', letters.word ? 'dfsocial-err' : 'dfsocial-empty', letters.word || LETTERS_LOOKING_TEXT)); return out; }
    const head = el('div', 'dfsocial-letterhead');
    const age = el('div', 'dfsocial-sub', `Sent ${letterAgeText(l.sentAt, mail.now())}`);
    liveSubs.push({ el: age, of: () => `Sent ${letterAgeText(l.sentAt, mail.now())}` });
    const titled = titleBadge(l)?.text ?? null;
    head.append(el('div', 'dfsocial-subject', l.subject), senderNode('dfsocial-sub', `From ${l.from}${titled ? ` - ${titled}` : ''}`, l), age);
    out.push(head, el('div', 'dfsocial-lettertext', l.body));
    if (letters.word) out.push(el('div', 'dfsocial-err', letters.word));
    if (keepLetter && letters.kept.has(l.id)) out.push(el('div', 'dfsocial-empty', LETTER_KEPT_NOTE));
    const acts = el('div', 'dfsocial-acts');
    acts.append(btn('Reply', { enabled: handleShapeOk(l.from), why: t('social.noUsername', 'no username'), run: () => writeTo(l.from, replySubject(l.subject)) }));
    if (keepLetter) {
      const kept = letters.kept.has(l.id);
      acts.append(btn(kept ? t('social.keptInYour', 'Kept in your journal') : t('social.keepInMy', 'Keep in my journal'), { enabled: !kept, run: () => {
        if (keepLetter(l) === true) { letters.kept.add(l.id); letters.word = ''; } else letters.word = LETTER_KEEP_FAILED_TEXT;
        ui++; if (open) repaint();
      } }));
    }
    acts.append(letters.del === l.id
      ? btn(t('social.sure', 'Sure?'), { warn: true, run: () => {
        letters.del = null;
        mail.remove(l.id).then((r) => { letters.word = r.ok ? t('social.letterThrownAway', 'Letter thrown away.') : letterWordText(r.error); if (r.ok) letters.mode = 'list'; ui++; });
      } })
      : btn('Delete', { run: () => { letters.del = l.id; letters.delAt = social.now(); ui++; if (open) repaint(); } }));
    out.push(acts);
    return out;
  };

  const writeBody = () => {
    const d = letters.draft;
    const form = el('div', 'dfsocial-form');
    const field = (tag, label, value, max) => {
      const f = doc.createElement(tag);
      f.className = 'dfsocial-field';
      if (tag === 'input') f.type = 'text';
      f.maxLength = max;
      f.value = value;
      f.setAttribute('aria-label', label);
      f.setAttribute('autocomplete', 'off');
      form.append(el('div', 'dfsocial-label', label), f);
      return f;
    };
    const to = field('input', 'To', d.to, HANDLE_MAX_LEN);
    to.setAttribute('spellcheck', 'false');
    const subject = field('input', 'Subject', d.subject, LETTER_SUBJECT_MAX);
    const body = field('textarea', 'Letter', d.body, LETTER_BODY_MAX);
    body.rows = 8;
    const count = el('div', 'dfsocial-count', '');
    form.append(count);
    const paintCount = () => {
      const lines = cleanBody(body.value).split('\n').length;
      const over = lines > LETTER_LINES_MAX;
      const t = `${body.value.length}/${LETTER_BODY_MAX}${over ? ` - ${lines}/${LETTER_LINES_MAX} lines` : ''}`;
      if (count.textContent !== t) count.textContent = t;
      count.className = `dfsocial-count${over ? ' over' : ''}`;
    };
    paintCount();
    to.addEventListener('input', () => { d.to = to.value; d.account = null; });
    subject.addEventListener('input', () => { d.subject = subject.value; });
    body.addEventListener('input', () => { d.body = body.value; paintCount(); });
    const out = [form];
    if (letters.word) out.push(el('div', 'dfsocial-err', letters.word));
    const send = () => {
      if (letters.sending) return;
      letters.sending = true; letters.word = ''; ui++; if (open) repaint();
      mail.send({ to: d.to, account: d.account, subject: d.subject, body: d.body }).then((r) => {
        letters.sending = false;
        if (r.ok) {
          letters.draft = { to: '', subject: '', body: '' };
          letters.word = `Your letter to ${r.to} is on its way.`;
          letters.mode = 'list';
        } else letters.word = letterWordText(r.error);
        ui++;
      });
    };
    body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
    const acts = el('div', 'dfsocial-acts');
    acts.append(
      btn(letters.sending ? t('social.sending', 'Sending...') : t('social.send', 'Send'), { enabled: !letters.sending, run: send }),
      btn('Cancel', { enabled: !letters.sending, run: () => { letters.draft = { to: '', subject: '', body: '' }; letters.word = ''; lettersTo('list'); } }));
    out.push(acts);
    Promise.resolve().then(() => { if (letters.mode === 'write' && open) (d.to ? (d.subject ? body : subject) : to).focus?.(); });
    return out;
  };

  const lettersBody = () => (letters.mode === 'write' ? writeBody() : letters.mode === 'read' ? readBody() : listBody());

  const guildField = (form, label, value, max, onInput) => {
    const f = doc.createElement('input');
    f.className = 'dfsocial-field';
    f.type = 'text';
    f.maxLength = max;
    f.value = value;
    f.setAttribute('aria-label', label);
    f.setAttribute('autocomplete', 'off');
    f.setAttribute('spellcheck', 'false');
    f.addEventListener('input', () => { onInput(f.value); paintLiveBtns(); });
    form.append(el('div', 'dfsocial-label', label), f);
    return f;
  };
  const guildDo = (promise, okWord = '', after = null) => {
    guildUi.word = ''; guildUi.arm = null; ui++;
    Promise.resolve(promise).then((r) => {
      guildUi.bad = !r?.ok;
      guildUi.word = r?.ok ? guildDoneText(typeof okWord === 'function' ? okWord(r) : okWord, r) : guildWordText(r?.error, r, Math.floor(social.now() / 1000));
      if (r?.ok) after?.(r);
      ui++;
    });
  };
  const rowActs = (r) => {
    r.className += ' wrap';
    const acts = el('div', 'dfsocial-rowacts');
    r.append(acts);
    return acts;
  };
  const armed = (key) => guildUi.arm === key;
  const arm = (key) => { guildUi.arm = key; guildUi.armAt = social.now(); ui++; if (open) repaint(); };
  const rankName = (g, r) => (Array.isArray(g.ranks) ? g.ranks[r] : null) ?? GUILD_RANK_NAMES[r] ?? String(r);

  const guildJoinBody = (g) => {
    const out = [el('div', 'dfsocial-empty', GUILD_NONE_TEXT)];
    for (const line of GUILD_PRIMER_LINES) out.push(el('div', 'dfsocial-note', line));
    const busy = g.busy;
    if (g.invites.length) {
      out.push(el('div', 'dfsocial-sec', t('social.sec.invitations', 'Invitations')));
      for (const inv of g.invites) {
        const r = personRow({ name: `${inv.name} [${inv.tag}]`, sub: `invited by ${inv.by}` });
        rowActs(r).append(btn('Join', { enabled: !busy, why: 'a moment', run: () => guildDo(g.answer(inv.guild, true), `You joined ${inv.name}.`) }),
          btn('Decline', { enabled: !busy, why: 'a moment', run: () => guildDo(g.answer(inv.guild, false), 'Invitation declined.') }));
        out.push(r);
      }
    }
    out.push(el('div', 'dfsocial-sec', t('social.guild.foundACompany', 'Found a company')));
    const d = guildUi.draft;
    const form = el('div', 'dfsocial-form');
    guildField(form, t('social.guild.companyName', 'Company name'), d.name, GUILD_NAME_MAX, (v) => { d.name = v; });
    guildField(form, 'Tag', d.tag, 4, (v) => { d.tag = v; });
    form.append(el('div', 'dfsocial-empty', GUILD_FOUND_COST_TEXT));
    out.push(form);
    const acts = el('div', 'dfsocial-acts');
    acts.append(liveBtn('Found', () => ({ enabled: !g.busy && !!guildNameOf(d.name) && !!guildTagOf(d.tag), why: g.busy ? 'a moment' : 'a name of 3 to 32 characters and a tag of 2 to 4 letters or digits' }),
      { run: () => guildDo(g.found(d.name, d.tag), t('social.guild.yourCompanyIs', 'Your company is founded.'), () => { d.name = ''; d.tag = ''; }) }));
    out.push(acts);
    return out;
  };

  const guildStoresNodes = (g, ps, me) => {
    const out = [];
    const W = ps.writs;
    const whose = `${g.guild?.id ?? ''}|${ps.character?.() ?? ''}`;
    if (guildUi.storesFor !== whose) {
      guildUi.storesFor = whose; guildUi.storesAsked = false; guildUi.storesError = null; W.state.guildStores = null; W.state.writBudget = null;
    }
    if (!guildUi.storesAsked) {
      guildUi.storesAsked = true; guildUi.storesError = null;
      Promise.resolve(W.guildStores()).then((r) => { guildUi.storesError = r?.ok ? null : (r?.error ?? 'server'); ui++; }, () => { guildUi.storesError = 'offline'; ui++; });
    }
    const gs = W.state.guildStores;
    const d = guildUi.draft;
    out.push(el('div', 'dfsocial-sec', t('social.guild.companyStores', 'Company Stores')));
    if (!gs) {
      if (!guildUi.storesError) { out.push(el('div', 'dfsocial-note', 'Reading the company Stores...')); return out; }
      out.push(el('div', 'dfsocial-note', `The company Stores cannot be read now: ${guildWordText(guildUi.storesError)}`));
      const again = el('div', 'dfsocial-acts');
      again.append(btn('Try again', { enabled: !W.busy, why: 'a moment', run: () => { guildUi.storesAsked = false; ui++; if (open) repaint(); } }));
      out.push(again);
      return out;
    }
    if (!gs.rows.length) out.push(el('div', 'dfsocial-note', t('social.guild.theCompanyStores', 'The company Stores hold nothing yet. Any member may put in from their own Stores.')));
    const unitsTyped = () => { const t = String(d.storeUnits ?? '').trim(); const n = /^\d+$/.test(t) ? Number(t) : 0; return guildMoveOk(n) ? n : 0; };
    const unitsEmpty = () => String(d.storeUnits ?? '').trim() === '';
    const pick = (label, options, value, onPick) => {
      const s = doc.createElement('select');
      s.className = 'dfsocial-field';
      s.setAttribute('aria-label', label);
      for (const [k, text] of options) { const o = doc.createElement('option'); o.value = k; o.textContent = text; if (k === value) o.selected = true; s.append(o); }
      s.addEventListener('change', () => { onPick(s.value); paintLiveBtns(); });
      return s;
    };
    const stores = ps.mine?.() ?? new Map();
    const heldOf = (k) => { const v = [...stores.values()].find((x) => x.material === k); return v ? v.own + v.bought : 0; };
    const roomHeld = (k) => { const v = [...stores.values()].find((x) => x.material === k); return v ? v.own + v.bought + (v.gold | 0) + (v[LOOSE_ORIGIN] | 0) : 0; };
    const guildOf = (k) => gs.rows.find((r) => r.material === k)?.qty ?? 0;
    const mine = [...stores.values()].filter((v) => v.own + v.bought > 0);
    const takeable = gs.rows.filter((r) => gs.mayWithdraw || r.mine > 0);
    const outMost = (k) => { const r = gs.rows.find((x) => x.material === k); return r ? (gs.mayWithdraw ? r.qty : r.mine) : 0; };
    const putUnits = (k) => (unitsEmpty() ? Math.min(heldOf(k), Math.max(0, GUILD_STORES_MAX - guildOf(k))) : unitsTyped());
    const takeUnits = (k) => (unitsEmpty() ? Math.min(outMost(k), Math.max(0, STORES_MAX - roomHeld(k))) : unitsTyped());
    const form = el('div', 'dfsocial-form');
    if (mine.length) {
      if (!mine.some((v) => v.material === d.storeIn)) d.storeIn = mine[0].material;
      form.append(el('div', 'dfsocial-label', t('social.guild.putIn', 'Put in')), pick(t('social.guild.aMaterialOf', 'A material of your Stores'), mine.map((v) => [v.material, `${ps.name(v.material, 2)} (${(v.own + v.bought).toLocaleString('en-US')})`]), d.storeIn, (k) => { d.storeIn = k; }));
    }
    if (takeable.length) {
      if (!takeable.some((r) => r.material === d.storeOut)) d.storeOut = takeable[0].material;
      form.append(el('div', 'dfsocial-label', t('social.guild.takeOut', 'Take out')), pick(t('social.guild.aMaterialOfThe', 'A material of the company Stores'), takeable.map((r) => [r.material, `${ps.name(r.material, 2)} (${outMost(r.material).toLocaleString('en-US')})`]), d.storeOut, (k) => { d.storeOut = k; }));
    }
    guildField(form, t('social.stores.units', 'Units (leave empty for all)'), d.storeUnits ?? '', String(STORES_MAX).length, (x) => { d.storeUnits = x; });
    const walled = walledText(stores, 'guild', (k) => ps.name(k, 2));
    if (walled) form.append(el('p', 'dfsocial-note', walled));
    out.push(form);
    const acts = el('div', 'dfsocial-acts');
    if (mine.length) {
      acts.append(liveBtn(t('social.guild.putIn', 'Put in'), () => {
        const n = putUnits(d.storeIn), k = d.storeIn;
        const why = W.busy ? 'a moment' : !n ? (unitsEmpty() ? t('social.stores.noRoom', 'the company Stores have no room for more of it') : `a number from 1 to ${STORES_MAX.toLocaleString('en-US')}`)
          : n > heldOf(k) ? `your Stores hold ${heldOf(k).toLocaleString('en-US')}`
            : guildOf(k) + n > GUILD_STORES_MAX ? `the company Stores hold at most ${GUILD_STORES_MAX.toLocaleString('en-US')} of a material` : '';
        return { enabled: !why, why };
      }, {
        run: () => { const k = d.storeIn, n = putUnits(k); if (n > 0 && k) guildDo(W.deposit(k, n), `${n.toLocaleString('en-US')} ${ps.name(k, n)} put in the company Stores.`, () => { d.storeUnits = ''; }); },
      }));
      const allMoves = () => mine.map((v) => [v.material, Math.min(v.own + v.bought, Math.max(0, GUILD_STORES_MAX - guildOf(v.material)))]).filter(([, n]) => n > 0);
      acts.append(liveBtn(t('social.stores.putAll', 'Put in all'), () => {
        const why = W.busy ? 'a moment' : !allMoves().length ? t('social.stores.noRoomAll', 'the company Stores have no room for any of it') : '';
        return { enabled: !why, why };
      }, {
        run: () => guildDo(guildPutAll(W, allMoves()).then((r) => (!r.ok && r.moved > 0 ? { ok: true, moved: r.moved, stopped: r } : r)),
          (r) => (r.stopped
            ? t('social.stores.putAllStopped', '{n, plural, one {# material} other {# materials}} went in, then the company Stores refused: {why}', { n: r.moved, why: guildWordText(r.stopped.error, r.stopped, Math.floor(social.now() / 1000)) })
            : t('social.stores.putAllDone', '{n, plural, one {# material} other {# materials}} put in the company Stores.', { n: r.moved }))),
      }));
    }
    if (gs.rows.length) {
      acts.append(liveBtn(t('social.guild.takeOut', 'Take out'), () => {
        const n = takeUnits(d.storeOut), k = d.storeOut;
        const why = !takeable.length ? t('social.guild.officersAndThe', 'Officers and the captain only, or your own deposits')
          : W.busy ? 'a moment' : !n ? (unitsEmpty() ? t('social.stores.noRoomMine', 'your Stores have no room for more of it') : `a number from 1 to ${STORES_MAX.toLocaleString('en-US')}`)
            : n > outMost(k) ? (gs.mayWithdraw ? `the company Stores hold ${outMost(k).toLocaleString('en-US')}` : `you put in ${outMost(k).toLocaleString('en-US')} of your own`)
              : roomHeld(k) + n > STORES_MAX ? `your Stores hold at most ${STORES_MAX.toLocaleString('en-US')} of a material` : '';
        return { enabled: !why, why };
      }, {
        run: () => { const k = d.storeOut, n = takeUnits(k); if (n > 0 && k) guildDo(W.withdrawStores(k, n), `${n.toLocaleString('en-US')} ${ps.name(k, n)} taken into your Stores.`, () => { d.storeUnits = ''; }); },
      }));
    }
    out.push(acts);
    for (const r of gs.rows) out.push(personRow({ name: `${Number(r.qty).toLocaleString('en-US')} ${ps.name(r.material, r.qty)}`, sub: r.mine ? `${Number(r.mine).toLocaleString('en-US')} of them yours` : '' }));
    if (gs.moves?.length) out.push(el('div', 'dfsocial-label', `The last ${gs.moves.length === 1 ? 'move' : `${gs.moves.length} moves`}`));
    for (const m of gs.moves ?? []) out.push(personRow({ name: `${m.who} ${m.delta > 0 ? t('social.guild.putInLc', 'put in') : t('social.guild.tookOut', 'took out')} ${Math.abs(m.delta).toLocaleString('en-US')} ${ps.name(m.material, Math.abs(m.delta))}` }));
    const b = W.state.writBudget;
    if (writMay(me, 'writBudget')) {
      out.push(el('div', 'dfsocial-sec', t('social.guild.writBudget', 'Writ budget')));
      out.push(el('div', 'dfsocial-note', `The Imperial Argents your Officers may spend on company writs each week, from the Imperial Argents treasury${b ? ` (${marksText(b.budget)}, ${marksText(b.spent)} posted this week)` : ''}. Your own writs do not count.`));
      const bform = el('div', 'dfsocial-form');
      guildField(bform, t('social.guild.argentsAWeek', 'Argents a week'), d.budget ?? '', String(WRIT_BUDGET_MAX).length, (x) => { d.budget = x; });
      out.push(bform);
      const typed = () => { const t = String(d.budget ?? '').trim(); const n = /^\d+$/.test(t) ? Number(t) : null; return n != null && writBudgetOk(n) ? n : null; };
      const bacts = el('div', 'dfsocial-acts');
      bacts.append(liveBtn('Set', () => ({ enabled: !W.busy && typed() != null, why: W.busy ? 'a moment' : `an amount from 0 to ${marksText(WRIT_BUDGET_MAX)}` }), {
        run: () => { const n = typed(); if (n != null) guildDo(W.budget(n), `The Officers' writ budget is ${marksText(n)} a week.`, () => { d.budget = ''; }); },
      }));
      out.push(bacts);
    } else if (writMay(me, 'postWrit') && b) {
      out.push(el('div', 'dfsocial-note', `Your writ budget this week: ${marksText(b.left)} of ${marksText(b.budget)} left.`));
    }
    return out;
  };

  const guildHallNodes = (g, v, me) => {
    const out = [el('div', 'dfsocial-sec', t('social.sec.hall', 'Hall'))];
    const hall = v.hall;
    if (!hall) {
      out.push(el('div', 'dfsocial-note', GUILD_HALL_NONE_TEXT));
      const counted = guildHallGoldText(v.hallGold, v.treasury);
      if (counted) out.push(el('div', 'dfsocial-note', counted));
      return out;
    }
    out.push(personRow({ name: guildHallWhereText(hall), sub: `Who may enter: ${GUILD_HALL_ENTRY_WORDS[hall.entry] ?? GUILD_HALL_ENTRY_WORDS.guild} · bought for ${Number(hall.paid).toLocaleString('en-US')} gold` }));
    const acts = el('div', 'dfsocial-acts');
    if (hallMay(me, 'hallEntry')) {
      const next = GUILD_HALL_ENTRIES[(Math.max(0, GUILD_HALL_ENTRIES.indexOf(hall.entry)) + 1) % GUILD_HALL_ENTRIES.length];
      acts.append(btn(next === 'public' ? 'Open it to anyone' : 'Members only', { enabled: !g.busy, why: 'a moment', run: () => guildDo(g.setHallEntry(next), `Who may enter the hall: ${GUILD_HALL_ENTRY_WORDS[next]}.`) }));
    }
    if (hallMay(me, 'hall')) {
      const back = homeSaleRefund(Number(hall.paid) || 0);
      acts.append(armed('hall-sell') ? btn(`Sure? ${back.toLocaleString('en-US')} gold back, plus half its pieces' cost`, { warn: true, enabled: !g.busy, why: 'a moment', run: () => guildDo(g.sellHall(), guildHallSoldText) })
        : btn('Sell the hall', { enabled: !g.busy, why: 'a moment', run: () => arm('hall-sell') }));
    }
    if (acts.children.length) out.push(acts);
    return out;
  };

  const guildPagesOf = (g) => [
    ['overview', 'Overview'], ['members', 'Members'], ['treasury', 'Treasury'], ['vault', 'Vault'],
    ...(g.profStores?.writs && g.profStores.open?.() === true ? [['stores', 'Stores']] : []),
    ['garrison', 'Garrison'],
    ['farms', 'Farms'],
    ['arms', 'Arms'], ['settings', 'Settings'],
  ];
  const svgPicture = (svg, w, h, alt) => {
    const img = doc.createElement('img');
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    img.setAttribute('width', String(w)); img.setAttribute('height', String(h)); img.setAttribute('alt', alt);
    return img;
  };
  const selectOf = (label, options, value, onPick) => {
    const s = doc.createElement('select');
    s.className = 'dfsocial-field';
    s.setAttribute('aria-label', label);
    for (const [k, text] of options) { const o = doc.createElement('option'); o.value = k; o.textContent = text; if (k === value) o.selected = true; s.append(o); }
    s.addEventListener('change', () => { onPick(s.value); paintLiveBtns(); });
    return s;
  };

  const guildHead = (g, v, me) => {
    const head = el('div', 'dfsocial-letterhead dfsocial-guildhead');
    head.append(svgPicture(bannerSvg(v.heraldry, { width: 32 }), 32, 96, v.heraldry ? heraldryText(v.heraldry) : t('social.guild.anUndrawnBanner', 'An undrawn banner')));
    const who = el('div', 'dfsocial-who');
    const stats = el('div', 'dfguild-stats');
    const stat = (label, value, sub = null) => {
      const s = el('div', 'dfguild-stat');
      s.append(el('div', 'dfguild-statlabel', label), el('div', 'dfguild-statvalue', value));
      if (sub) { const n = el('div', 'dfguild-statsub', sub()); s.append(n); liveSubs.push({ el: n, of: sub }); }
      stats.append(s);
    };
    stat(t('social.guild.stat.rank', 'Rank'), rankName(v, me));
    stat(t('social.guild.stat.gold', 'Gold'), Number(v.treasury).toLocaleString('en-US'));
    if (g.marks?.state?.open === true) stat(t('social.guild.stat.silver', 'Argents'), Number(v.marks ?? 0).toLocaleString('en-US'));
    stat(t('social.guild.stat.members', 'Members'), `${v.members.length}/${GUILD_MEMBERS_MAX}`, () => guildOnlineText(g.guild?.members ?? v.members, g.now()));
    stat(t('social.guild.stat.vault', 'Vault'), `${v.vault?.used ?? 0}/${v.vault?.max ?? GUILD_VAULT_SLOTS}`);
    stat(t('social.guild.stat.hall', 'Hall'), v.hall ? REGION_NAMES[v.hall.region] ?? t('social.guild.stat.bay', 'Iliac Bay') : t('social.guild.stat.noHall', 'None'));
    who.append(el('div', 'dfsocial-subject', `${v.name} [${v.tag}]`), stats);
    head.append(who);
    return head;
  };
  let stripBtns = new Map();
  let stripEl = null, stripPage = null;
  const guildStrip = (g, page, v) => {
    const strip = el('div', 'dfsocial-subtabs dfguild-nav');
    strip.setAttribute('role', 'tablist');
    let row = false;
    try { row = win.matchMedia?.(GUILD_SMALL_QUERY)?.matches === true; } catch { row = false; }
    strip.setAttribute('aria-orientation', row ? 'horizontal' : 'vertical');
    stripBtns = new Map();
    stripEl = strip; stripPage = page;
    const counts = { members: `${v.members.length}/${GUILD_MEMBERS_MAX}`, vault: `${v.vault?.used ?? 0}/${v.vault?.max ?? GUILD_VAULT_SLOTS}` };
    const words = guildPageWords();
    const names = guildPageNames();
    for (const [id, label] of guildPagesOf(g)) {
      const b = el('button', `dfsocial-subtab${id === page ? ' active' : ''}`);
      const top = el('span', 'dfguild-navtop');
      top.append(el('span', 'dfguild-navlabel', names[id] ?? label), ...(counts[id] ? [el('span', 'dfguild-navcount', counts[id])] : []));
      b.append(top, el('span', 'dfguild-navsub', words[id] ?? ''));
      stripBtns.set(id, b);
      b.type = 'button'; b.dataset.page = id;
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === page ? 'true' : 'false');
      b.setAttribute('tabindex', id === page ? '0' : '-1');
      b.addEventListener('click', b.turn = () => {
        if (guildUi.page === id) return;
        guildUi.page = id; guildUi.arm = null;
        if (id === 'vault') guildUi.vaultAsked = false;
        if (id === 'settings') guild?.refresh?.();
        ui++; if (open) repaint();
        if (open) stripBtns.get(id)?.focus?.();
      });
      strip.append(b);
    }
    return strip;
  };

  const guildCharterNodes = (g, v, me) => {
    const T = territory?.();
    if (!T) return [];
    const before = T.sig();
    Promise.resolve(T.refresh()).then(() => { if (T.sig() !== before) { ui++; if (open) repaint(); } }, () => {});
    const out = [el('div', 'dfsocial-sec', t('social.guild.cityCharter', 'City Charter'))];
    const d = guildUi.draft;
    const captain = me === GUILD_RANK_MASTER;
    const c = T.myCharter();
    if (c) {
      out.push(personRow({ name: `${c.name}, ${c.town}`, sub: `${c.members.length} of ${CHARTER_COMPANIES_MAX} Companies. Members gather and loot ${TERRITORY_YIELD_PCT}% more inside its territory.` }));
      for (const m of c.members) out.push(personRow({ name: `${m.name} [${m.tag}]`, sub: m.id === v.id ? t('social.guild.yourCompany', 'Your Company') : t('social.guild.companySub', 'Company') }));
      for (const i of c.invites) out.push(personRow({ name: `${i.name} [${i.tag}]`, sub: `Invited by ${i.by}` }));
      if (!captain) return out;
      const form = el('div', 'dfsocial-form');
      guildField(form, t('social.guild.inviteACompany', 'Invite a Company by its tag'), d.charterTag ?? '', 4, (x) => { d.charterTag = x; });
      out.push(form);
      const acts = el('div', 'dfsocial-acts');
      acts.append(liveBtn('Invite', () => ({ enabled: !g.busy && !!guildTagOf(d.charterTag ?? '') && c.members.length + c.invites.length < CHARTER_COMPANIES_MAX,
        why: c.members.length + c.invites.length >= CHARTER_COMPANIES_MAX ? `the Charter holds ${CHARTER_COMPANIES_MAX} Companies` : t('social.guild.aTagOf', 'a tag of 2 to 4 letters or digits') }), {
        run: () => { const tag = guildTagOf(d.charterTag ?? ''); if (tag) guildDo(T.invite(tag), `[${tag}] is invited to ${c.name}.`, () => { d.charterTag = ''; }); },
      }));
      acts.append(armed('charter-leave')
        ? btn(c.members.length === 1 ? 'Sure? The Charter ends with you' : 'Sure? Your Company leaves the Charter', { warn: true, enabled: !g.busy, why: 'a moment', run: () => guildDo(T.leave(), `Your Company left ${c.name}.`) })
        : btn('Leave the Charter', { enabled: !g.busy, why: 'a moment', run: () => arm('charter-leave') }));
      out.push(acts);
      return out;
    }
    for (const i of T.invitesToMe()) {
      const r = personRow({ name: `${i.name}, ${i.town}`, sub: `${i.by} invites your Company to hold the city together` });
      if (captain) {
        const acts = rowActs(r);
        acts.append(btn('Accept', { enabled: !g.busy, why: 'a moment', run: () => guildDo(T.answer(i.mapId, true), `Your Company joined ${i.name}.`) }));
        acts.append(btn('Decline', { enabled: !g.busy, why: 'a moment', run: () => guildDo(T.answer(i.mapId, false), 'Invitation declined.') }));
      }
      out.push(r);
    }
    if (!v.hall) { out.push(el('div', 'dfsocial-note', t('social.guild.aCompanyNeeds', 'A Company needs a hall to found or join a City Charter.'))); return out; }
    const at = T.foundingAt();
    if (!at) { out.push(el('div', 'dfsocial-note', t('social.guild.yourHallS', 'Your hall\'s region has no capital for a Charter.'))); return out; }
    if (at.held) { out.push(el('div', 'dfsocial-note', `${at.name} already has a Charter. Its Captains can invite your Company.`)); return out; }
    out.push(el('div', 'dfsocial-note', `Up to ${CHARTER_COMPANIES_MAX} Companies with halls in this region can hold ${at.name} together under a City Charter. Their territories join round the city, and members gather and loot ${TERRITORY_YIELD_PCT}% more anywhere inside it.`));
    if (!captain) return out;
    const form = el('div', 'dfsocial-form');
    guildField(form, t('social.guild.charterName', 'Charter name'), d.charterName ?? '', 32, (x) => { d.charterName = x; });
    out.push(form);
    const acts = el('div', 'dfsocial-acts');
    acts.append(liveBtn(`Found the Charter of ${at.name}`, () => ({ enabled: !g.busy && !!charterNameOf(d.charterName ?? ''), why: g.busy ? 'a moment' : 'a name of 3 to 32 characters' }), {
      run: () => { const nm = charterNameOf(d.charterName ?? ''); if (nm) guildDo(T.found(nm, at), `${nm} holds ${at.name}.`, () => { d.charterName = ''; }); },
    }));
    out.push(acts);
    return out;
  };

  const guildGarrisonNodes = (g, v, me) => {
    const B = garrison?.();
    if (!B) return [el('div', 'dfsocial-empty', t('social.guild.garrisonsAreKept', 'Garrisons are kept online.'))];
    const before = B.sig();
    Promise.resolve(B.refresh()).then(() => { if (B.sig() !== before) { ui++; if (open) repaint(); } }, () => {});
    const mine = B.mine();
    if (!mine) return [el('div', 'dfsocial-empty', B.loaded?.() ? 'This character keeps no garrison (join a Company with a hall first).' : 'Reading the garrison...')];
    const out = [];
    const d = guildUi.draft;
    const townName = (mapId) => territory?.()?.townName?.(mapId) ?? t('social.guild.theTown', 'the town');
    const dismissNodes = (which, gv) => {
      const key = `garrison-dismiss:${which}`;
      const held = TROOPS.filter((tr) => gv.troops[tr.key] > 0);
      const dd = (d[key] ??= { type: held[0].key, n: 1, sure: false });
      if (!gv.troops[dd.type]) Object.assign(dd, { type: held[0].key, n: 1, sure: false });
      const tr = troopOf(dd.type);
      const max = gv.troops[tr.key];
      dd.n = Math.min(Math.max(1, dd.n), max);
      const plan = dismissFit(gv.troops, gv.orders, tr.key, dd.n);
      const recalled = plan ? orderedTotal(plan.recalled) : 0;
      const redo = (fn) => { fn(); dd.sure = false; ui++; if (open) repaint(); };
      out.push(el('div', 'dfsocial-label', t('social.garrison.dismiss.title', 'Dismiss soldiers')));
      const pick = el('div', 'dfsocial-acts');
      pick.append(selectOf(t('social.garrison.dismiss.type', 'Soldier type'), held.map((h) => [h.key, `${h.name} (${gv.troops[h.key]})`]), dd.type, (k) => redo(() => { dd.type = k; dd.n = 1; })));
      out.push(pick);
      const r = personRow({ name: t('social.garrison.dismiss.count', 'How many: {n, number} of {max, number}', { n: dd.n, max }) });
      rowActs(r).append(
        btn('-', { enabled: dd.n > 1, why: t('social.garrison.dismiss.whyOne', 'at least one'), run: () => redo(() => { dd.n--; }) }),
        btn('+', { enabled: dd.n < max, why: t('social.garrison.dismiss.whyAll', 'all selected'), run: () => redo(() => { dd.n++; }) }),
        btn(t('social.garrison.dismiss.all', 'All'), { enabled: dd.n < max, why: t('social.garrison.dismiss.whyAll', 'all selected'), run: () => redo(() => { dd.n = max; }) }));
      out.push(r);
      const idle = Math.max(0, gv.total - orderedTotal(gv.orders));
      out.push(el('div', 'dfsocial-note', t('social.garrison.dismiss.idle', 'In the barracks: {idle, number} of {total, number} soldiers.', { idle, total: gv.total })));
      if (recalled) {
        const from = [];
        if (plan.recalled.march) from.push(t('social.garrison.dismiss.fromFront', '{n, number} from the front', { n: plan.recalled.march }));
        for (const rt of ROUTES) if (plan.recalled.routes[rt.key]) from.push(t('social.garrison.dismiss.fromRoute', '{n, number} from {route}', { n: plan.recalled.routes[rt.key], route: rt.name }));
        out.push(el('div', 'dfsocial-note', t('social.garrison.dismiss.recall', 'Too few soldiers would remain for their orders, so {recalled, plural, one {# is} other {# are}} recalled first: {from}.', { recalled, from: from.join(', ') })));
      }
      const type = dd.n === 1 ? tr.one : tr.name;
      const go = el('div', 'dfsocial-acts');
      if (!dd.sure) go.append(btn(t('social.garrison.dismiss.go', 'Dismiss'), { enabled: !g.busy, why: t('social.garrison.dismiss.whyBusy', 'a moment'), run: () => { dd.sure = true; ui++; if (open) repaint(); } }));
      else {
        out.push(el('div', 'dfsocial-note', recalled
          ? t('social.garrison.dismiss.sureRecall', 'Dismiss {n, number} {type}? {recalled, plural, one {# soldier on orders is} other {# soldiers on orders are}} recalled first. This cannot be undone, and no gold is returned.', { n: dd.n, type, recalled })
          : t('social.garrison.dismiss.sure', 'Dismiss {n, number} {type}? This cannot be undone, and no gold is returned.', { n: dd.n, type })));
        go.append(
          btn(t('social.garrison.dismiss.confirm', 'Confirm dismissal'), { warn: true, enabled: !g.busy, why: t('social.garrison.dismiss.whyBusy', 'a moment'),
            run: () => guildDo(B.dismiss(which, tr.key, dd.n), t('social.garrison.dismissed', '{n, number} {type} dismissed.', { n: dd.n, type }), () => { delete d[key]; delete d[`garrison:${which}`]; }) }),
          btn(t('social.garrison.dismiss.cancel', 'Cancel'), { run: () => redo(() => {}) }));
      }
      out.push(go);
    };
    const one = (which, gv) => {
      const title = which === 'charter' ? t('social.guild.charterGarrison', 'Charter garrison') : t('social.guild.companyGuard', 'Company guard');
      out.push(el('div', 'dfsocial-sec', title));
      if (!gv) {
        out.push(el('div', 'dfsocial-note', which === 'charter' ? t('social.guild.yourCompanyIsIn', 'Your Company is in no City Charter. A Charter keeps up to 60 soldiers at its capital.') : t('social.guild.yourCompanyHas', 'Your Company has no hall. A Company keeps up to 12 soldiers at its hall\'s town.')));
        return;
      }
      out.push(personRow({ name: `${townName(gv.mapId)}: ${gv.total} of ${gv.max} soldiers`, sub: gv.days == null ? t('social.guild.nothingToFeed', 'Nothing to feed yet.') : `Supplies from the Company Stores last ${gv.days} ${gv.days === 1 ? 'day' : 'days'}.` }));
      for (const tr of TROOPS) {
        const r = personRow({ name: `${tr.name}: ${gv.troops[tr.key]}`, sub: `${troopRoleText(tr.key)} ${tr.gold.toLocaleString('en-US')} gold each. ${tr.note}. Eats ${Object.entries(tr.upkeep).map(([k, n]) => `${n} ${k}`).join(' and ')} a day.` });
        if (mine.command) {
          const acts = rowActs(r);
          for (const n of [1, 5]) {
            const room = gv.max - gv.total;
            acts.append(btn(`Recruit ${n}`, { enabled: !g.busy && room >= n, why: room < n ? 'the garrison is full' : 'a moment', run: () => guildDo(B.recruit(which, tr.key, n), `${n} ${n === 1 ? tr.one : tr.name} recruited for ${(tr.gold * n).toLocaleString('en-US')} gold.`) }));
          }
        }
        out.push(r);
      }
      if (mine.command && gv.total > 0) dismissNodes(which, gv);
      out.push(el('div', 'dfsocial-label', t('social.guild.suppliesInThe', 'Supplies in the Company Stores')));
      out.push(el('div', 'dfsocial-note', SUPPLIES.map((sp) => `${sp.name} ${Number(gv.have?.[sp.key] ?? 0).toLocaleString('en-US')}${gv.upkeep?.[sp.key] ? ` (${gv.upkeep[sp.key]} a day)` : ''}`).join(' · ')));
      const rep = gv.report;
      if (rep && (rep.deserted || rep.lost || rep.pushed || rep.saved)) {
        const bits = [];
        if (rep.deserted) bits.push(`${rep.deserted} deserted for want of supplies`);
        if (rep.lost) bits.push(`${rep.lost} fell at the front`);
        if (rep.saved) bits.push(t('social.garrison.report.saved', 'healers saved {n, number} at the front', { n: rep.saved }));
        if (rep.pushed) bits.push(t('social.guild.theBlightWas', 'the blight was pushed back'));
        out.push(el('div', 'dfsocial-note', `Since the last count: ${bits.join(', ')}.`));
      }
      out.push(el('div', 'dfsocial-label', t('social.label.orders', 'Orders')));
      const key = `garrison:${which}`;
      d[key] ??= { routes: { ...gv.orders.routes }, march: gv.orders.march };
      const draft = d[key];
      const used = () => ROUTE_KEYS.reduce((a, k) => a + draft.routes[k], 0) + draft.march;
      const row = (label, get, set) => {
        const r = personRow({ name: `${label}: ${get()}` });
        if (mine.command) {
          const acts = rowActs(r);
          acts.append(btn('-', { enabled: get() > 0, why: t('social.guild.noneOnIt', 'none on it'), run: () => { set(get() - 1); ui++; if (open) repaint(); } }));
          acts.append(btn('+', { enabled: used() < gv.total, why: t('social.guild.everySoldierHas', 'every soldier has an order'), run: () => { set(get() + 1); ui++; if (open) repaint(); } }));
        }
        out.push(r);
      };
      for (const rt of ROUTES) row(rt.name, () => draft.routes[rt.key], (n) => { draft.routes[rt.key] = Math.max(0, n); });
      row(t('social.guild.toTheFront', 'To the front'), () => draft.march, (n) => { draft.march = Math.max(0, n); });
      out.push(el('div', 'dfsocial-note', `${Math.max(0, gv.total - used())} hold the barracks. Soldiers at the front push Rodney's blight back each day and lose a tenth of their number.`));
      out.push(el('div', 'dfsocial-note', garrisonOrdersText(gv.troops, draft)));
      if (mine.command) {
        const acts = el('div', 'dfsocial-acts');
        acts.append(btn('Give these orders', { enabled: !g.busy, why: 'a moment', run: () => guildDo(B.orders(which, draft), 'Orders given.', () => { delete d[key]; }) }));
        out.push(acts);
      }
    };
    one('company', mine.company);
    one('charter', mine.charter);
    if (!mine.command) out.push(el('div', 'dfsocial-note', garrisonWordText('garrison-rank')));
    return out;
  };

  const guildFarmsNodes = (g, v) => {
    const F = farms?.();
    if (!F) return [el('div', 'dfsocial-empty', t('social.guild.farmsAreKept', 'Farms are kept online.'))];
    const before = F.sig();
    Promise.resolve(F.refresh()).then(() => { if (F.sig() !== before) { ui++; if (open) repaint(); } }, () => {});
    const mine = F.mine();
    if (!mine) return [el('div', 'dfsocial-empty', 'Reading the farms...')];
    const out = [el('div', 'dfsocial-sec', `Your farms, ${mine.farms.length} of ${mine.max}`)];
    out.push(el('div', 'dfsocial-note', t('farm.mode.companyHelp', 'Each farm adds to the Company Stores every day. Enter Farming Mode at its farmhouse door. Working three different beds earns your daily care bonus, and harvested crops also go into the Company Stores. If your territory stops reaching a farm, the farm is lost.')));
    for (const f of mine.farms) {
      const crop = cropOf(f.crop);
      const lastGot = f.last?.got ? Object.values(f.last.got).reduce((a, n) => a + n, 0) : 0;
      const r = personRow({ name: `${f.name}: ${crop?.name ?? f.crop}`, sub: `${f.today} units today${f.chores.length ? `, chores by ${f.chores.join(', ')}` : t('social.guild.noChoresYet', ', no chores yet')}.${lastGot ? ` Last harvest: ${lastGot} into the Stores.` : ''}` });
      const acts = rowActs(r);
      const at = F.atFarm(f.mapId);
      acts.append(btn(f.choreDone ? 'Chore done' : 'Do today\'s chore', { enabled: !g.busy && !f.choreDone && at, why: f.choreDone ? 'done for today' : at ? 'a moment' : 'stand at the farm', run: () => guildDo(F.chore(f.mapId), farmChoreDoneText(f.name)) }));
      if (mine.command) {
        acts.append(selectOf(`Crop at ${f.name}`, CROPS.map((c) => [c.key, c.name]), f.crop, (k) => { if (k !== f.crop) guildDo(F.crop(f.mapId, k), `${f.name} grows ${cropOf(k)?.name ?? k} from tomorrow.`); }));
        acts.append(armed(`farm-release:${f.mapId}`)
          ? btn('Sure? No gold back', { warn: true, enabled: !g.busy, why: 'a moment', run: () => guildDo(F.release(f.mapId), `${f.name} is no longer your Company's.`) })
          : btn('Let it go', { enabled: !g.busy, why: 'a moment', run: () => arm(`farm-release:${f.mapId}`) }));
      }
      out.push(r);
    }
    if (!mine.farms.length) out.push(el('div', 'dfsocial-empty', t('social.guild.yourCompanyHolds', 'Your Company holds no farm yet.')));
    out.push(el('div', 'dfsocial-sec', t('social.guild.farmsInYour', 'Farms in your territory')));
    if (!v.hall) { out.push(el('div', 'dfsocial-note', t('social.guild.yourCompanyNeeds', 'Your Company needs a hall, and the territory around it, to buy a farm.'))); return out; }
    const offers = F.offers();
    if (!offers.length) { out.push(el('div', 'dfsocial-note', t('social.guild.noFreeFarm', 'No free farm stands inside your territory or your Charter\'s yet. Territory grows as members earn Renown and work in the hall\'s region.'))); return out; }
    const d = guildUi.draft;
    d.farmCrop ??= 'food';
    out.push(el('div', 'dfsocial-note', `A farm costs ${mine.price.toLocaleString('en-US')} gold from the treasury. Crops: ${CROPS.map((c) => `${c.name} (${c.base} a day, ${c.note.toLowerCase()})`).join('; ')}.`));
    if (mine.command) {
      const form = el('div', 'dfsocial-form');
      form.append(el('div', 'dfsocial-label', t('social.guild.cropForA', 'Crop for a new farm')), selectOf(t('social.guild.cropForA', 'Crop for a new farm'), CROPS.map((c) => [c.key, c.name]), d.farmCrop, (k) => { d.farmCrop = k; }));
      out.push(form);
    }
    for (const p of offers) {
      const r = personRow({ name: p.name, sub: F.atFarm(p.mapId) ? t('social.guild.youAreStanding', 'You are standing at it.') : t('social.guild.freeToBuy', 'Free to buy') });
      if (mine.command) {
        const acts = rowActs(r);
        const full = mine.farms.length >= mine.max;
        acts.append(btn('Buy', { enabled: !g.busy && !full, why: full ? `your Company holds ${mine.max} farms` : 'a moment', run: () => guildDo(F.buy(p, d.farmCrop), `${p.name} is your Company's farm.`) }));
      }
      out.push(r);
    }
    if (!mine.command) out.push(el('div', 'dfsocial-note', t('social.guild.onlyTheCaptain', 'Only the Captain and the Officers buy farms and choose their crops.')));
    return out;
  };

  const guildTerritoryNodes = (v) => {
    const mine = v.hall ? territory?.()?.mine?.() : null;
    if (!mine) return [];
    const region = REGION_NAMES[v.hall.region] ?? t('social.guild.stat.bay', 'Iliac Bay');
    const out = [el('div', 'dfsocial-sec', t('social.guild.territory.head', 'Territory'))];
    out.push(el('div', 'dfsocial-note dfguild-decay', t('social.guild.territory.decay', 'Your territory grows as members earn Renown in {region}. At each Turning (Sunday 18:00 UTC), past weeks count half as much and the oldest drops out, so the circle shrinks unless members keep earning.', { region })));
    const work = territory?.()?.work?.();
    if (work) out.push(el('div', 'dfsocial-note', t('social.guild.territory.work', 'Gathering in {region}, crafting and farm chores grow it too, up to a daily limit for each member. Your work today: {n, number} of {max, number}.', { region, n: work.today, max: work.max })));
    if (!Array.isArray(mine.weeks)) return out;
    const now = mine.weeks[0] ?? 0, need = territoryKeepXp(mine.weeks);
    if (need <= 0) return out;
    out.push(el('div', 'dfsocial-note dfguild-keep', now >= need
      ? t('social.guild.territory.keepMet', 'This week: {now, number} territory XP, enough to keep the circle at least as large as it was when this week began.', { now })
      : t('social.guild.territory.keepShort', 'This week: {now, number} of {need, number} territory XP. Members need {left, number} more before the Turning to keep the circle at least as large as it was when this week began.', { now, need, left: need - now })));
    const bar = el('div', 'dfguild-keepbar');
    const fill = el('div', null);
    fill.style.width = `${Math.min(100, (now / need) * 100)}%`;
    bar.append(fill);
    out.push(bar);
    return out;
  };

  const guildOverviewNodes = (g, v, me) => {
    const out = [el('div', 'dfsocial-sec', t('social.theCompany', 'The company'))];
    out.push(el('div', 'dfsocial-note', v.heraldry ? heraldryText(v.heraldry) : GUILD_HERALDRY_NONE_TEXT));
    if (v.vault?.me) out.push(el('div', 'dfsocial-note', `At the vault: ${vaultStandingText(v.vault.me)}.`));
    out.push(...guildHallNodes(g, v, me));
    out.push(...guildTerritoryNodes(v));
    out.push(...callingNodes(v, el));
    out.push(...guildCharterNodes(g, v, me));
    out.push(el('div', 'dfsocial-sec', t('social.sec.elsewhere', 'Elsewhere')), el('div', 'dfsocial-empty', GUILD_ELSEWHERE_TEXT));
    return out;
  };

  const guildMembersNodes = (g, v, me) => {
    const out = [];
    const wait = { enabled: !g.busy, why: 'a moment' };
    const d = guildUi.draft;
    d.grants ??= {};
    out.push(el('div', 'dfsocial-sec', `Members (${v.members.length}/${GUILD_MEMBERS_MAX})`));
    const mayGrant = guildMay(me, 'vaultGrant');
    for (const m of v.members) {
      const standing = m.vault ? ` - ${vaultStandingText(m.vault)}${m.vault.granted ? ' (granted)' : ''}` : '';
      const fresh = () => g.guild?.members?.find((x) => x?.member === m.member) ?? m;
      const online = guildMemberOnline(m, g.now());
      const r = personRow({ name: m.you ? `${m.name} (you)` : m.name, sub: `${rankName(v, m.rank)}${standing}`, online, seen: guildSeenText(m, g.now()) });
      if (r.seenNode) liveSubs.push({ el: r.seenNode, of: () => guildSeenText(fresh(), g.now()) });
      if (r.dotNode) liveDots.push({ el: r.dotNode, of: () => guildMemberOnline(fresh(), g.now()) === true });
      const mayMove = [guildMayMove(me, m.rank, m.rank - 1), guildMayMove(me, m.rank, m.rank + 1)];
      const mayRemove = guildMay(me, 'remove') && guildOutranks(me, m.rank);
      const mayHand = guildMay(me, 'handOver');
      if (!m.you && (mayMove[0] || mayMove[1] || mayRemove || mayHand)) {
        const racts = rowActs(r);
        if (mayMove[0]) racts.append(btn('Promote', { ...wait, run: () => guildDo(g.rank(m.member, m.rank - 1), `${m.name} is ${rankName(v, m.rank - 1)} now.`) }));
        if (mayMove[1]) racts.append(btn('Demote', { ...wait, run: () => guildDo(g.rank(m.member, m.rank + 1), `${m.name} is ${rankName(v, m.rank + 1)} now.`) }));
        if (mayRemove) {
          const k = `remove:${m.member}`;
          racts.append(armed(k) ? btn(t('social.sure', 'Sure?'), { warn: true, ...wait, run: () => guildDo(g.remove(m.member), `${m.name} is no longer in the company.`) })
            : btn('Remove', { ...wait, run: () => arm(k) }));
        }
        if (mayHand) {
          const k = `hand:${m.member}`;
          racts.append(armed(k) ? btn(t('social.sure', 'Sure?'), { warn: true, ...wait, run: () => guildDo(g.handOver(m.member), `${m.name} leads the company now.`) })
            : btn(t('social.guild.makeCaptain', 'Make captain'), { ...wait, run: () => arm(k) }));
        }
      }
      out.push(r);
      if (mayGrant && m.rank !== GUILD_RANK_MASTER) {
        const was = m.vault?.granted ? m.vault.level : '';
        const from = `${m.rank}|${was}|${m.vault?.limit ?? 0}`;
        if (d.grants[m.member]?.from !== from) d.grants[m.member] = { level: was, limit: m.vault?.limit ?? 0, from };
        const draft = d.grants[m.member];
        const form = el('div', 'dfsocial-grant');
        const def = VAULT_RANK_DEFAULTS[m.rank] ?? VAULT_RANK_DEFAULTS[GUILD_RANK_RECRUIT];
        const same = () => (draft.level || '') === (was || '') && (draft.level !== 'withdraw' || (draft.limit ?? 0) === (m.vault?.limit ?? 0));
        const drawGrant = (focusLevel = false) => {
          liveBtns = liveBtns.filter((x) => x.grant !== m.member);
          const level = selectOf(`${m.name}'s vault access`, [['', `As ${rankName(v, m.rank)} (${vaultStandingText(def)})`], ['none', 'No access'], ['deposit', 'Puts in'], ['withdraw', 'Takes out']],
            draft.level, (x) => {
              if (x === 'withdraw' && draft.level !== 'withdraw' && m.vault?.level !== 'withdraw') draft.limit = VAULT_RANK_DEFAULTS[GUILD_RANK_OFFICER].limit;
              draft.level = x;
              drawGrant(true);
            });
          const kids = [level];
          if (draft.level === 'withdraw') {
            kids.push(selectOf(`${m.name}'s takes a day`, VAULT_LIMIT_CHOICES.map((n) => [String(n), n ? `${n} a day` : t('social.guild.anyNumber', 'Any number')]), String(draft.limit ?? 0),
              (x) => { draft.limit = Number(x) || 0; }));
          }
          kids.push(liveBtn('Set', () => ({ enabled: !g.busy && !same(), why: g.busy ? 'a moment' : 'unchanged' }), {
            run: () => guildDo(g.vaultGrant(m.member, draft.level || null, draft.level === 'withdraw' ? draft.limit ?? 0 : 0),
              `${m.name}: ${draft.level ? vaultStandingText({ level: draft.level, limit: draft.limit ?? 0 }) : `as their rank (${vaultStandingText(def)})`}.`,
              () => { delete d.grants[m.member]; }),
          }));
          liveBtns[liveBtns.length - 1].grant = m.member;
          form.replaceChildren(...kids);
          if (focusLevel) level.focus?.();
        };
        drawGrant();
        out.push(form);
      }
    }
    const ranks = /** @type {any} */ (el('details', 'dfsocial-ranks'));
    ranks.open = guildUi.ranksOpen === true;
    ranks.addEventListener?.('toggle', () => { guildUi.ranksOpen = !!ranks.open; });
    ranks.append(el('summary', null, t('social.guild.whatEachRank', 'What each rank may do')));
    for (const line of guildRankLines(Array.isArray(v.ranks) ? v.ranks : GUILD_RANK_NAMES)) {
      const p = el('p', null);
      p.append(el('b', null, `${line.name}: `), el('span', null, line.text));
      ranks.append(p);
    }
    ranks.append(el('p', null, GUILD_RANK_ACTS_NOTE));
    out.push(ranks);
    if (guildMay(me, 'invite')) {
      out.push(el('div', 'dfsocial-sec', t('social.sec.invite', 'Invite')));
      const form = el('div', 'dfsocial-form');
      guildField(form, 'Username', d.handle, HANDLE_MAX_LEN, (x) => { d.handle = x; });
      out.push(form);
      const acts = el('div', 'dfsocial-acts');
      acts.append(liveBtn('Invite', () => ({ enabled: !g.busy && handleShapeOk(d.handle.trim()), why: g.busy ? 'a moment' : 'a username' }),
        { run: () => { const h = d.handle.trim(); guildDo(g.invite(h), `${h} is invited.`, () => { d.handle = ''; }); } }));
      out.push(acts);
      for (const inv of v.invites ?? []) out.push(personRow({ name: inv.name, sub: `invited by ${inv.by}` }));
    }
    return out;
  };

  const guildTreasuryNodes = (g, v, me) => {
    const out = [];
    const d = guildUi.draft;
    out.push(el('div', 'dfsocial-sec', t('social.sec.treasury', 'Treasury')));
    const realm = guildRealmGoldText(v.hallGold, v.treasury, !!v.hall);
    if (realm) out.push(el('div', 'dfsocial-note', realm));
    const tform = el('div', 'dfsocial-form');
    guildField(tform, 'Gold', d.gold, 7, (x) => { d.gold = x; });
    out.push(tform);
    const goldTyped = () => (/^\d{1,7}$/.test(d.gold.trim()) ? Number(d.gold.trim()) : 0);
    const tacts = el('div', 'dfsocial-acts');
    const overCap = () => goldTyped() > GUILD_MOVE_MAX;
    const capWhy = `at most ${GUILD_MOVE_MAX.toLocaleString('en-US')} at a time`;
    tacts.append(liveBtn('Deposit', () => ({ enabled: !g.busy && goldTyped() > 0 && !overCap(), why: g.busy ? 'a moment' : overCap() ? capWhy : 'an amount' }),
      { run: () => { const n = goldTyped(); if (n > 0) guildDo(g.deposit(n), `${n.toLocaleString('en-US')} gold put in.`, () => { d.gold = ''; }); } }));
    tacts.append(liveBtn('Withdraw', () => ({ enabled: !g.busy && goldTyped() > 0 && !overCap() && guildMay(me, 'withdraw'), why: guildMay(me, 'withdraw') ? (g.busy ? 'a moment' : overCap() ? capWhy : 'an amount') : 'the captain\'s alone' }),
      { run: () => { const n = goldTyped(); if (n > 0) guildDo(g.withdraw(n), `${n.toLocaleString('en-US')} gold taken out.`, () => { d.gold = ''; }); } }));
    out.push(tacts);
    for (const l of v.ledger ?? []) {
      out.push(personRow({ name: `${l.who} ${GUILD_LEDGER_WORDS[l.kind] ?? GUILD_LEDGER_WORDS.deposit} ${Number(l.amount).toLocaleString('en-US')}`, sub: `balance ${Number(l.balance).toLocaleString('en-US')}` }));
    }
    if (g.marks?.state?.open === true) {
      out.push(el('div', 'dfsocial-sec', t('social.guild.argentsTreasury', 'Argents treasury')));
      out.push(el('div', 'dfsocial-note', `The treasury holds ${marksText(Number(v.marks ?? 0))}. You hold ${marksText(Number(g.marks.state.balance ?? 0))}.`));
      if (Number.isSafeInteger(v.deeds)) out.push(el('div', 'dfsocial-note', guildDeedsText(v.deeds)));
      const mform = el('div', 'dfsocial-form');
      guildField(mform, 'Argents', d.marks ?? '', 7, (x) => { d.marks = x; });
      out.push(mform);
      const marksTyped = () => (/^\d{1,7}$/.test(String(d.marks ?? '').trim()) ? Number(String(d.marks).trim()) : 0);
      const macts = el('div', 'dfsocial-acts');
      macts.append(liveBtn('Put in', () => ({ enabled: !g.busy && marksTyped() > 0, why: g.busy ? 'a moment' : 'an amount' }),
        { run: () => { const n = marksTyped(); if (n > 0) guildDo(g.moveMarks(n, false), `${marksText(n)} put in.`, () => { d.marks = ''; }); } }));
      macts.append(liveBtn('Take out', () => ({ enabled: !g.busy && marksTyped() > 0 && guildMay(me, 'withdraw'), why: guildMay(me, 'withdraw') ? (g.busy ? 'a moment' : 'an amount') : 'the captain\'s alone' }),
        { run: () => { const n = marksTyped(); if (n > 0) guildDo(g.moveMarks(n, true), `${marksText(n)} taken out.`, () => { d.marks = ''; }); } }));
      out.push(macts);
      for (const l of v.marksLedger ?? []) out.push(personRow({ name: guildSilverLineText(l) }));
    }
    return out;
  };

  const vaultFilter = () => (guildUi.vaultFilter ??= { cat: 'all', rarity: 'all', query: '' });
  const applyVaultFilter = (shown, none = null) => {
    const f = vaultFilter();
    let seen = 0;
    for (const [r, row] of shown) { const ok = vaultRowAccepts(row, f); r.style.display = ok ? '' : 'none'; if (ok) seen++; }
    if (none) none.style.display = shown.length && !seen ? '' : 'none';
  };
  const vaultFilterBar = (items, shown, none) => {
    const f = vaultFilter();
    const recs = items.map((r) => r.rec ?? {});
    const bar = el('div', 'dfsocial-form dfsocial-filter');
    const q = doc.createElement('input');
    q.className = 'dfsocial-field'; q.type = 'search'; q.maxLength = 40; q.value = f.query;
    q.placeholder = t('social.vault.find', 'Find a piece'); q.setAttribute('aria-label', q.placeholder);
    q.setAttribute('autocomplete', 'off'); q.setAttribute('spellcheck', 'false');
    q.addEventListener('input', () => { f.query = q.value; applyVaultFilter(shown, none); });
    const menu = (label, options, key) => selectOf(label, options.map((o) => [o.id, `${o.label} (${o.count})`]), f[key], (v) => { f[key] = v; applyVaultFilter(shown, none); });
    bar.append(q, menu(t('social.vault.page', 'A page of the pack'), storeFilterOptions(recs, f.cat), 'cat'), menu(t('social.vault.rarity', 'A rarity'), storeRarityOptions(recs, f.rarity), 'rarity'));
    return bar;
  };
  let cardRow = null;
  const hideCard = () => { cardRow = null; itemCard.hide(); };
  const vaultCardOn = (r, rec) => {
    const mouse = (e) => (e?.pointerType ?? 'mouse') === 'mouse';
    r.addEventListener('pointerenter', (e) => { if (mouse(e)) { cardRow = r; itemCard.show(rec, r); } });
    r.addEventListener('pointerleave', (e) => { if (mouse(e)) hideCard(); });
    childOfClass(r, 'dfsocial-name')?.addEventListener('click', () => {
      if (cardRow === r) { hideCard(); return; }
      cardRow = r; itemCard.show(rec, r, { asked: true });
    });
  };

  const guildVaultNodes = (g, v) => {
    const out = [];
    const d = guildUi.draft;
    const whose = `${v.id}|${guildWho()}`;
    if (guildUi.vaultFor !== whose) { guildUi.vaultFor = whose; guildUi.vaultAsked = false; guildUi.vaultFilter = null; }
    if (!guildUi.vaultAsked && g.readVault) {
      guildUi.vaultAsked = true;
      Promise.resolve(g.readVault()).then(() => { ui++; }, () => { ui++; });
    }
    const vv = g.vaultNow ? g.vaultNow() : g.vaultView;
    const st = vv?.me ?? v.vault?.me ?? null;
    out.push(el('div', 'dfsocial-sec', `Vault (${vv?.items?.length ?? v.vault?.used ?? 0}/${vv?.max ?? v.vault?.max ?? GUILD_VAULT_SLOTS})`));
    out.push(el('div', 'dfsocial-note', `Your standing: ${vaultStandingText(st)}${st?.level === 'withdraw' && st.limit ? ` · ${Number(st.taken ?? 0)} of ${st.limit} taken today` : ''}.`));
    const reachNow = () => g.pack?.reach?.() !== false;
    const reach = reachNow();
    if (!reach) out.push(el('div', 'dfsocial-empty', GUILD_VAULT_REACH_TEXT));
    if (!vv) {
      out.push(el('div', 'dfsocial-note', g.vaultError ? `The vault cannot be read now: ${guildWordText(g.vaultError)}` : 'Reading the vault...'));
      if (g.vaultError) {
        const again = el('div', 'dfsocial-acts');
        again.append(btn('Try again', { enabled: !g.busy, why: 'a moment', run: () => { guildUi.vaultAsked = false; ui++; if (open) repaint(); } }));
        out.push(again);
      }
      return out;
    }
    const mayTake = vaultMayTake(st, st?.taken ?? 0);
    const takeOf = () => { const why = !reachNow() ? 'in a town' : g.busy ? 'a moment' : ''; return { enabled: !why, why }; };
    const takeRun = (run) => () => { if (reachNow()) run(); };
    if (!vv.items.length) out.push(el('div', 'dfsocial-empty', GUILD_VAULT_EMPTY_TEXT));
    const shown = [];
    const none = el('div', 'dfsocial-empty', t('social.vault.noMatch', 'No piece in the vault matches.'));
    if (vv.items.length) out.push(vaultFilterBar(vv.items, shown, none));
    for (const row of vv.items) {
      const it = { ...row, name: vaultRowName(row) };
      const r = personRow({ name: it.count > 1 ? `${it.name} x${it.count}` : it.name, sub: `put in by ${it.by}` });
      if (row.rec) vaultCardOn(r, row.rec);
      shown.push([r, row]);
      if (mayTake) {
        const acts = rowActs(r);
        acts.append(liveBtn('Take', takeOf, { run: takeRun(() => guildDo(g.vaultTake(it.slot), `${it.name} taken into your pack.`)) }));
        if (it.count > 1) acts.append(liveBtn(t('social.guild.takeOne', 'Take one'), takeOf, { run: takeRun(() => guildDo(g.vaultTake(it.slot, 1), `One ${it.name} taken into your pack.`)) }));
      }
      out.push(r);
    }
    out.push(none);
    applyVaultFilter(shown, none);
    if (vaultMayPut(st) && g.pack) {
      const offers = (g.pack.items?.() ?? []).filter((it) => it && tradeRefusal(it) == null && !g.pack.refuses?.(it) && !isLocked(it));
      out.push(el('div', 'dfsocial-sec', t('social.guild.putIn', 'Put in')));
      if (d.vaultFor !== v.id) { d.vaultFor = v.id; d.vaultPick = null; d.vaultCount = ''; }
      if (!offers.length) out.push(el('div', 'dfsocial-empty', t('social.guild.nothingInYour', 'Nothing in your pack can go in the vault.')));
      else {
        if (!offers.includes(d.vaultPick)) d.vaultPick = offers[0];
        const byKey = new Map(offers.map((it, i) => [String(i), it]));
        const form = el('div', 'dfsocial-form');
        form.append(selectOf(t('social.guild.aPieceOf', 'A piece of your pack'), offers.map((it, i) => [String(i), (it.stackCount ?? 1) > 1 ? `${vaultPieceName(it)} x${it.stackCount}` : vaultPieceName(it)]), String(offers.indexOf(d.vaultPick)), (k) => { d.vaultPick = byKey.get(k) ?? null; }));
        guildField(form, t('social.guild.howManyLeave', 'How many (leave empty for all)'), d.vaultCount ?? '', 4, (x) => { d.vaultCount = x; });
        out.push(form);
        const countOf = (it) => { const t = String(d.vaultCount ?? '').trim(); if (!t) return it.stackCount ?? 1; return /^\d+$/.test(t) ? Number(t) : 0; };
        const acts = el('div', 'dfsocial-acts');
        acts.append(liveBtn(t('social.guild.putIn', 'Put in'), () => {
          const it = offers.includes(d.vaultPick) ? d.vaultPick : null;
          const n = it ? countOf(it) : 0;
          const why = !reachNow() ? 'in a town' : g.busy ? 'a moment' : !it ? 'a piece' : !(n >= 1 && n <= (it.stackCount ?? 1)) ? `1 to ${it.stackCount ?? 1}` : (vv.items.length >= vv.max ? 'the vault is full' : '');
          return { enabled: !why, why };
        }, { run: () => { const it = offers.includes(d.vaultPick) ? d.vaultPick : null; if (it && reachNow()) guildDo(g.vaultPut(it, countOf(it)), `${it.name == null ? t('social.guild.thePiece', 'The piece') : vaultPieceName(it)} put in the vault.`, () => { d.vaultCount = ''; }); } }));
        out.push(acts);
      }
    }
    if (vv.log?.length) out.push(el('div', 'dfsocial-label', t('social.guild.theLatest', 'The latest')));
    for (const l of vv.log ?? []) out.push(personRow({ name: `${l.who} ${l.kind === 'take' ? t('social.guild.tookOut', 'took out') : t('social.guild.putInLc', 'put in')} ${l.count > 1 ? `${l.count} ` : ''}${l.name}` }));
    return out;
  };

  const guildArmsNodes = (g, v, me) => {
    const out = [el('div', 'dfsocial-sec', t('social.sec.arms', 'Arms'))];
    const d = guildUi.draft;
    const may = hallMay(me, 'heraldry');
    const from = `${v.id}|${JSON.stringify(v.heraldry ?? null)}`;
    if (d.heraldryFrom !== from) { d.heraldry = null; d.heraldryFrom = from; }
    if (may && !d.heraldry) d.heraldry = { division: 'plain', field2: null, charge: null, ...(v.heraldry ?? { field: 'azure', border: 'gold', device: 'wolf' }) };
    const box = el('div', 'dfsocial-arms');
    /** @type {Map<string, any>} */
    const focus = new Map();
    const draw = (keep = null) => {
      focus.clear();
      liveBtns = liveBtns.filter((x) => !x.arms);
      box.replaceChildren(...armsInner(g, v, may, focus, draw));
      if (keep) focus.get(keep)?.focus?.();
    };
    draw();
    out.push(box);
    return out;
  };
  const armsInner = (g, v, may, focus, draw) => {
    const d = guildUi.draft;
    const h = may ? d.heraldry : null;
    const shown = (may ? heraldryOf(h) : null) ?? v.heraldry;
    const out = [];
    const pics = el('div', 'dfsocial-armspics');
    pics.append(svgPicture(bannerSvg(shown, { width: 44 }), 44, 132, shown ? heraldryText(shown) : t('social.guild.anUndrawnBanner', 'An undrawn banner')));
    if (shown) pics.append(svgPicture(shieldSvg(shown, { size: 44 }), 44, 46, heraldryText(shown)));
    const tagChip = el('span', 'dfsocial-tagchip', `<${v.tag}>`);
    const fc = heraldryColourOf(shown?.field ?? 'argent'), bc = heraldryColourOf(shown?.border ?? 'ash');
    tagChip.style.background = fc?.hex ?? '#e6e6e6';
    tagChip.style.borderColor = bc?.hex ?? '#8a8a8a';
    tagChip.style.color = heraldryColourOf(heraldryInk(shown) ?? 'sable')?.hex ?? '#1d1d1d';
    pics.append(tagChip);
    out.push(pics, el('div', 'dfsocial-note', shown ? heraldryText(shown) : GUILD_HERALDRY_NONE_TEXT));
    if (!may || !h) return out;
    const pick = (key, apply) => () => { apply(); draw(key); paintLiveBtns(); };
    const swatches = (label, key, value, set) => {
      out.push(el('div', 'dfsocial-label', label));
      const row = el('div', 'dfsocial-swatches');
      const refusal = (k) => { if (k === value) return ''; const t = { ...h }; set(k, t); return heraldryOf(t) ? '' : armsWhy(t); };
      /** @type {Map<string, number>} */
      const shut = new Map();
      for (const c of HERALDRY_COLOURS) {
        const b = el('button', `dfsocial-swatch${c.key === value ? ' on' : ''}`);
        b.type = 'button';
        b.style.background = c.hex;
        const why = refusal(c.key);
        if (why) shut.set(why, (shut.get(why) ?? 0) + 1);
        const said = why ? `${c.name} (unavailable: the arms need ${why})` : c.name;
        b.setAttribute('title', said); b.setAttribute('aria-label', `${label}: ${said}`); b.setAttribute('aria-pressed', c.key === value ? 'true' : 'false');
        if (why) b.disabled = true;
        b.addEventListener('click', () => { if (!b.disabled) pick(`${key}:${c.key}`, () => set(c.key, h))(); });
        focus.set(`${key}:${c.key}`, b);
        row.append(b);
      }
      out.push(row);
      if (shut.size) out.push(el('div', 'dfsocial-why', `Unavailable: the arms need ${[...shut.keys()].join(', and ')}.`));
    };
    const tiles = (label, key, values, value, svgOf, nameOf, set) => {
      out.push(el('div', 'dfsocial-label', label));
      const row = el('div', 'dfsocial-tiles');
      for (const x of values) {
        const b = el('button', `dfsocial-tile${x === value ? ' on' : ''}`);
        b.type = 'button';
        b.setAttribute('title', nameOf(x)); b.setAttribute('aria-label', `${label}: ${nameOf(x)}`); b.setAttribute('aria-pressed', x === value ? 'true' : 'false');
        const svg = svgOf(x);
        if (svg) b.append(svgPicture(svg, 28, 29, nameOf(x)));
        b.addEventListener('click', () => pick(`${key}:${x}`, () => set(x))());
        focus.set(`${key}:${x}`, b);
        row.append(b);
      }
      out.push(row);
    };
    const ink = (t = h) => t.charge ?? t.border;
    const freeColour = (not) => HERALDRY_COLOURS.find((c) => c.key !== HERALDRY_UNHELD && !not.includes(c.key))?.key ?? 'argent';
    const asDrawn = (over) => heraldryOf({ ...h, ...over }) ?? heraldryOf({ field: h.field, border: h.border, device: h.device });
    tiles('Field', 'division', HERALDRY_DIVISIONS, h.division ?? 'plain',
      (x) => shieldSvg(asDrawn(x === 'plain' ? { division: 'plain', field2: null } : { division: x, field2: h.field2 ?? freeColour([h.field, ink(), h.border]) }), { size: 28 }),
      (x) => HERALDRY_DIVISION_NAMES[x], (x) => { h.division = x; h.field2 = x === 'plain' ? null : h.field2 ?? freeColour([h.field, ink(), h.border]); });
    swatches(t('social.guild.fieldColor', 'Field color'), 'field', h.field, (k, t) => { t.field = k; if (t.field2 === k) t.field2 = freeColour([k, ink(t), t.border]); });
    if ((h.division ?? 'plain') !== 'plain') swatches(t('social.guild.secondColor', 'Second color'), 'field2', h.field2, (k, t) => { t.field2 = k; });
    swatches('Border', 'border', h.border, (k, t) => { t.border = k; });
    tiles('Device', 'device', HERALDRY_DEVICES, h.device, (x) => shieldSvg(asDrawn({ device: x }), { size: 28 }), heraldryDeviceName, (x) => { h.device = x; });
    swatches(t('social.guild.deviceColorMatches', 'Device color (matches the border unless chosen)'), 'charge', ink(), (k, t) => { t.charge = k === t.border ? null : k; });
    out.push(el('div', 'dfsocial-empty', v.heraldry ? `A change costs ${marksText(HERALDRY_CHANGE_DRAKES)} from the Imperial Argents treasury.` : t('social.guild.theFirstChoice', 'The first choice is free.')));
    const acts = el('div', 'dfsocial-acts');
    const raise = liveBtn(v.heraldry ? t('social.guild.changeIt', 'Change it') : t('social.guild.raiseIt', 'Raise it'), () => {
      const nh = heraldryOf(d.heraldry);
      const why = g.busy ? 'a moment' : !nh ? armsWhy(d.heraldry)
        : heraldrySame(nh, v.heraldry) ? t('social.guild.alreadyYourHeraldry', 'already your heraldry')
          : v.heraldry && !('marks' in v) ? accountRefusalText('marks-closed')
            : v.heraldry && Number(v.marks ?? 0) < HERALDRY_CHANGE_DRAKES ? `${marksText(HERALDRY_CHANGE_DRAKES)} in the Imperial Argents treasury` : '';
      return { enabled: !why, why };
    }, { run: () => guildDo(g.setHeraldry(d.heraldry), t('social.guild.theCompanyS', 'The company\'s banner is raised.'), () => { d.heraldry = null; }) });
    liveBtns[liveBtns.length - 1].arms = true;
    acts.append(raise);
    out.push(acts);
    return out;
  };

  const guildSettingsNodes = (g, v, me) => {
    const out = [];
    const d = guildUi.draft;
    const busy = g.busy;
    if (guildMay(me, 'rename')) {
      out.push(el('div', 'dfsocial-sec', t('social.guild.aNewName', 'A new name')));
      if (d.renameFrom !== `${v.id}|${v.name}|${v.tag}`) { d.renameFrom = `${v.id}|${v.name}|${v.tag}`; d.newName = v.name; d.newTag = v.tag; }
      const form = el('div', 'dfsocial-form');
      guildField(form, t('social.guild.companyName', 'Company name'), d.newName ?? '', GUILD_NAME_MAX, (x) => { d.newName = x; });
      if (v.calling) {
        d.newTag = v.tag;
        form.append(el('div', 'dfsocial-note', t('social.guild.calling.tagKept', 'The tag [{tag}] stays: your calling is bound to it.', { tag: v.tag })));
      } else guildField(form, 'Tag', d.newTag ?? '', 4, (x) => { d.newTag = x; });
      form.append(el('div', 'dfsocial-empty', GUILD_RENAME_COST_TEXT));
      const nowS = Math.floor(social.now() / 1000);
      if (Number.isSafeInteger(v.renameAt) && v.renameAt > nowS) form.append(el('div', 'dfsocial-note', guildRenameSoonText(v.renameAt, nowS)));
      out.push(form);
      const typed = () => ({ name: guildNameOf(d.newName ?? ''), tag: guildTagOf(d.newTag ?? '') });
      const of = () => {
        const t = typed();
        const why = busy ? 'a moment' : !t.name || !t.tag ? 'a name of 3 to 32 characters and a tag of 2 to 4 letters or digits'
          : t.name === v.name && t.tag === v.tag ? 'already the company\'s'
            : Number.isSafeInteger(v.renameAt) && v.renameAt > Math.floor(social.now() / 1000) ? 'not yet'
              : Number(v.hallGold ?? 0) < renameCost() ? `${renameCost().toLocaleString('en-US')} of the realm's gold in the treasury` : '';
        return { enabled: !why, why };
      };
      const acts = el('div', 'dfsocial-acts');
      acts.append(armed('rename')
        ? liveBtn(`Sure? ${renameCost().toLocaleString('en-US')} gold`, of, { warn: true, run: () => { const t = typed(); guildDo(g.rename(t.name, t.tag), `The company is ${t.name} [${t.tag}] now.`); } })
        : liveBtn('Rename', of, { run: () => arm('rename') }));
      out.push(acts);
    }
    if (guildMay(me, 'renameRanks')) {
      out.push(el('div', 'dfsocial-sec', t('social.guild.rankNames', 'Rank names')));
      if (!Array.isArray(d.ranks)) d.ranks = [...(v.ranks ?? GUILD_RANK_NAMES)];
      const rform = el('div', 'dfsocial-form');
      d.ranks.forEach((name, i) => guildField(rform, `Rank ${i + 1}`, name, GUILD_RANK_NAME_MAX, (x) => { d.ranks[i] = x; }));
      out.push(rform);
      const racts = el('div', 'dfsocial-acts');
      racts.append(liveBtn('Rename ranks', () => ({ enabled: !g.busy && !!guildRankNamesOf(d.ranks), why: g.busy ? 'a moment' : 'four different names' }),
        { run: () => guildDo(g.renameRanks(d.ranks), t('social.guild.theRanksAre', 'The ranks are renamed.'), () => { d.ranks = null; }) }));
      out.push(racts);
    }
    out.push(el('div', 'dfsocial-sec', t('social.sec.leaving', 'Leaving')));
    if (guildUi.keepsFor !== v.id) { guildUi.keepsFor = v.id; guildUi.keeps = null; }
    const holding = guildMay(me, 'disband') ? guildKeepsOf(v, guildUi.keeps) : [];
    const seen = guildMay(me, 'disband') ? guildKeepsOf(v, null) : [];
    if (holding.length) {
      out.push(el('div', 'dfsocial-empty', `${GUILD_KEEPS_HEAD}:`));
      const list = el('ul', 'dfsocial-keeps');
      for (const k of holding) list.append(el('li', null, GUILD_KEEPS_WORDS[k] ?? accountRefusalText(k)));
      out.push(list);
    }
    const keptBy = (promise) => Promise.resolve(promise).then((r) => { guildUi.keeps = r?.ok ? null : (Array.isArray(r?.keeps) ? r.keeps : null); return r; });
    const acts = el('div', 'dfsocial-acts');
    const alone = v.members.length === 1;
    const master = guildMay(me, 'disband');
    const keeps = (v.vault?.used ?? 0) > 0;
    const listed = seen.length > 0;
    const leaveWhy = master && !alone ? 'hand the company on first' : master && v.treasury > 0 ? 'take the gold out first' : master && v.hall ? 'sell the hall first' : master && keeps ? 'empty the vault first' : master && listed ? 'clear the list above first' : 'a moment';
    const canLeave = !busy && (!master || (alone && !listed));
    if (master && (v.marks ?? 0) > 0) out.push(el('div', 'dfsocial-note', `If the company is disbanded, its ${marksText(Number(v.marks))} goes to you.`));
    acts.append(armed('leave') ? btn(t('social.sure', 'Sure?'), { warn: true, enabled: canLeave, why: leaveWhy, run: () => guildDo(keptBy(g.leave()), t('social.guild.youLeftThe', 'You left the company.')) })
      : btn('Leave', { enabled: canLeave, why: leaveWhy, run: () => arm('leave') }));
    if (master) {
      const why = v.treasury > 0 ? 'take the gold out first' : v.hall ? 'sell the hall first' : keeps ? 'empty the vault first' : listed ? 'clear the list above first' : 'a moment';
      const can = !busy && !listed;
      acts.append(armed('disband') ? btn(t('social.sure', 'Sure?'), { warn: true, enabled: can, why, run: () => guildDo(keptBy(g.disband()), t('social.guild.theCompanyIs', 'The company is disbanded.')) })
        : btn('Disband', { warn: true, enabled: can, why, run: () => arm('disband') }));
    }
    out.push(acts);
    return out;
  };

  const guildCards = (nodes) => {
    const out = [];
    let card = null;
    for (const n of nodes) {
      if (!card || String(n?.className ?? '').split(/\s+/).includes('dfsocial-sec')) { card = el('div', 'dfguild-card'); out.push(card); }
      card.append(n);
    }
    return out;
  };

  const guildMemberBody = (g, v) => {
    const me = v.rank;
    const pages = guildPagesOf(g).map(([id]) => id);
    const page = pages.includes(guildUi.page) ? guildUi.page : 'overview';
    const out = [];
    if (page === 'members') out.push(...guildMembersNodes(g, v, me));
    else if (page === 'treasury') out.push(...guildTreasuryNodes(g, v, me));
    else if (page === 'vault') out.push(...guildVaultNodes(g, v, me));
    else if (page === 'stores') out.push(...guildStoresNodes(g, g.profStores, me));
    else if (page === 'garrison') out.push(...guildGarrisonNodes(g, v, me));
    else if (page === 'farms') out.push(...guildFarmsNodes(g, v, me));
    else if (page === 'arms') out.push(...guildArmsNodes(g, v, me));
    else if (page === 'settings') out.push(...guildSettingsNodes(g, v, me));
    else out.push(...guildOverviewNodes(g, v, me));
    const main = el('div', 'dfguild-main');
    main.dataset.page = page;
    main.setAttribute('role', 'tabpanel');
    main.setAttribute('aria-label', guildPageNames()[page] ?? page);
    main.append(...guildCards(out));
    const layout = el('div', 'dfguild-layout');
    layout.append(guildStrip(g, page, v), main);
    return [guildHead(g, v, me), layout];
  };
  const guildWindowBody = (nodes) => {
    const isSaid = (n) => String(n?.className ?? '').split(/\s+/).includes('dfguild-said');
    const rest = nodes.filter((n) => !isSaid(n));
    const foot = el('div', 'dfguild-foot');
    foot.setAttribute('role', 'status');
    foot.append(...nodes.filter(isSaid));
    if (rest.some((n) => String(n?.className ?? '').split(/\s+/).includes('dfguild-layout'))) return [...rest, foot];
    const main = el('div', 'dfguild-main dfguild-alone');
    main.dataset.page = '';
    main.append(...guildCards(rest));
    return [main, foot];
  };

  const guildBody = () => {
    const g = guild;
    if (g.state === 'signed-out') return [el('div', 'dfsocial-empty', GUILD_SIGNED_OUT_TEXT)];
    if (g.state === 'guest') return [el('div', 'dfsocial-empty', accountRefusalText('guilds-need-account'))];
    if (g.state === 'unknown') return [el('div', 'dfsocial-empty', GUILD_LOOKING_TEXT)];
    const out = [];
    if (guildUi.word) out.push(el('div', `${guildUi.bad ? 'dfsocial-err' : 'dfsocial-empty'} dfguild-said`, guildUi.word));
    if (g.state === 'error') {
      out.push(el('div', 'dfsocial-err', guildWordText(g.error)));
      const acts = el('div', 'dfsocial-acts');
      acts.append(btn(t('social.guild.tryAgain', 'Try again'), { run: () => { g.refresh(); } }));
      out.push(acts);
      return out;
    }
    return [...out, ...(g.guild ? guildMemberBody(g, g.guild) : guildJoinBody(g))];
  };

  const badgeText = (id) => {
    const n = id === 'friends' ? (social.in?.length ?? 0) + (guild && !guild.guild ? (guild.invites?.length ?? 0) : 0) : id === 'letters' ? (mail?.unread ?? 0)
      : id === 'guild' ? (guild && !guild.guild ? (guild.invites?.length ?? 0) : 0) : social.liveInvites().length;
    return n > 0 ? String(n) : '';
  };

  const backBadgeText = () => {
    let n = 0;
    for (const id of tabBtns.keys()) if (id !== 'guild') n += Number(badgeText(id)) || 0;
    return n > 0 ? String(n) : '';
  };

  const repaint = () => {
    hideCard();
    painted = social.version; paintedUi = ui; paintedMail = mail?.version ?? 0; paintedGuild = guild?.version ?? 0; paintedWho = guildWho(); paintedHere = farmsHere();
    paintedJourney = journeyKey();
    paintedLead = !!canLead();
    if (dock) prune(body); else { ticking = []; liveSubs = []; liveBtns = []; liveDots = []; }
    for (const [id, t] of tabBtns) {
      t.b.className = `dfsocial-tab${id === tab ? ' active' : ''}`;
      t.b.setAttribute('aria-selected', id === tab ? 'true' : 'false');
      t.badge.textContent = badgeText(id);
    }
    const mode = tab === 'guild' ? 'guild' : 'social';
    if (mode === 'social') socialTab = tab;
    if (root.dataset.mode !== mode) focusOwed = mode === 'guild';
    if (root.dataset.mode !== mode) {
      root.dataset.mode = mode;
      titleEl.textContent = mode === 'guild' ? t('social.guild.title', 'Company') : t('social.panel.title', 'Social');
      root.setAttribute('aria-label', mode === 'guild' ? t('social.guild.title', 'Company') : SOCIAL_LABEL);
      closeBtn.setAttribute('aria-label', mode === 'guild' ? t('social.guild.close', 'Close company') : CLOSE_SOCIAL_LABEL);
    }
    const was = childOfClass(body, 'dfguild-main');
    const kept = was ? { page: was.dataset?.page, top: Number(was.scrollTop) || 0, body: Number(body.scrollTop) || 0, nav: Number(childOfClass(body, 'dfguild-nav')?.scrollLeft) || 0 } : null;
    const focusIn = mode === 'guild' && within(doc.activeElement, body);
    stripBtns = new Map(); stripEl = null; stripPage = null;
    body.replaceChildren(...(tab === 'party' ? partyBody() : tab === 'letters' ? lettersBody() : tab === 'guild' ? guildWindowBody(guildBody()) : friendsBody()));
    const now = childOfClass(body, 'dfguild-main');
    if (now && kept) {
      const nav = childOfClass(body, 'dfguild-nav');
      if (nav && kept.nav) nav.scrollLeft = kept.nav;
      if (now.dataset?.page === kept.page) { if (kept.top) now.scrollTop = kept.top; if (kept.body) body.scrollTop = kept.body; } else body.scrollTop = 0;
    } else if (now) body.scrollTop = 0;
    if (open && (focusOwed || focusIn) && stripBtns.get(stripPage)) { stripBtns.get(stripPage).focus?.(); focusOwed = false; }
    paintLive();
  };
  backBtn?.addEventListener('click', () => {
    if (tab !== 'guild') return;
    tab = socialTab; confirm = null; ui++;
    if (tab === 'letters') lookAtLetters();
    if (open) { repaint(); tabBtns.get(tab)?.b?.focus?.(); }
  });

  const dockedTab = (() => { let last = 'friends'; return { get: () => last, set: (v) => { last = v; } }; })();
  const errD = dock ? el('div', 'dfsocial-err') : null;
  const noteD = dock ? el('div', 'dfsocial-note') : null;
  const drawerBody = dock ? el('div', 'dfsocial-docked') : null;
  const prune = (box) => {
    const out = (n) => !within(n, box);
    ticking = ticking.filter((x) => out(x.el)); liveSubs = liveSubs.filter((x) => out(x.el));
    liveBtns = liveBtns.filter((x) => out(x.b)); liveDots = liveDots.filter((x) => out(x.el));
  };
  const paintInto = (box, build) => { prune(box); box.replaceChildren(...build()); };
  let dockedDrawer = '', dockedLetters = '', dockedView = null, dockedLettersUp = false, lettersRev = 0;
  const paintDocked = () => {
    const v = dock.view();
    if (v === 'friends' || v === 'party') {
      dockedTab.set(v);
      if (v !== dockedView && v === 'friends') lookAtGuild();
      const k = `${v}|${social.version}|${ui}|${journeyKey()}|${!!canLead()}`;
      if (k !== dockedDrawer) { dockedDrawer = k; paintInto(drawerBody, v === 'party' ? partyBody : friendsBody); }
    } else dockedDrawer = '';
    dockedView = v;
    const up = !!mail && dock.lettersUp();
    if (up && !dockedLettersUp) lookAtLetters();
    dockedLettersUp = up;
    if (up) {
      const k = `${lettersRev}|${letters.mode}|${letters.id}|${letters.sending}|${letters.word}|${letters.del}|${letters.kept.size}|${letters.mode === 'write' ? '' : mail?.version ?? 0}`;
      if (k !== dockedLetters) { dockedLetters = k; paintInto(dock.letters, lettersBody); }
    } else dockedLetters = '';
    const before = ui;
    paintLive();
    if (ui !== before) dockedDrawer = '';
  };

  const paintLive = () => {
    const now = social.now();
    if (confirm && now - confirmAt > SOCIAL_CONFIRM_MS) { confirm = null; ui++; }
    if (letters.del && now - letters.delAt > SOCIAL_CONFIRM_MS) { letters.del = null; ui++; }
    if (guildUi.arm && now - guildUi.armAt > SOCIAL_CONFIRM_MS) { guildUi.arm = null; ui++; }
    if (noteMsg && now - noteAt > SOCIAL_NOTE_MS) noteMsg = '';
    const e = social.lastError ? String(social.lastError) : '';
    for (const n of [err, errD]) if (n && n.textContent !== e) n.textContent = e;
    for (const n of [note, noteD]) if (n && n.textContent !== noteMsg) n.textContent = noteMsg;
    for (const [id, t] of tabBtns) { const want = badgeText(id); if (t.badge.textContent !== want) t.badge.textContent = want; }
    if (backBadge) { const want = backBadgeText(); if (backBadge.textContent !== want) backBadge.textContent = want; }
    for (const s of liveSubs) { const t = s.of(); if (s.el.textContent !== t) s.el.textContent = t; }
    for (const d of liveDots) { const c = dotClass(d.of()); if (d.el.className !== c) d.el.className = c; }
    paintLiveBtns();
    let lapsed = false;
    for (const c of ticking) {
      const t = inviteLeftText(c.expires - now);
      if (c.el.textContent !== t) c.el.textContent = t;
      if (now >= c.expires) lapsed = true;
    }
    if (lapsed) ui++;
    if (open && journeyKey() !== paintedJourney) ui++;
    if (open && !!canLead() !== paintedLead) ui++;
  };

  const paintToast = () => {
    const now = social.now();
    if (noteMsg && now - noteAt > SOCIAL_NOTE_MS) noteMsg = '';
    if (toasted && (now >= toasted.expires || !social.invites.has(toasted.party))) toasted = null;
    const up = !!toasted;
    const wasUp = toast.dataset.up === '1';
    if (toast.dataset.up !== (up ? '1' : '0')) toast.dataset.up = up ? '1' : '0';
    if (!up) return;
    const name = `${toasted.from.name} invites you to a party`;
    if (toastName.textContent !== name) toastName.textContent = name;
    const sub = noteMsg || `${toasted.members.map((m) => m.name).join(', ')} - ${inviteLeftText(toasted.expires - now)}`;
    if (toastSub.textContent !== sub) toastSub.textContent = sub;
    if (!wasUp || name !== toastSaid[0] || sub !== toastSaid[1]) {
      toastSaid = [name, sub];
      const b = toast.getBoundingClientRect?.();
      const y = b && b.height > 0 ? Math.ceil(b.bottom) : 0;
      if (y !== toastFoot) { toastFoot = y; doc.documentElement?.style?.setProperty?.('--dfsocial-toast-b', `${y}px`); }
    }
  };
  const toastAct = (k) => { const inv = toasted; if (!inv) return; if (act({ k, party: inv.party })) toasted = null; paintToast(); };

  toastYes.addEventListener('click', () => toastAct('party.accept'));
  toastNo.addEventListener('click', () => toastAct('party.decline'));

  const priorInvite = social.onInvite;
  const mineInvite = (inv) => { toasted = inv; ui++; if (open) repaint(); paintToast(); priorInvite?.(inv); };
  social.onInvite = mineInvite;

  const openPanel = () => {
    if (!alive || open || !canOpen() || overlay()) return false;
    noteFirstUse('party');
    open = true; ui++;
    root.dataset.open = '1';
    repaint();
    onOpen?.();
    return true;
  };
  const closePanel = () => {
    if (!alive || !open) return false;
    open = false; confirm = null; ui++;
    root.dataset.open = '0';
    dock?.tuck?.(false);
    hideCard();
    onClose?.();
    return true;
  };
  closeBtn.addEventListener('click', () => closePanel());

  const onKey = (e) => {
    if (!open || e.code !== 'Escape') return;
    // A surface over this panel owns Escape, so the key is left untouched and unstopped.
    if (above()) return;
    e.preventDefault();
    // Stopping it here keeps the host's pause door and every sibling surface from seeing the press.
    e.stopImmediatePropagation();
    closePanel();
  };
  win.addEventListener('keydown', onKey, true);

  // A press inside the panel or toast is theirs; a release is never stopped, so a canvas press can still let go.
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) { root.addEventListener(t, swallow); toast.addEventListener(t, swallow); }
  // A key typed into a field stays in the field, so the world never walks, jumps, or toggles the panel mid-word.
  root.addEventListener('keydown', (e) => {
    if (!isTextEntryTarget(e.target)) return;
    swallowBrowserKey(e);
    e.stopPropagation();
  });
  const guildArrow = (e) => {
    if (root.dataset.mode !== 'guild' || isTextEntryTarget(e.target)) return;
    const step = e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.stopPropagation?.();
    if (!stripEl || !within(e.target, stripEl)) return;
    e.preventDefault?.();
    // A held arrow key turns one page, because a turn to the Vault or Settings asks the service again.
    if (e.repeat) return;
    const ids = [...stripBtns.keys()];
    stripBtns.get(ids[(ids.indexOf(stripPage) + step + ids.length) % ids.length])?.turn?.();
  };
  root.addEventListener('keydown', guildArrow);
  const openSocial = () => {
    if (tab === 'guild') { tab = socialTab; confirm = null; ui++; }
    lookAtGuild();
    return openPanel();
  };

  if (dock) {
    dock.drawer.replaceChildren(errD, noteD, drawerBody);
    for (const n of [dock.drawer, dock.letters]) n.addEventListener('keydown', (e) => { if (!isTextEntryTarget(e.target)) return; swallowBrowserKey(e); e.stopPropagation(); });
    dock.attach({ letters: !!mail, badge: badgeText, style: injectSocialStyle });
  }

  return {
    root, toast,
    open: () => (dock ? (dock.show(dockedTab.get()), true) : openSocial()), close: closePanel,
    toggle: () => (dock ? (dock.toggle(), true) : open ? closePanel() : openSocial()),
    isOpen: () => open,
    tab: () => (dock && !open ? dock.view() : tab),
    showing: (id) => (id === 'guild' ? open && tab === 'guild' : !dock ? open && tab === id : id === 'letters' ? dock.lettersUp() : dock.view() === id),
    openLetters({ to = null, draft = null } = {}) {
      if (!mail) return false;
      if (!dock) tab = 'letters';
      confirm = null;
      if (draft) { letters.draft = { to: String(draft.to ?? ''), subject: String(draft.subject ?? ''), body: String(draft.body ?? '') }; letters.word = ''; lettersTo('write'); }
      else if (to != null) writeTo(to); else { letters.mode = 'list'; letters.id = null; ui++; }
      lookAtLetters();
      if (dock) return dock.show('letters');
      if (open) { repaint(); return true; }
      return openPanel();
    },
    lettersView: () => letters.mode,
    openGuild(page = null) {
      if (!guild) return false;
      tab = 'guild'; confirm = null; ui++;
      if (typeof page === 'string') { guildUi.page = page; guildUi.arm = null; }
      lookAtGuild();
      if (open) { repaint(); return true; }
      return openPanel();
    },
    render({ covered = false } = {}) {
      if (!alive) return;
      if (covered || overlay()) {
        if (open) {
          const round = tab === 'party' ? journey?.()?.status?.()?.round : null;
          if (round && !round.set) resumeParty = true;
          closePanel();
        }
        if (root.style.display !== 'none') root.style.display = 'none';
        if (toast.style.display !== 'none') toast.style.display = 'none';
        return;
      }
      if (root.style.display !== '') root.style.display = '';
      if (toast.style.display !== '') toast.style.display = '';
      if (resumeParty) { resumeParty = false; if (social.party) { if (dock) dock.show('party'); else if (!open) { tab = 'party'; openPanel(); } } }
      if (open) {
        const moved = tab === 'guild' ? (guild?.version ?? 0) !== paintedGuild || guildWho() !== paintedWho || farmsHere() !== paintedHere
          : tab !== 'letters' ? social.version !== painted : letters.mode !== 'write' && (mail?.version ?? 0) !== paintedMail;
        if (moved || ui !== paintedUi) repaint();
        else { paintLive(); if (ui !== paintedUi) repaint(); }
      }
      if (dock) {
        const r = open && tab === 'guild' ? dock.besideRight?.() : null;
        dock.tuck?.(r != null && (Number(win.innerWidth) || 0) - 14 - (r + 12) < GUILD_BESIDE_MIN);
        paintDocked();
      }
      paintToast();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      hideCard();
      win.removeEventListener('keydown', onKey, true);
      if (social.onInvite === mineInvite) social.onInvite = priorInvite;
      root.remove?.();
      toast.remove?.();
    },
  };
}
