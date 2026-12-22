// @ts-check
// Co-op moves between party mates, both ends (docs/archive/renaissance/work/COOP-combat.md). C4 throw (D-16): the thrower
// asks with a `coop` frame; the thrown client decides - in reach, not thrown by them in coolS, a moment to cancel with
// a movement key, an arc over floor with no hurting drop or water (combat/coopThrow.js) - then its motor flies.
// C3 springboard: a jump beside a crouching party mate is boosted (`springBoost`, the motor's jumpBoost); the base
// is told. C2 cover: a blow my mate's shield covered is reported to them, and they pay for it (shieldGuard.js).
import { COOP } from '../combat/balance/coop.js';
import { predictThrow, throwRefusal, throwDir } from '../combat/coopThrow.js';
import { springBase, stanceOf } from '../combat/coopStance.js';
import { guardCovered } from '../combat/shieldGuard.js';
import { t } from '../ui/textManager.js';

const T = COOP.THROW, SPRING = COOP.SPRING, COVER = COOP.COVER;

/**
 * @param {{ send: (d: any) => boolean, isPartyMate: (id: string) => boolean, peerFeet: (id: string) => number[] | null,
 *   motor: any, yaw: () => number, name: (id: string) => string, say: (line: string) => void, sound?: (kind: 'throw' | 'spring' | 'cover') => void,
 *   now: () => number, mates?: () => { id: string, feet: number[], gd?: number }[], entity?: any }} deps  `now` in
 *   seconds; `motor` is the PlayerMotor (pos, moveForward, techniqueLaunch); `mates` the party mates' poses
 */
export function createCoopThrow(deps) {
  const lastBy = new Map();
  const saidAt = new Map();
  // A line said again only after COVER.sayS, so a long fight behind one shield is not a wall of text.
  const sayOnce = (key, line) => { const now = deps.now(); if (now - (saidAt.get(key) ?? -Infinity) < COVER.sayS) return; saidAt.set(key, now); deps.say(line); };
  /** @type {null | { from: string, dir: number[], at: number, move: number[] }} */
  let pending = null;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const moveOf = () => [deps.motor.moveForward || 0, deps.motor.moveStrafe || 0];
  const answer = (to, k) => deps.send({ to, k });

  function refusalNow(from, flight = null) {
    const f = deps.peerFeet(from);
    return throwRefusal({
      party: deps.isPartyMate(from), dist: f ? dist(f, deps.motor.pos) : Infinity,
      coolLeft: (lastBy.get(from) ?? -Infinity) + T.coolS - deps.now(), flight, waterY: deps.motor.waterSurfaceY ?? null,
    });
  }

  return {
    get pending() { return pending; },
    /**
     * The HUD marks now: `covered` a party mate's raised shield is within COVER.reachM of me; `covering` my own guard
     * is up (`guardUp`) with a party mate that close; `spring` I stand on the ground beside a crouching party mate.
     * @param {boolean} guardUp
     */
    marks(guardUp) {
      const me = deps.motor.pos, mates = (deps.mates?.() ?? []).filter((m) => deps.isPartyMate(m.id));
      const near = (m) => !!m.feet && Math.hypot(m.feet[0] - me[0], m.feet[2] - me[2]) <= COVER.reachM;
      return {
        covered: mates.some((m) => near(m) && stanceOf(m.gd).keep != null),
        covering: !!guardUp && mates.some(near),
        spring: !!deps.motor.grounded && springBase([...me], mates) != null,
      };
    },
    /** Party mates' poses (with `gd`), for the cover registrant. */
    mates: () => (deps.mates?.() ?? []).filter((m) => deps.isPartyMate(m.id)),
    /** The peer menu's row: none for a player outside my party. @param {string} peerId */
    actionsFor(peerId) {
      if (!deps.isPartyMate(peerId)) return {};
      const f = deps.peerFeet(peerId);
      if (!f || dist(f, deps.motor.pos) > T.reachM) return { throwRow: { enabled: false, why: t('coop.why.far', 'too far away (max {m} m)', { m: T.reachM }) } };
      return { throwRow: { enabled: true } };
    },
    /** Ask a party mate to be thrown the way I face. @param {string} peerId */
    throwAt(peerId) {
      if (!deps.isPartyMate(peerId)) return false;
      const sent = deps.send({ to: peerId, k: 'throw', d: throwDir(deps.yaw()) });
      if (!sent) deps.say(t('coop.notSent', 'The throw did not reach {name}.', { name: deps.name(peerId) }));
      return sent;
    },
    /** C3: the jump's launch factor now - SPRING.factor beside a crouching party mate, who is told; else 1. */
    springBoost() {
      const mates = (deps.mates?.() ?? []).filter((m) => deps.isPartyMate(m.id));
      const base = springBase([...deps.motor.pos], mates);
      if (!base) return 1;
      deps.send({ to: base.id, k: 'boost' });
      deps.say(t('coop.youLeap', 'You leap off {name}.', { name: deps.name(base.id) }));
      deps.sound?.('spring');
      return SPRING.factor;
    },
    /** C2: my mate's shield covered a blow on me; they pay for it. @param {string} holder @param {number} damage */
    covered(holder, damage) {
      if (!deps.isPartyMate(holder)) return false;
      deps.send({ to: holder, k: 'cover', n: Math.max(0, Math.min(10000, Math.round(damage))) });
      sayOnce(`by:${holder}`, t('coop.coveredBy', 'Covered by {name}.', { name: deps.name(holder) }));
      deps.sound?.('cover');
      return true;
    },
    /** A coop frame at me. @param {string} from @param {{ k: string, d?: number[], n?: number }} d */
    receive(from, d) {
      if (d.k === 'cover') {
        if (!deps.isPartyMate(from) || !deps.entity) return false;
        const r = guardCovered(deps.entity, d.n ?? 0);
        if (r) { sayOnce(`cover:${from}`, t('coop.youCover', 'You cover {name}.', { name: deps.name(from) })); deps.sound?.('cover'); }
        return !!r;
      }
      if (d.k === 'boost') {
        if (!deps.isPartyMate(from)) return false;
        deps.say(t('coop.leaptOff', '{name} leaps off you.', { name: deps.name(from) }));
        deps.sound?.('spring');
        return true;
      }
      if (d.k === 'thrown') { deps.say(t('coop.youThrow', 'You throw {name}.', { name: deps.name(from) })); deps.sound?.('throw'); return true; }
      if (d.k === 'nothrow') { deps.say(t('coop.cannot', '{name} can\'t be thrown right now.', { name: deps.name(from) })); return true; }
      if (d.k !== 'throw' || !Array.isArray(d.d)) return false;
      const why = refusalNow(from);
      // Someone outside my party is not answered at all, as a block is not.
      if (why === 'party') return false;
      if (why || pending) { answer(from, 'nothrow'); return false; }
      pending = { from, dir: d.d, at: deps.now(), move: moveOf() };
      return true;
    },
    /** Each frame: lift a pending throw once its moment to cancel has passed. */
    frame() {
      if (!pending || deps.now() - pending.at < T.liftS) return null;
      const p = pending; pending = null;
      const move = moveOf();
      if (move[0] !== p.move[0] || move[1] !== p.move[1]) {
        deps.say(t('coop.kept', 'You stay on your feet.'));
        answer(p.from, 'nothrow');
        return 'cancelled';
      }
      const why = refusalNow(p.from, predictThrow(deps.motor.collider, [...deps.motor.pos], p.dir));
      if (why) {
        if (why === 'void' || why === 'drop' || why === 'water') deps.say(t('coop.unsafe', '{name} tries to throw you, but it isn\'t safe here.', { name: deps.name(p.from) }));
        answer(p.from, 'nothrow');
        return why;
      }
      if (!deps.motor.techniqueLaunch([p.dir[0], 0, p.dir[1]], T.along, T.up)) { answer(p.from, 'nothrow'); return 'state'; }
      lastBy.set(p.from, deps.now());
      deps.say(t('coop.thrown', '{name} throws you.', { name: deps.name(p.from) }));
      deps.sound?.('throw');
      answer(p.from, 'thrown');
      return 'thrown';
    },
  };
}
