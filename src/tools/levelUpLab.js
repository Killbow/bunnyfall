import { LevelUpScreen } from '../ui/charsheet.js';
import { VirtueLevelUpScreen } from '../ui/virtueLevelUp.js';
import { createCharSheetWindow } from '../ui/charSheetDoor.js';
// Keep this a named static import: a dynamic or namespace import reads every re-export of the module while its
// import cycle with the HUD is still initializing.
import { drawEnhancedHud } from '../ui/enhancedHud.js';
import { announceLevelUp, announceSkillRaise, announceMastery, drawLevelNotices } from '../ui/levelNotice.js';
import { SKILLS } from '../characters/skills.js';
import { LEVELUP_TOTAL } from '../characters/oblivionLeveling.js';

export function labEntity() {
  const skills = new Array(35).fill(0).map((_, i) => 8 + ((i * 7 + 13) % 46));
  skills[SKILLS.Archery] = 26;
  skills[SKILLS.LongBlade] = 57;
  skills[SKILLS.Stealth] = 71;
  skills[SKILLS.Climbing] = 41;
  skills[SKILLS.Dodging] = 22;
  skills[SKILLS.Restoration] = 34;
  return {
    name: 'Toshley',
    race: 'Nord',
    level: 5,
    pendingLevel: 6,
    readyToLevelUp: true,
    career: {
      name: 'Knight',
      hitPointsPerLevel: 20,
      primarySkills: [SKILLS.LongBlade, SKILLS.Etiquette, SKILLS.Climbing],
      majorSkills: [SKILLS.Archery, SKILLS.Restoration, SKILLS.CriticalStrike],
      minorSkills: [SKILLS.Dodging, SKILLS.Stealth, SKILLS.Swimming, SKILLS.Running, SKILLS.Mercantile, SKILLS.Medical],
    },
    stats: { strength: 62, intelligence: 41, willpower: 48, agility: 55, endurance: 58, personality: 44, speed: 51, luck: 47 },
    skills,
    // Skills 32 and above live in the second 32-bit word, so Archery is bit SKILLS.Archery - 32 there.
    skillsRecentlyRaised: [(1 << SKILLS.Climbing) >>> 0, (1 << (SKILLS.Archery - 32)) >>> 0],
    health: 96, maxHealth: 118,
    magicka: 0, maxMagicka: 0,
    fatigue: 64 * 104,
    startingLevelUpSkillSum: 180,
    currentLevelUpSkillSum: 254,
    levelProgress: 38, levelRollUp: 6,
    equipment: {}, items: [],
  };
}

const q = new URLSearchParams(globalThis.location?.search ?? '');
const host = document.getElementById('lab');
let view = null;
let entity = null;

export async function mount(lane = 'classic') {
  view?.destroy?.();
  entity = labEntity();
  if (lane === 'oghma') { entity.oghmaLevelUp = true; entity.pendingLevel = null; }
  if (lane === 'virtue') entity.levelingSystem = 'virtue';
  if (lane === 'allmax') for (const k of Object.keys(entity.stats)) entity.stats[k] = 100;
  if (lane === 'notice') {
    entity.readyToLevelUp = true;
    announceLevelUp(entity, {});
    announceSkillRaise(SKILLS.Archery, 26, {});
    announceSkillRaise(SKILLS.Climbing, 41, {});
    announceMastery(SKILLS.LongBlade, {});
    const vitals = {
      health: 96, maxHealth: 118, fatigue: 104 * 64, maxFatigue: 120 * 64,
      magicka: 0, maxMagicka: 0, breath: null,
    };
    let heading = 0;
    const tick = () => {
      if (globalThis.__lv?.lane !== 'notice') return;
      heading = (heading + 0.0004) % 1;
      drawLevelNotices({ owed: !!entity.readyToLevelUp });
      drawEnhancedHud(vitals, heading, 16, { hidden: false });
      globalThis.requestAnimationFrame(tick);
    };
    globalThis.__lv = { entity, lane, spend: () => { entity.readyToLevelUp = false; } };
    tick();
    return null;
  }
  if (lane === 'door') {
    const win = createCharSheetWindow({ entity });
    globalThis.__lv = { door: win, entity, lane, view: null, screen: null };
    return win;
  }
  // This stays a dynamic import, as the door loads it, so the wait in front of the window can be seen.
  const { mountEnhancedLevelUp } = await import('../ui/enhancedLevelUp.js');
  const screen = lane === 'virtue' ? new VirtueLevelUpScreen(entity) : new LevelUpScreen(entity);
  view = mountEnhancedLevelUp(host, {
    screen, entity, onExit: () => { view?.destroy?.(); view = null; done(lane); },
  });
  globalThis.__lv = { view, screen, entity, lane };
  return view;
}

function done(lane) {
  const note = document.createElement('div');
  note.id = 'lab-done';
  note.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;'
    + 'background:#07080d;color:#d8cfae;font:16px system-ui,sans-serif;text-align:center;padding:24px';
  note.textContent = `Ascended. Level ${entity.level}, `
    + `stats ${Object.entries(entity.stats).map(([k, v]) => `${k.slice(0, 3)} ${v}`).join(' ')}`
    + `, bar ${entity.levelProgress ?? 0}/${LEVELUP_TOTAL} (${lane}).`;
  host.append(note);
  globalThis.__lvDone = { level: entity.level, stats: { ...entity.stats }, maxHealth: entity.maxHealth, lane };
}

const bar = document.getElementById('lanes');
for (const lane of ['classic', 'oghma', 'virtue', 'allmax', 'door', 'notice']) {
  const b = document.createElement('button');
  b.textContent = lane;
  b.dataset.lane = lane;
  b.onclick = () => { document.getElementById('lab-done')?.remove(); mount(lane); };
  bar.append(b);
}

mount(q.get('lane') ?? 'classic');
