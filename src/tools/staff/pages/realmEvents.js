// Realm events: where the realm-wide events stand (server-account/src/staffRealmEvents.js): the Sentinel garrison's month
// and outcome, the Great Cannon's shots, Hoper's Hold's donations and Nareli's camp votes. Read only: opening the page never
// starts the Sentinel month or writes its outcome.
import { h, call } from '../core.js';
import { card, kv, load } from '../ui.js';
import { when } from '../fmt.js';
import { page } from '../nav.js';

const num = (/** @type {number} */ n) => Number(n || 0).toLocaleString('en-US');
const SIDE = Object.freeze(/** @type {Record<string, string>} */ ({ stay: 'Stay', leave: 'Go home', divided: 'Divided' }));

/** @param {any} s */
function sentinelCard(s) {
  if (!s?.started) return card("Sentinel's warriors", [h('div', { class: 'dim' }, 'The month has not begun: no gift has been given yet.')]);
  const state = s.over ? `Over: ${SIDE[s.outcome] ?? s.outcome}${s.written ? '' : ' (from the final counts; written at the next gift)'}`
    : `${s.dark ? 'Running, bar dark to players' : 'Running'}, ${s.daysLeft} day${s.daysLeft === 1 ? '' : 's'} left, leaning ${SIDE[s.leaning] ?? s.leaning}`;
  return card("Sentinel's warriors", [kv([
    ['State', state],
    ['Began', when(s.startedAt)], ['Ends', when(s.endsAt)],
    ['Stay', `${num(s.stay)} pieces given (+${s.seed} seed), ${s.pct.stay}%`],
    ['Go home', `${num(s.leave)} pieces given (+${s.seed} seed), ${s.pct.leave}%`],
    ['Donors', `${num(s.donors)} accounts, ${num(s.pieces)} pieces in all`],
  ])], { sub: 'A side needs 55% for its outcome; between 45% and 55% the garrison divides.' });
}

/** @param {any} c */
const cannonCard = (c) => card('The Great Cannon of Wayrest', [kv([
  ['Shots fired', num(c.shots)], ['Building', `Cannon ${c.round}`],
  ['Last shot', c.lastFiredAt ? when(c.lastFiredAt) : 'never'],
  ['Dusk Token bonus', `${num(c.nyxBonus)} (${num(c.bonusPerShot)} a shot)`],
])]);

/** @param {any} hold */
const holdCard = (hold) => card("Hoper's Hold", [
  kv([['Current phase', String(hold.phase)], ...hold.phases.map((/** @type {any} */ p) => [`Phase ${p.phase}`,
    `${num(p.points)}${p.target ? ` of ${num(p.target)}` : ''} points from ${num(p.donors)} accounts`])]),
  h('h3', null, "Nareli's camp vote"),
  kv(hold.votes.map((/** @type {any} */ v) => [v.name, `${num(v.n)} vote${v.n === 1 ? '' : 's'}`])),
]);

page({
  key: 'realm-events', label: 'Realm events', nav: true, hint: 'Sentinel vote, cannon shots, Hoper\'s Hold and Nareli\'s votes',
  draw(root) {
    const box = h('div');
    root.append(box);
    load(box, () => call('/v1/staff/realm-events', {}), (j) => h('div', null, sentinelCard(j.sentinel), cannonCard(j.cannon), holdCard(j.hold)));
  },
});
