// @ts-check
// Co-op combat moves (docs/renaissance/work/COOP-combat.md). D-16 (owner, 2026-12-15): throws are limited only by the
// party - any party mate may throw another; the thrown client still refuses a throw into a hazard or mid-climb.
export const COOP = Object.freeze({
  THROW: Object.freeze({
    reachM: 2.5,        // the thrower stands this close to the target
    slackM: 1.5,        // the pose stream's lag, added on the thrown side
    along: 7,           // horizontal launch speed, m/s (about 4.5 m forward on level ground)
    up: 6.5,            // vertical launch speed, m/s (about 1 m high)
    liftS: 0.15,        // the thrown player's moment to cancel with a movement key
    coolS: 1.5,         // one throw a thrower in this long, so nobody is juggled
    sampleS: 0.05,      // the arc's prediction step
    flightMaxS: 3,
  }),
});
