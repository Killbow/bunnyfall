// @ts-check
// The chat's Combat tab: your blows and spells, enemy defense changes, party blows, and the damage you take.
import { t } from './textManager.js';
import { WARD_TITLES, elementWord } from './hudFoeTarget.js';
import { ATTUNE_MOST } from '../combat/balance/spellArmor.js';
import { registerCombatNotes, spellSource } from '../combat/core/combatNotes.js';
import { playerDamageKind } from '../combat/core/playerDoor.js';
import { registerPlayerHurtListener, registerPlayerDoorOpen } from '../characters/playerEntity.js';
import { pendingPlayerBlow } from '../items/sigilSetPowers.js';
import { enemyDisplayName } from '../characters/enemyBasics.js';
import { foeTitle } from '../characters/foeTitle.js';

export const COMBAT_TAB = 'combat';
export const COMBAT_TAB_ROW = Object.freeze({ id: COMBAT_TAB, get label() { return t('chat.tab.combat', 'Combat'); }, room: null, link: false, readOnly: true,
  get hint() { return t('chat.combat.hint', 'Shows your fights: hits, spells, wards, and damage taken. Only you can see this tab.'); } });

const enemyName = (/** @type {any} */ note) => note?.name || enemyDisplayName(note?.foe?.mobileType) || t('chat.combat.enemy', 'the enemy');
// The striker's title as the target frame shows it (Elite, a champion's word, a band), so a death names what hit.
const bodyName = (/** @type {any} */ e) => foeTitle(e, e?.name || e?.career?.name || enemyDisplayName(e?.mobileType)) || t('chat.combat.something', 'Something');
const wardTitle = (/** @type {string} */ k) => (Object.hasOwn(WARD_TITLES, k) ? WARD_TITLES[/** @type {keyof typeof WARD_TITLES} */ (k)]() : t('spellDefense.ward.trait', 'Ward'));
const amountOf = (/** @type {number} */ n, /** @type {number|null} */ el) => (Number.isInteger(el)
  ? t('chat.combat.amountElement', '{n} {element}', { n: Math.round(n), element: elementWord(el) })
  : String(Math.round(n)));

/** What made the player's own blow bigger, as words for the hit line ('sneak attack, critical'), or ''. @param {any} o */
export function openingWords(o) {
  if (!o) return '';
  const words = [];
  if (o.sneak) words.push(t('chat.combat.tagSneak', 'sneak attack'));
  if (o.backstab) words.push(t('chat.combat.tagBackstab', 'backstab'));
  if (o.critical) words.push(t('chat.combat.tagCritical', 'critical'));
  return words.join(t('chat.combat.tagJoin', ', '));
}
/** "You hit" with the blow's tags and the share resisted, when there are any. @param {string} enemy @param {string} amount @param {string} tags @param {number} pct */
function youHit(enemy, amount, tags, pct) {
  if (tags && pct) return t('chat.combat.youHitTaggedResisted', 'You hit {enemy} for {amount} ({tags}, {pct}% resisted).', { enemy, amount, tags, pct });
  if (tags) return t('chat.combat.youHitTagged', 'You hit {enemy} for {amount} ({tags}).', { enemy, amount, tags });
  if (pct) return t('chat.combat.youHitResisted', 'You hit {enemy} for {amount} ({pct}% resisted).', { enemy, amount, pct });
  return t('chat.combat.youHit', 'You hit {enemy} for {amount}.', { enemy, amount });
}

/** The lines one combat note writes. @param {any} note @param {(id: string) => string|null} [peerName] */
export function combatLines(note, peerName = () => null) {
  const enemy = enemyName(note);
  if (note?.type === 'immune') return [t('chat.combat.immune', '{enemy} is immune to {element}.', { enemy, element: elementWord(note.element) })];
  if (note?.type === 'sent') {
    if (note.spell) return [note.ally ? t('chat.combat.allyCastAt', 'Your ally casts at {enemy}.', { enemy }) : t('chat.combat.castAt', 'You cast at {enemy}.', { enemy })];
    // A blow the enemy's owner answers is written when the answer arrives, with what it landed.
    if (!(note.dealt > 0) || note.answer) return [];
    const amount = amountOf(note.dealt, note.kind === 'spell' ? note.element : null);
    if (note.round) return [t('chat.combat.overTime', '{enemy} takes {amount} over time.', { enemy, amount })];
    return [note.ally ? t('chat.combat.otherHit', '{who} hits {enemy} for {amount}.', { who: t('chat.combat.yourAlly', 'Your ally'), enemy, amount })
      : youHit(enemy, amount, openingWords(note.opening), 0)];
  }
  if (note?.type !== 'hit') return [];
  const out = [];
  const amount = amountOf(note.dealt, note.kind === 'spell' ? note.element : null);
  const pct = note.kind === 'spell' && note.resisted >= 0.005 ? Math.round(note.resisted * 100) : 0;
  const who = note.ally ? t('chat.combat.yourAlly', 'Your ally') : note.peer ? (peerName(String(note.by)) ?? t('chat.combat.partyMember', 'A party member')) : null;
  // An ally's or party member's blow is written only when it mattered.
  // A blow a Ward took whole is told by the Ward's own line.
  const landed = note.dealt > 0;
  const wardTookAll = note.ward?.ward > 0 && !landed;
  const allyQuiet = (!!note.ally || !!note.peer) && !landed;
  const hitLine = !allyQuiet && (!!who || !wardTookAll);
  if (hitLine && note.round) out.push(t('chat.combat.overTime', '{enemy} takes {amount} over time.', { enemy, amount }));
  else if (hitLine && who) out.push(pct ? t('chat.combat.otherHitResisted', '{who} hits {enemy} for {amount} ({pct}% resisted).', { who, enemy, amount, pct })
    : t('chat.combat.otherHit', '{who} hits {enemy} for {amount}.', { who, enemy, amount }));
  else if (hitLine) out.push(youHit(enemy, amount, openingWords(note.opening), pct));
  if (note.ward?.ward > 0 && (!allyQuiet || note.ward.broke)) {
    const ward = wardTitle(note.ward.wardKind);
    if (!allyQuiet) out.push(note.ward.wardX >= 2 ? t('chat.combat.wardShatter', 'The {ward} on {enemy} takes {n} (wears twice as fast).', { ward, enemy, n: note.ward.ward })
      : t('chat.combat.wardTakes', 'The {ward} on {enemy} takes {n}.', { ward, enemy, n: note.ward.ward }));
    if (note.ward.broke) out.push(t('chat.combat.wardBreaks', 'The {ward} on {enemy} breaks.', { ward, enemy }));
  }
  const a = note.attune;
  if (a?.change === 'add' || a?.change === 'switch') out.push(t('chat.combat.attuneAdd', '{enemy} resists {element} more ({n}/{most}).', { enemy, element: elementWord(a.el), n: a.n, most: ATTUNE_MOST }));
  else if (a?.change === 'shed') out.push(a.n > 0 ? t('chat.combat.attuneShed', 'Weapon strikes wear down {enemy}\'s resistance to {element} ({n}/{most}).', { enemy, element: elementWord(a.el), n: a.n, most: ATTUNE_MOST })
    : t('chat.combat.attuneGone', '{enemy}\'s extra resistance to {element} wears off.', { enemy, element: elementWord(a.el) }));
  return out;
}

/** The line for damage the player took.
 * @param {number} n @param {string|null} kind @param {any} attacker @param {{ name: string|null, element: number|null }|null} spell */
export function takenLine(n, kind, attacker, spell) {
  if (kind === 'spell' && spell) {
    const amount = amountOf(n, spell.element);
    return spell.name ? t('chat.combat.spellHitsYou', '{name}\'s spell hits you for {amount}.', { name: spell.name, amount }) : t('chat.combat.aSpellHitsYou', 'A spell hits you for {amount}.', { amount });
  }
  if (kind !== 'env' && attacker) return t('chat.combat.hitsYou', '{name} hits you for {n}.', { name: bodyName(attacker), n: Math.round(n) });
  return t('chat.combat.youTake', 'You take {n} damage.', { n: Math.round(n) });
}

/** @param {{ addTab?: (row: object) => unknown, push: (tab: string, line: object, o?: object) => unknown }} log @param {{ peerName?: (id: string) => string|null }} [o] */
export function createCombatLog(log, { peerName = () => null } = {}) {
  log.addTab?.(COMBAT_TAB_ROW);
  const write = (/** @type {string} */ text) => log.push(COMBAT_TAB, { text, system: true }, { quiet: true });
  registerCombatNotes('combatLog', (note) => { for (const l of combatLines(note, peerName)) write(l); });
  let attacker = null;
  registerPlayerDoorOpen('combatLog', (entity) => { if (entity?.isPlayer && !entity.peer) attacker = pendingPlayerBlow()?.attacker ?? null; });
  registerPlayerHurtListener('combatLog', (entity, hurt) => {
    if (!entity?.isPlayer || entity.peer || !(hurt?.dmg > 0)) return;
    write(takenLine(hurt.dmg, playerDamageKind(), attacker, spellSource()));
    attacker = null;
  });
  return () => { registerCombatNotes('combatLog', null); registerPlayerDoorOpen('combatLog', null); registerPlayerHurtListener('combatLog', null); };
}
