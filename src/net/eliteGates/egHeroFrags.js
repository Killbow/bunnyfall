// @ts-check
// This module and the law JSON it imports are in the relay bundle, so a hero law half is a relay version.
import { egFragRecordFault } from './egFragLaw.js';
import EG_REF_FRAG_LAW from '../../assets/egfrags/egRefFrag.law.json' with { type: 'json' };
import EG_HERO_OSSUARY_LAW from '../../assets/egfrags/egheroOssuary.law.json' with { type: 'json' };
import EG_HERO_MIST_STAIR_LAW from '../../assets/egfrags/egheroMistStair.law.json' with { type: 'json' };
import EG_HERO_GLOAM_LAW from '../../assets/egfrags/egheroGloam.law.json' with { type: 'json' };
import EG_HERO_ECLIPSE_LAW from '../../assets/egfrags/egheroEclipse.law.json' with { type: 'json' };
import EG_HERO_CAVERNS_LAW from '../../assets/egfrags/egheroCaverns.law.json' with { type: 'json' };
import EG_HERO_STACKS_LAW from '../../assets/egfrags/egheroStacks.law.json' with { type: 'json' };
import EG_HERO_COLONNADE_LAW from '../../assets/egfrags/egheroColonnade.law.json' with { type: 'json' };
import EG_HERO_FORGE_GUT_LAW from '../../assets/egfrags/egheroForgeGut.law.json' with { type: 'json' };
import EG_HERO_CLAN_PIT_LAW from '../../assets/egfrags/egheroClanPit.law.json' with { type: 'json' };
import EG_HERO_DEEP_CAVERNS_LAW from '../../assets/egfrags/egheroDeepCaverns.law.json' with { type: 'json' };

export const EG_HERO_REFERENCE = 'reference';

export function egHeroFragRegistry(laws) {
  return Object.freeze(Object.fromEntries(laws.map((law) => {
    const faults = egFragRecordFault(law);
    if (faults.length) throw new Error(`net/eliteGates/egHeroFrags.js: ${law?.id}'s law half is refused - ${faults.join('; ')}`);
    return [law.id, Object.freeze(law)];
  })));
}
export const EG_HERO_FRAGS = egHeroFragRegistry([
  EG_REF_FRAG_LAW,
  EG_HERO_OSSUARY_LAW,
  EG_HERO_MIST_STAIR_LAW,
  EG_HERO_GLOAM_LAW,
  EG_HERO_ECLIPSE_LAW,
  EG_HERO_CAVERNS_LAW,
  EG_HERO_STACKS_LAW,
  EG_HERO_COLONNADE_LAW,
  EG_HERO_FORGE_GUT_LAW,
  EG_HERO_CLAN_PIT_LAW,
  EG_HERO_DEEP_CAVERNS_LAW,
]);

export const egHeroFragLaws = (kit, frags = EG_HERO_FRAGS) => Object.values(frags).filter((law) => law.kit === kit && law.variant !== EG_HERO_REFERENCE);
