import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { skillAdvanceProgress } from '../characters/advancement.js';
import { SKILLS, SKILL_NAMES, skillValue, displaySkillValue, realSkillValue, skillValueText, skillModOf } from '../characters/skills.js';
import { mentorStatusText } from '../characters/mentorMode.js';
import { masterSkillsActive, masterSkillsSwitchable, masterSkillsBlockReason, setMasterSkills, MASTER_SKILLS_ABOUT, MASTERY_GROUP_NAMES, masterySlots, masteryCandidates, masteryChoiceRows, masterSkill, isMasteredSkill } from '../characters/masterSkills.js';
import { pathOf, pathPossible } from '../characters/arcanePaths.js';
import { martialPathOf, martialPossible } from '../characters/martialPaths.js';
import { liveStat, maxFatigue, FATIGUE_MULTIPLIER } from '../characters/statMods.js';
import { entityMaxEncumbrance, handToHandMinDamage, handToHandMaxDamage } from '../combat/formulas.js';
import { carriedWeight } from './charsheet.js';
import { totalGoldAmount } from '../justice/court.js';
import { classSpecials } from '../characters/specialAdvantages.js';
import { arenaLadderRestore, ladderTitle } from '../arena/arenaLadder.js';
import { ARENA_TEXT } from '../arena/arenaText.js';
import { liveRaceTemplate, liveRaceName } from '../afflictions/vampirism.js';
import { processGrammar, t } from './textManager.js';

function arenaSheetLine(raw, league = null) {
  const team = league?.team === 'red' || league?.team === 'blue' ? league.team : null;
  if (!raw && !team) return null;
  const L = arenaLadderRestore(raw);
  const r = L.record;
  if (!(r.wins + r.losses > 0) && !team) return null;
  return { title: ladderTitle(L), record: `${r.wins} won, ${r.losses} lost`, banner: team ? ARENA_TEXT.teams.name[team] : null };
}

export const SKILL_GROUPS = Object.freeze(['Primary', 'Major', 'Minor', 'Miscellaneous']);

const raceTemplateOf = (e) => liveRaceTemplate(e);

export function sheetModel(entity) {
  const e = entity ?? {};
  const career = [
    e.career?.primarySkills ?? [],
    e.career?.majorSkills ?? [],
    e.career?.minorSkills ?? [],
  ];
  const inCareer = new Set(career.flat());
  const misc = SKILL_NAMES.map((_, id) => id).filter((id) => !inCareer.has(id));
  const strength = liveStat(e, 'strength');
  return {
    name: e.name ?? '',
    race: processGrammar(liveRaceName(e) || 'Breton'),
    career: e.career?.name ?? '',
    level: e.level ?? 1,
    gold: totalGoldAmount(e),
    health: { now: e.health ?? 0, max: e.maxHealth ?? 0 },
    magicka: { now: e.magicka ?? 0, max: e.maxMagicka ?? 0 },
    fatigue: {
      now: Math.trunc((e.fatigue ?? maxFatigue(e)) / FATIGUE_MULTIPLIER),
      max: Math.trunc(maxFatigue(e) / FATIGUE_MULTIPLIER),
    },
    encumbrance: { now: Math.trunc(carriedWeight(e)), max: entityMaxEncumbrance(e) },
    attributes: STAT_KEYS_ORDER.map((key) => ({ key, value: liveStat(e, key) })),
    specials: classSpecials(e.career, raceTemplateOf(e)),
    groups: SKILL_GROUPS.map((name, i) => ({
      name,
      ids: i < 3 ? career[i] : misc,
      career: i < 3,
    })),
    skill: (id) => displaySkillValue(e, id),
    skillBase: (id) => displaySkillValue(e, id) - skillModOf(e, id),
    skillReal: (id) => realSkillValue(e, id),
    skillText: (id) => skillValueText(e, id),
    progress: (id, now = null) => skillAdvanceProgress(e, id, { now }),
    mentor: e._mentor ? mentorStatusText(e) : null,
    arena: arenaSheetLine(e.arenaLadder, e.arenaLeague),
    master: {
      on: masterSkillsActive(e),
      switchable: masterSkillsSwitchable(e),
      blocked: masterSkillsBlockReason(e),
      about: MASTER_SKILLS_ABOUT,
      toggle: () => setMasterSkills(e, !masterSkillsActive(e)),
      slots: Object.keys(MASTERY_GROUP_NAMES).map((g) => ({ group: g, label: MASTERY_GROUP_NAMES[g], ...masterySlots(e, g) })),
      candidates: masteryCandidates(e).map((id) => ({ id, name: SKILL_NAMES[id], rows: masteryChoiceRows(e, id, SKILL_NAMES) })),
      isMastered: (id) => isMasteredSkill(e, id),
      master: (id) => masterSkill(e, id, SKILL_NAMES),
      paths: {
        open: [[pathOf, pathPossible], [martialPathOf, martialPossible]].filter(([held, can]) => !held(e) && can(e)).length,
        held: (pathOf(e) ? 1 : 0) + (martialPathOf(e) ? 1 : 0),
      },
      groups: ['primary', 'major', 'minor'].map((g) => {
        const ids = g === 'primary' ? e.career?.primarySkills : g === 'major' ? e.career?.majorSkills : e.career?.minorSkills;
        const slots = masterySlots(e, g);
        return {
          group: g, label: MASTERY_GROUP_NAMES[g], ...slots,
          skills: (ids ?? []).map((id) => {
            const value = Array.isArray(e.skills) ? e.skills[id] ?? 0 : 0;
            const mastered = isMasteredSkill(e, id);
            const candidate = !mastered && masteryCandidates(e).includes(id);
            const why = mastered || candidate ? null : !masterSkillsActive(e) ? t('charsheet.mastery.off', 'Off') : value < 100 ? `${100 - value} to 100` : t('charsheet.mastery.noSlot', 'No slot left');
            return { id, name: SKILL_NAMES[id], value, mastered, candidate, why, rows: candidate ? masteryChoiceRows(e, id, SKILL_NAMES) : null };
          }),
        };
      }),
    },
    handToHandDamage: {
      min: handToHandMinDamage(skillValue(e, SKILLS.HandToHand)),
      max: handToHandMaxDamage(skillValue(e, SKILLS.HandToHand)),
    },
  };
}
