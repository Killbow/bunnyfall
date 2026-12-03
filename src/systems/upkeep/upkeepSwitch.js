import { getPref } from '../../ui/uiPrefs.js';
import { horseCareTierOfStored, horseCareRulesForTier, wagonUpkeepTierOfStored, wagonUpkeepRulesForTier } from './upkeepTiers.js';

export const HORSE_CARE_PREF = 'horseCare';
export const WAGON_UPKEEP_PREF = 'wagonUpkeep';
export const horseCareRules = () => (horseCareRulesForTier(horseCareTierOfStored(getPref(HORSE_CARE_PREF))));
export const wagonUpkeepRules = () => (wagonUpkeepRulesForTier(wagonUpkeepTierOfStored(getPref(WAGON_UPKEEP_PREF))));
