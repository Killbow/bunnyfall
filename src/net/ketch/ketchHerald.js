// @ts-check
import { ketchVoyageAt, ketchVoyageOf, KT_CREW_MAX } from './ketchLaw.js';
import { heraldCard, heraldStamp, heraldWhen, heraldRole } from '../herald/heraldCard.js';

export const KT_HERALD_MOMENTS = Object.freeze(['sighted', 'arrived', 'departing']);
export const ketchHeraldRole = (own, gate) => heraldRole(own) ?? heraldRole(gate);

export function ketchSightedPost({ n, role = null }) {
  const v = ketchVoyageOf(n);
  return heraldCard({
    family: 'ketch', moment: 'Sighted', role,
    title: 'The Sky-Ketch has been sighted',
    ping: `The Sky-Ketch arrives over Daggerfall ${heraldStamp(v.at, 'R')}.`,
    text: `The Sky-Ketch has been sighted east of Daggerfall. When it arrives, its anchor-lift comes down in the fields east of the city. Take your party up, ${KT_CREW_MAX} players at most.`,
    fields: [['Arrives', heraldWhen(v.at)], ['Weighs anchor', heraldStamp(v.departAt, 'f')], ['Where', 'Over the fields east of Daggerfall']],
  });
}
export function ketchArrivedPost({ n }) {
  const v = ketchVoyageOf(n);
  return heraldCard({
    family: 'ketch', moment: 'Arrived',
    title: 'The Sky-Ketch is over Daggerfall',
    text: 'The Sky-Ketch has arrived over Daggerfall. Its anchor-lift is down in the fields east of the city.',
    fields: [['Boarding until', heraldWhen(v.departAt)], ['Crew', `Up to ${KT_CREW_MAX} a ship, your party`], ['Where', 'The fields east of Daggerfall']],
  });
}
export function ketchDepartingPost({ n }) {
  const v = ketchVoyageOf(n);
  return heraldCard({
    family: 'ketch', moment: 'Weighing anchor',
    title: 'The Sky-Ketch weighs anchor',
    text: 'The Sky-Ketch is weighing anchor. Boarding is closed. Crews already aboard can finish until it leaves.',
    fields: [['Turns west', heraldWhen(v.endAt)], ['Next voyage', heraldStamp(ketchVoyageOf(n + 1).at, 'F')]],
  });
}
export const ketchHeraldPost = (n, k, role = null) => (k === 'sighted' ? ketchSightedPost({ n, role }) : k === 'arrived' ? ketchArrivedPost({ n }) : ketchDepartingPost({ n }));

export function readKetchHeraldState(v) {
  const n = Number.isSafeInteger(v?.n) ? v.n : -1, k = Number.isSafeInteger(v?.k) && v.k >= 0 && v.k < KT_HERALD_MOMENTS.length ? v.k : -1;
  return { n: n >= 0 && k >= 0 ? n : -1, k: n >= 0 ? k : -1 };
}
// A moment is posted late while its window is open and never after, so a missed moment is skipped.
/**
 * @param {number} now
 * @param {{ n: number, k: number }} posted
 */
export function ketchHeraldDue(now, posted) {
  const v = ketchVoyageAt(now);
  const P = readKetchHeraldState(posted);
  /** @type {Array<[string, number, number]>} */
  const moments = [['sighted', v.sightAt, v.at], ['arrived', v.at, v.departAt], ['departing', v.departAt, v.endAt]];
  for (let k = 0; k < moments.length; k++) {
    const [name, at, until] = moments[k];
    if (v.n < P.n || (v.n === P.n && k <= P.k)) continue;
    if (now >= until) continue;
    return { n: v.n, k: name, i: k, at: Math.max(now, at) };
  }
  const next = ketchVoyageOf(v.phase === 'away' ? v.n : v.n + 1);
  if (next.n < P.n || (next.n === P.n && P.k >= 0)) return null;
  return { n: next.n, k: 'sighted', i: 0, at: Math.max(now, next.sightAt) };
}
