// @ts-check
import { t } from '../textManager.js';
import { TIER_FLOORS, REWARD_CHOICES } from '../../systems/questlines/qlRewards.js';
import { affixLine } from '../../items/lootRarity.js';
import { itemDamageLine, itemArmourLine, itemArmorTypeLine, itemHandsLine, weightString } from '../../items/itemInfo.js';
import { getItemHands, ITEM_HANDS } from '../../characters/equipTable.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { isEnhanced } from '../uiSkin.js';

/** @param {Document} doc @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (doc, tag, cls = null, text = null) => {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

function divider(doc, word) {
  const d = el(doc, 'div', 'px-divider');
  d.append(el(doc, 'span', 'px-divword', word));
  return d;
}

export function floorWords(tier) {
  const floor = TIER_FLOORS[Math.min(4, Math.max(1, tier | 0))]?.floor ?? 'magic';
  return floor === 'rare' ? t('ql.journal.floorRare', 'Rare or better') : t('ql.journal.floorMagic', 'Magic or better');
}

export function rewardWords(tier) {
  return t('ql.journal.reward', 'Finish it to choose one of {n} pieces of gear fitted to you ({floor}), beside its own reward.', { n: REWARD_CHOICES, floor: floorWords(tier) });
}

// The classic pause has no Quests tab, so its wording goes through Controls and then Escape.
export const offerWaitingWords = (offer) => (isEnhanced()
  ? t('ql.reward.waitingPause', 'A reward waits for {title}: choose it under Quests in the pause menu.', { title: offer.title })
  : t('ql.reward.waitingClassic', 'A reward waits for {title}: in the pause menu, press Controls, then Escape, and choose it under Quests.', { title: offer.title }));

const MARK = Object.freeze({ done: '◆', failed: '✕', open: '◇' });

/**
 * @param {Document} doc
 * @param {any} ql
 */
export function qlObjectivesBlock(doc, ql) {
  if (!ql || !doc) return null;
  const objectives = (ql.objectives ?? []).filter((o) => o.state !== 'hidden');
  const choices = ql.choices ?? [];
  if (!objectives.length && !choices.length && !ql.outcome) return null;
  const box = el(doc, 'div', 'px-qobj');
  if (objectives.length) {
    box.append(divider(doc, t('ql.journal.toDo', 'What to do')));
    const list = el(doc, 'ul', 'px-qobj-list');
    list.setAttribute('aria-label', t('ql.journal.toDoLabel', 'What this quest asks of you'));
    let lastAny = null;
    for (const o of objectives) {
      if (o.any && o.any === lastAny) list.append(el(doc, 'li', 'px-qobj-or', t('ql.journal.or', 'or')));
      lastAny = o.any ?? null;
      const li = el(doc, 'li', `px-qobj-row ${o.state}`);
      const mark = el(doc, 'span', 'px-qobj-mark', MARK[o.state] ?? MARK.open);
      mark.setAttribute('aria-hidden', 'true');
      const text = el(doc, 'span', 'px-qobj-text', o.text);
      li.append(mark, text);
      const state = o.state === 'done' ? t('ql.journal.done', 'done') : o.state === 'failed' ? t('ql.journal.failed', 'failed') : null;
      if (state) li.append(el(doc, 'span', 'px-qobj-state', state));
      if (o.optional) li.append(el(doc, 'span', 'px-qobj-tag', t('ql.journal.optional', 'optional')));
      list.append(li);
    }
    box.append(list);
  }
  if (choices.length) {
    box.append(divider(doc, t('ql.journal.choices', 'Your choices')));
    for (const c of choices) {
      const p = el(doc, 'p', 'px-qobj-choice');
      p.append(el(doc, 'span', 'px-qobj-q', c.text), el(doc, 'span', 'px-qobj-a', c.choice));
      box.append(p);
    }
  }
  if (ql.outcome) {
    box.append(divider(doc, t('ql.journal.ended', 'How it ended')));
    box.append(el(doc, 'p', `px-qobj-outcome${ql.outcome.failure ? ' failed' : ''}`, ql.outcome.text));
  } else if (ql.gear && ql.tier) {
    box.append(el(doc, 'p', 'px-qobj-reward', rewardWords(ql.tier)));
  }
  return box;
}

const TIER_WORD = () => ({ magic: t('ql.journal.magic', 'Magic'), rare: t('ql.journal.rare', 'Rare'), legendary: t('ql.journal.legendary', 'Legendary') });
const KIND_WORD = () => ({ weapon: t('ql.journal.weapon', 'Weapon'), armor: t('ql.journal.armour', 'Armor'), jewel: t('ql.journal.jewel', 'Jewelry') });

const handsWords = (item) => (itemHandsLine(item) == null ? null
  : getItemHands(item) === ITEM_HANDS.Both ? t('ql.journal.pieceTwoHanded', 'Two-handed') : t('ql.journal.pieceOneHanded', 'One-handed'));

const armorTypeWords = (item) => {
  const type = itemArmorTypeLine(item);
  return type === 'Leather' ? t('ql.journal.pieceLeather', 'Leather armor')
    : type === 'Chain' ? t('ql.journal.pieceChain', 'Chain armor')
    : type === 'Plate' ? t('ql.journal.piecePlate', 'Plate armor') : null;
};

/** @param {any} item */
export function pieceStatWords(item) {
  if (!item || !Number.isInteger(item.templateIndex)) return '';
  const damage = itemDamageLine(item), armour = itemArmourLine(item);
  return [
    damage != null ? t('ql.journal.pieceDamage', 'Damage {range}', { range: damage }) : null,
    armour != null ? t('ql.journal.pieceArmour', 'Armor {mod}', { mod: armour }) : null,
    armorTypeWords(item),
    handsWords(item),
    t('ql.journal.pieceWeight', '{kg} kg', { kg: weightString(item) }),
  ].filter(Boolean).join(' \u00b7 ');
}

/**
 * @param {Document} doc
 * @param {any} offer
 * @param {(index: number) => void} take
 * @param {{ armed?: number }} [opts]
 */
export function qlOfferDetail(doc, offer, take, { armed = -1 } = {}) {
  const box = el(doc, 'div', 'px-qoffer');
  box.append(el(doc, 'p', 'px-qobj-reward', t('ql.journal.offerLead', 'Choose one piece. The others are gone once you take it.')));
  const cards = el(doc, 'div', 'px-qoffer-cards');
  const tierWord = TIER_WORD(), kindWord = KIND_WORD();
  offer.pieces.forEach((p, i) => {
    const card = el(doc, 'div', 'px-qpiece');
    card.dataset.rarity = p.tier;
    card.append(el(doc, 'div', 'px-qpiece-name', p.item?.name ?? '?'));
    if (p.named) card.append(el(doc, 'div', 'px-qpiece-tier px-qpiece-named', t('ql.journal.named', 'This quest\u2019s own')));
    card.append(el(doc, 'div', 'px-qpiece-tier', `${tierWord[p.tier] ?? p.tier} · ${kindWord[p.kind] ?? p.kind}`));
    const stat = pieceStatWords(p.item);
    if (stat) card.append(el(doc, 'div', 'px-qpiece-stat', stat));
    const lines = el(doc, 'ul', 'px-qpiece-lines');
    (p.item?.affixes ?? []).forEach((_, j) => { const line = affixLine(p.item, j); if (line) lines.append(el(doc, 'li', null, line)); });
    if (lines.children.length) card.append(lines);
    const b = el(doc, 'button', 'act', i === armed ? t('ql.journal.takeArmed', 'Click again to take') : t('ql.journal.take', 'Take this'));
    // Each Take has its own focus key, so a redraw keeps focus on this piece's Take, not the next reward's.
    b.setAttribute('data-focus', `take:${offer.id}:${i}`);
    b.title = t('ql.journal.takeTitle', 'Take {name}: it is set at your feet and your pack opens over it', { name: p.item?.name ?? '' });
    b.onclick = () => take(i);
    card.append(b);
    cards.append(card);
  });
  box.append(cards);
  return box;
}

export const offerRowWords = (offer) => t('ql.journal.offerRow', 'Reward: {title}', { title: offer.title });

export const lineStateWords = (state) => ({
  running: t('ql.journal.lineRunning', 'Under way'),
  waiting: t('ql.journal.lineWaiting', 'Waiting for its next step'),
  retry: t('ql.journal.lineRetry', 'Its last step failed: it will be offered again'),
  shelved: t('ql.journal.lineShelved', 'Its step is set aside in your journal'),
  done: t('ql.journal.lineDone', 'Finished'),
  offered: t('ql.journal.lineOffered', 'On offer: nothing comes until you take it up'),
})[state] ?? state;

export const linePostWords = (post) => ({
  board: t('ql.journal.postBoard', 'You can also take it from the notice board in any town.'),
  magery: t('ql.journal.postMagery', 'A Mages Guild questor in any guild hall offers it too.'),
  temple: t('ql.journal.postTemple', 'A questor in any temple offers it too.'),
  tavern: t('ql.journal.postTavern', 'Someone with work in a tavern offers it too.'),
})[post] ?? null;

const STEP_MARK = Object.freeze({ done: '◆', current: '◈', next: '◇' });

/**
 * @param {Document} doc
 * @param {any} line
 * @param {{ titleText?: (key: string) => string }} [opts]
 */
export function qlLineDetail(doc, line, { titleText = (k) => k } = {}) {
  const box = el(doc, 'div', 'px-qline');
  box.append(el(doc, 'p', 'px-qline-what', t('ql.journal.lineWhat', 'A questline is a story told in several quests, one after another. Each step is given when the last one ends.')));
  box.append(el(doc, 'p', 'px-qline-lead', line.lead));
  const giver = el(doc, 'p', 'px-qline-giver');
  giver.append(el(doc, 'span', 'px-qobj-tag', t('ql.journal.lineGiver', 'Given by')), el(doc, 'span', 'px-qline-who', ` ${line.giver}`));
  box.append(giver);
  box.append(el(doc, 'p', `px-qline-state ${line.state}`, lineStateWords(line.state)));
  if (line.opens) box.append(el(doc, 'p', 'px-qobj-reward', line.opens));
  const posted = line.state === 'offered' ? linePostWords(line.post) : null;
  if (posted) box.append(el(doc, 'p', 'px-qobj-reward px-qline-post', posted));
  box.append(divider(doc, t('ql.journal.lineSteps', 'The steps')));
  const list = el(doc, 'ol', 'px-qobj-list px-qline-steps');
  list.setAttribute('aria-label', t('ql.journal.lineStepsLabel', 'The steps of this questline, in order'));
  for (const s of line.steps ?? []) {
    const li = el(doc, 'li', `px-qobj-row ${s.state === 'done' ? 'done' : s.state === 'current' ? 'open' : 'next'}`);
    const mark = el(doc, 'span', 'px-qobj-mark', STEP_MARK[s.state] ?? STEP_MARK.next);
    mark.setAttribute('aria-hidden', 'true');
    const words = el(doc, 'span', 'px-qobj-text', s.title);
    li.append(mark, words);
    const state = s.state === 'done' ? t('ql.journal.done', 'done') : s.state === 'current' ? t('ql.journal.stepNow', 'now') : null;
    if (state) li.append(el(doc, 'span', 'px-qobj-state', state));
    if (s.witnessed) {
      const word = s.state !== 'done' ? t('ql.journal.stepWitnessNeeded', 'needs a witness')
        : s.seen ? t('ql.journal.stepWitnessed', 'witnessed') : t('ql.journal.stepUnseen', 'not yet seen');
      li.append(el(doc, 'span', `px-qobj-tag${s.state === 'done' && !s.seen ? ' failed' : ''}`, word));
    }
    list.append(li);
    const last = s === line.steps[line.steps.length - 1];
    if (s.state === 'done' && s.outcome && !(last && line.outcome)) list.append(el(doc, 'li', 'px-qline-said', s.outcome));
    if (s.refused) list.append(el(doc, 'li', 'px-qline-said failed', accountRefusalText(s.refused)));
  }
  box.append(list);
  if ((line.steps ?? []).some((s) => s.witnessed)) box.append(el(doc, 'p', 'px-qline-what', t('ql.journal.stepWitnessedTitle', 'A witnessed step is done in a Dagon’s Breach, an Elite Breach’s Redoubts, the Abyss Dungeon’s Shattered Hour, against the Sea Serpent or at a fallen star. The account service checks it against that place’s own record before it pays.')));   // STAR8: and a fallen star
  const unseen = (line.steps ?? []).some((s) => s.unseen);
  if (unseen) box.append(el(doc, 'p', 'px-qobj-reward', t('ql.journal.stepUnseenWhy', 'Not yet seen: the account service has no record of that deed since this questline began. Do it again and it will count.')));
  if (line.outcome) {
    box.append(divider(doc, t('ql.journal.ended', 'How it ended')));
    box.append(el(doc, 'p', 'px-qobj-outcome', line.outcome));
  }
  if (line.honour) {
    const words = titleText(line.honour);
    box.append(el(doc, 'p', 'px-qobj-reward', line.state !== 'done'
      ? t('ql.journal.lineTitle', 'Finish it to earn the title {title}, held by your account.', { title: words })
      : unseen ? t('ql.journal.lineTitleWaits', 'The title {title} waits until the account service has seen every deed this questline asks.', { title: words })
        : t('ql.journal.lineTitleEarned', 'This questline earns the title {title}, held by your account.', { title: words })));
  }
  return box;
}

/**
 * @param {Document} doc
 * @param {any} ladder
 */
export function qlLadderDetail(doc, ladder) {
  const box = el(doc, 'div', 'px-qline');
  box.append(el(doc, 'p', 'px-qline-what', t('ql.journal.ladderLead', 'A guild\u2019s own quests, by the rank that opens them. Each rank is a promotion.')));
  box.append(el(doc, 'p', 'px-qline-state running', t('ql.journal.ladderRank', 'Your rank: {title}', { title: ladder.rankTitle })));
  for (const rung of ladder.rungs ?? []) {
    box.append(divider(doc, rung.reached ? rung.title : t('ql.journal.ladderAhead', '{title} (not yet)', { title: rung.title })));
    const list = el(doc, 'ul', 'px-qobj-list');
    for (const q of rung.quests) {
      const li = el(doc, 'li', `px-qobj-row ${q.done ? 'done' : rung.reached ? 'open' : 'next'}`);
      const mark = el(doc, 'span', 'px-qobj-mark', q.done ? MARK.done : MARK.open);
      mark.setAttribute('aria-hidden', 'true');
      li.append(mark, el(doc, 'span', 'px-qobj-text', q.title ?? q.name));
      if (q.done) li.append(el(doc, 'span', 'px-qobj-state', t('ql.journal.done', 'done')));
      if (q.flagship) li.append(el(doc, 'span', 'px-qobj-tag', t('ql.journal.ladderChoice', 'a choice')));
      list.append(li);
    }
    box.append(list);
  }
  if ((ladder.rungs ?? []).some((r) => (r.quests ?? []).some((q) => q.flagship))) {
    box.append(el(doc, 'p', 'px-qline-what', t('ql.journal.ladderChoiceWhy', 'A quest marked \u201c{tag}\u201d asks you to choose, and ends differently for each choice.', { tag: t('ql.journal.ladderChoice', 'a choice') })));
  }
  return box;
}
