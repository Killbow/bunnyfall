// @ts-check
// RP5: the player's own ground pose (net/groundPoseLaw.js). /sit or /kneel asks for one; the online frame
// (net/onlineWorld.js) samples the body each frame, anchors the pose on the first sample and drops it by the law's
// cancel set, and puts `gp` on the pose while it holds. Offline nothing is drawn, so nothing is held. One player a
// page, so the page's pose is one module value (`ownGroundPose`), as the RP status is (rpProfileHost.js).
import { groundPoseOfVerb, groundPoseRefusal, groundPoseEnds, groundPoseWire } from '../net/groundPoseLaw.js';

export function createGroundPose() {
  let asked = 0;
  let code = 0;
  /** @type {import('../net/groundPoseLaw.js').GroundSample|null} */
  let at = null;
  let ended = null;
  return {
    /** A gesture was said: sit or kneel asks for the pose, any other verb leaves it as it is. @param {unknown} verb */
    fromEmote(verb) { const c = groundPoseOfVerb(verb); if (c) asked = c; return c; },
    /** One frame's sample; answers the code held after it. @param {import('../net/groundPoseLaw.js').GroundSample} s */
    step(s) {
      if (asked) {
        const c = asked;
        asked = 0;
        if (!groundPoseRefusal(s)) { code = c; at = { ...s, pos: [...s.pos] }; ended = null; return code; }
      }
      if (code && at) { const why = groundPoseEnds(at, s); if (why) { code = 0; at = null; ended = why; } }
      return code;
    },
    stand() { asked = 0; code = 0; at = null; },
    code: () => code,
    lastEnd: () => ended,
    poseField: () => groundPoseWire(code),
  };
}

/** The page's own ground pose. */
export const ownGroundPose = createGroundPose();
