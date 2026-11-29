// @ts-check
import { getInteractionMode } from '../../player/interactionMode.js';
import { awakenedVampirism } from '../../systems/vampire/vitae.js';
import { captureRefusal, takePrisoner } from '../../systems/vampire/thralls.js';
import { subduableFoe, archetypeOfFoe, qualityOfFoe, mobileOfThrall } from '../../systems/vampire/thrallLaw.js';
import { archetypeName } from '../../systems/vampire/bloodLaw.js';
import { clanCaptor } from '../../systems/vampire/clanLaw.js';
import { enemyDisplayName } from '../../characters/enemyBasics.js';
import { t } from '../../ui/textManager.js';
import { revenantGivenName } from '../../revenants/revenant.js';

function captiveName(mobileType, gender, rolls) {
  try {
    const n = revenantGivenName(`thrall:${Date.now()}:${Math.floor(rolls() * 1e9)}`, mobileType, gender);
    if (n && n !== 'Nameless') return n;
  } catch { }
  return t('thrall.captive.of', 'a {kind}', { kind: String(enemyDisplayName(mobileType) ?? '') || t('thrall.captive', 'a captive') });
}

/**
 * @param {any} f
 * @param {{ playerEntity: any, fromPlayer: boolean, peer: any, shared?: boolean, questFoe?: boolean,
 *   portals?: { open: (at: number[]) => void } | null, say?: ((s: string) => void) | null, rolls?: () => number }} o
 */
export function subdueFoe(f, { playerEntity, fromPlayer, peer, shared = false, questFoe = false, portals = null, say = null, rolls = Math.random }) {
  if (!fromPlayer || peer || shared || questFoe || !f?.entity || f.puppet) return false;
  if (getInteractionMode() !== 'steal' || !awakenedVampirism(playerEntity)) return false;
  if (!subduableFoe(f.mobileType) || f.companion != null || f.entity.revenant || f.entity.eliteFoe || f.yielded || f.sparing) return false;
  const no = captureRefusal(playerEntity);
  if (no) { say?.(no); return false; }
  const type = archetypeOfFoe(f.mobileType);
  const captor = clanCaptor(awakenedVampirism(playerEntity)?.clan);
  const p = takePrisoner(playerEntity, {
    name: captiveName(f.mobileType, f.gender === 'female' ? 'female' : 'male', rolls), gender: f.gender === 'female' ? 'female' : 'male', type,
    quality: qualityOfFoe(f.entity.level, rolls()) + (captor ? 10 : 0), mobile: mobileOfThrall(type, f.mobileType), source: 'foe', health: captor ? 60 : 30,
  });
  if (!p) return false;
  f.entity.health = 1;
  if (f.ai) { f.ai.velX = 0; f.ai.velZ = 0; f.ai.target = null; }
  f.sparing = { at: Date.now() };
  try { if (f.ai?.feet) portals?.open([f.ai.feet[0], f.ai.feet[1], f.ai.feet[2]]); } catch { }
  say?.(t('thrall.subdued', 'You subdue {name} and send them to your Haven. {type} blood, {quality}%.', { name: p.name, type: archetypeName(p.type), quality: p.quality }));
  return true;
}
