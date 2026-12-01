// @ts-check
// R5.4 (fix plan R5.4, 13 C8, owner decision D22): THE RANGED NUMBERS - the price an archer pays for range. A leaf like
// ./offence.js: its readers (src/mods/rrRealism.js, src/combat/bowDraw.js) sit under modules balanceConfig.js imports.
// D22: a bow lands at 0.85-1.0x a melee weapon of its metal with the draw-time cost on by default, so range stays the
// archer's edge and the draw is the price (tools/combatAudit/rangedCore.mjs "Bow vs melee").
import { CROSSBOW_COOLDOWN_MULT } from '../../characters/crossbowIds.js';

export const RANGED = Object.freeze({
  // Roleplay & Realism's advanced archery prices a Short or Long Bow shot by how long it was drawn (rrRealism.js). Its
  // accuracy bands stay as Hazelnut wrote them (-40 under 200 ms, -10 under 500, +10 from 1 to 2 s, -10 past 5 s). The
  // mod's damage ramp, x(ms / 800), ends at `fullDrawMs` here, where its own -10 accuracy band ends.
  // `recovery`: the share of the classic recovery a draw-priced bow keeps after a shot, since the draw now takes time.
  // `restedMaxMs`: with BowDrawback off the bow rests drawn once it has recovered; that rest is its draw, up to this
  // (inside the mod's +10 band, short of its long-hold penalties).
  DRAW: Object.freeze({ fullDrawMs: 500, recovery: 0.9, restedMaxMs: 1500 }),
  // The crossbow pays no draw (the mod prices bows only): its reload is its price, x the bow's classic recovery.
  CROSSBOW: Object.freeze({ cooldownMult: CROSSBOW_COOLDOWN_MULT }),
});
