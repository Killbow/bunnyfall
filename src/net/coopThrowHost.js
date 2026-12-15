// @ts-check
// C4 co-op throw, both ends (design: docs/renaissance/work/COOP-combat.md; D-16: party mates only). The thrower asks
// with a `coop` frame; the thrown player's client decides: a party mate in reach, not thrown by them in the last
// coolS, and after a short moment to cancel with a movement key, an arc with floor under it, no hurting drop and no
// water at the end (combat/coopThrow.js). Then its own motor flies (motor.techniqueLaunch) and the thrower is told.
import { COOP } from '../combat/balance/coop.js';
import { predictThrow, throwRefusal, throwDir } from '../combat/coopThrow.js';
import { t } from '../ui/textManager.js';

const T = COOP.THROW;

/**
 * @param {{ send: (d: any) => boolean, isPartyMate: (id: string) => boolean, peerFeet: (id: string) => number[] | null,
 *   motor: any, yaw: () => number, name: (id: string) => string, say: (line: string) => void, sound?: () => void,
 *   now: () => number }} deps  `now` in seconds; `motor` is the PlayerMotor (pos, moveForward, techniqueLaunch)
 */
export function createCoopThrow(deps) {
  const lastBy = new Map();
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
    /** A coop frame at me. @param {string} from @param {{ k: string, d?: number[] }} d */
    receive(from, d) {
      if (d.k === 'thrown') { deps.say(t('coop.youThrow', 'You throw {name}.', { name: deps.name(from) })); deps.sound?.(); return true; }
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
        deps.say(t('coop.kept', 'You keep your feet.'));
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
      deps.sound?.();
      answer(p.from, 'thrown');
      return 'thrown';
    },
  };
}
