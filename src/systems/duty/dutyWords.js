// @ts-check
// BUNNYFALL: what the Duty Finder says (net/duty/dutyLaw.js). Every line through t(), so the catalog holds it.
import { t } from '../../ui/textManager.js';

/** A duty's name and its line on the board, by key. @param {string} key */
export const dutyName = (key) => ({
  barrow: t('duty.name.barrow', 'The Sunken Barrow'),
  orcstone: t('duty.name.orcstone', 'Orcstone Hold'),
  ember: t('duty.name.ember', 'The Ember Vault'),
})[key] ?? key;
export const dutyBlurb = (/** @type {string} */ key) => ({
  barrow: t('duty.blurb.barrow', 'An old crypt the river took. Its warden still keeps the doors, and something older waits at the bottom.'),
  orcstone: t('duty.blurb.orcstone', 'An orc clan dug into the hills and stopped paying anyone. The Lodge wants the warlord and his captains gone.'),
  ember: t('duty.blurb.ember', 'A cult let Daedra into this temple. The fires below never went out, and their lord still sits on the altar.'),
})[key] ?? '';

export const DUTY_TEXT = Object.freeze({
  title: () => t('duty.title', 'Duty Finder'),
  sub: () => t('duty.sub', "The Hunters' Lodge sends parties of up to four into the worst places in the Bay."),
  runsLeft: (/** @type {number} */ left, /** @type {number} */ max) => t('duty.runsLeft', 'Runs left today: {left} of {max}. Every run pays its drops.', { left, max }),
  spent: () => t('duty.spent', 'You have used all your runs for today. They come back when the day turns over (midnight UTC).'),
  level: (/** @type {number} */ n) => t('duty.level', 'Level {n} and up', { n }),
  bosses: (/** @type {number} */ n) => t('duty.bosses', '{n} bosses', { n }),
  waiting: (/** @type {number} */ n) => t('duty.waiting', '{n} waiting', { n }),
  queue: () => t('duty.queue', 'Queue'),
  queueHint: () => t('duty.queue.hint', 'Wait until four players are ready.'),
  goAsWeAre: () => t('duty.goAsWeAre', 'Go now'),
  goAsWeAreHint: () => t('duty.goAsWeAre.hint', 'Go with the party you have, without waiting for others.'),
  queued: (/** @type {string} */ name, /** @type {number} */ n) => t('duty.queued', 'Queued for {name} with {n} in your party.', { name, n }),
  queuedFill: () => t('duty.queuedFill', 'Waiting for others to make four. Press Go now to start with who you have.'),
  leaveQueue: () => t('duty.leaveQueue', 'Leave the queue'),
  ready: (/** @type {string} */ name, /** @type {number} */ n) => t('duty.ready', 'Your duty is ready: {name}, {n} players.', { name, n }),
  readyAsk: () => t('duty.readyAsk', 'Enter now? You go out of the Lodge and into the dungeon. Entering uses one of your runs for today.'),
  enter: () => t('duty.enter', 'Enter'),
  later: () => t('duty.later', 'Not yet'),
  inRun: (/** @type {string} */ name) => t('duty.inRun', 'You are in {name}.', { name }),
  backIn: (/** @type {string} */ name) => t('duty.backIn', 'Your run of {name} is still open. You can go back in.', { name }),
  goBack: () => t('duty.goBack', 'Go back in'),
  leaveRun: () => t('duty.leaveRun', 'Leave the duty'),
  party: (/** @type {number} */ n) => t('duty.party', 'Your party: {n} players.', { n }),
  solo: () => t('duty.solo', 'You are on your own. Others who queue for the same duty can join you.'),
  counted: (/** @type {number} */ left) => t('duty.counted', 'The Lodge marks your run. {left} left today.', { left }),
  meet: (/** @type {string} */ name) => t('duty.meet', '{name} stands before you.', { name }),
  phase: (/** @type {string} */ name) => t('duty.phase', '{name} changes how it fights.', { name }),
  falls: (/** @type {string} */ name) => t('duty.falls', '{name} falls.', { name }),
  spoils: (/** @type {number} */ n) => t('duty.spoils', '{n} spoils are added to your pack.', { n }),
  complete: (/** @type {string} */ key) => t('duty.complete', '{name} is cleared. Leave by the entrance, or from the Duty Finder.', { name: dutyName(key) }),
  /** A refusal from the service or the host, in words. @param {string | undefined} code */
  refusal: (code) => ({
    'duty-spent': t('duty.no.spent', 'You have used all your runs for today. Come back tomorrow.'),
    'duty-key': t('duty.no.key', 'That duty is not open.'),
    'duty-members': t('duty.no.members', 'A duty takes one to four players.'),
    'duty-run': t('duty.no.run', 'That run is gone.'),
    'duty-old': t('duty.no.old', 'That run closed. Queue again.'),
    'duty-not-yours': t('duty.no.yours', 'That run is for another party.'),
    'not-leader': t('duty.no.leader', 'Your party leader queues for the party.'),
    'too-many': t('duty.no.many', 'A duty takes four players at most. Your party is too big.'),
    'no-session': t('duty.no.session', 'Sign in to use the Duty Finder.'),
    'no-place': t('duty.no.place', 'The way into the dungeon would not open. Try again in a moment.'),
  })[code ?? ''] ?? t('duty.no.server', 'The Lodge could not answer. Try again in a moment.'),
});
