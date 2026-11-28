// Tally for the Thieves Guild and Dark Brotherhood invitations, ported from Daggerfall Unity (MIT).
// A leaf: talk.js cannot import court.js (court.js imports talk.js), so court.js re-exports the faction ids.

export const THIEVES_GUILD_FACTION_ID = 42;
export const DARK_BROTHERHOOD_FACTION_ID = 108;

export const THIEVES_GUILD_INITIATION_QUEST = 'O0A0AL00';
export const DARK_BROTHERHOOD_INITIATION_QUEST = 'L0A01L00';

// Parked tally value once the quest line starts; both gates test it, so a member who keeps stealing never re-arms
// the letter.
export const INVITE_SENT = 100;

export const THIEVES_GUILD_TALLY_TARGET = 10;
export const DARK_BROTHERHOOD_TALLY_TARGET = 15;

export const CRIME_GUILD_LETTER_DELAY_MINUTES = 4320;
// Online, the letter comes after the short quest-clock wait instead of three days; the caller says it is online.
export const CRIME_GUILD_LETTER_ONLINE_MINUTES = 24;

export function crimeGuildDefaults() {
  return {
    timeForThievesGuildLetter: 0,
    timeForDarkBrotherhoodLetter: 0,
    thievesGuildRequirementTally: 0,
    darkBrotherhoodRequirementTally: 0,
  };
}

// Both gates guard the whole block: a tally at INVITE_SENT or a letter already pending takes nothing.
export function tallyCrimeGuildRequirements(entity, thievingCrime, amount, nowClassicMinutes = _clock()) {
  if (!entity || nowClassicMinutes == null) return false;
  if (thievingCrime) {
    // `?? 0` matters: a fresh entity leaves these fields undefined, and a bare `=== 0` test would never pass.
    if ((entity.timeForThievesGuildLetter ?? 0) === 0
      && entity.thievesGuildRequirementTally !== INVITE_SENT) {
      entity.thievesGuildRequirementTally = (entity.thievesGuildRequirementTally ?? 0) + amount;
      if (entity.thievesGuildRequirementTally >= THIEVES_GUILD_TALLY_TARGET) {
        entity.timeForThievesGuildLetter = nowClassicMinutes + CRIME_GUILD_LETTER_DELAY_MINUTES;
        return true;
      }
    }
    return false;
  }
  if ((entity.timeForDarkBrotherhoodLetter ?? 0) === 0
    && entity.darkBrotherhoodRequirementTally !== INVITE_SENT) {
    entity.darkBrotherhoodRequirementTally = (entity.darkBrotherhoodRequirementTally ?? 0) + amount;
    if (entity.darkBrotherhoodRequirementTally >= DARK_BROTHERHOOD_TALLY_TARGET) {
      entity.timeForDarkBrotherhoodLetter = nowClassicMinutes + CRIME_GUILD_LETTER_DELAY_MINUTES;
      return true;
    }
  }
  return false;
}

// With no clock registered and no explicit minute, the tally does nothing instead of stamping a letter at time
// zero.
let _clock = () => null;
export function setCrimeGuildClock(fn) { const prev = _clock; _clock = fn ?? (() => null); return prev; }

let _host = null;
export function setCrimeGuildQuestHost(host) { const prev = _host; _host = host ?? null; return prev; }

// Parks the tally, clears the clock, and starts the quest together, so with no quest host nothing fires.
export function handleStartingCrimeGuildQuests(entity, { nowClassicMinutes, inside = false, online = false } = {}) {
  if (!entity || !_host?.startQuest || inside) return [];
  const started = [];
  const stampedAt = nowClassicMinutes;
  if (online) nowClassicMinutes += CRIME_GUILD_LETTER_DELAY_MINUTES - CRIME_GUILD_LETTER_ONLINE_MINUTES;
  for (const [tally, clock, questName, factionId] of LETTERS) {
    if (entity[tally] === INVITE_SENT || !((entity[clock] ?? 0) > 0) || !(entity[clock] < nowClassicMinutes)) continue;
    if (sendLetter(questName, factionId)) {
      entity[tally] = INVITE_SENT;
      entity[clock] = 0;
      started.push(questName);
    } else {
      entity[clock] = stampedAt + CRIME_GUILD_LETTER_DELAY_MINUTES;
    }
  }
  return started;
}

const LETTERS = Object.freeze([
  ['thievesGuildRequirementTally', 'timeForThievesGuildLetter', THIEVES_GUILD_INITIATION_QUEST, THIEVES_GUILD_FACTION_ID],
  ['darkBrotherhoodRequirementTally', 'timeForDarkBrotherhoodLetter', DARK_BROTHERHOOD_INITIATION_QUEST, DARK_BROTHERHOOD_FACTION_ID],
]);

// Unlike Daggerfall Unity, the tally is parked only when the host started the quest; otherwise the letter is
// stamped again and the next try is a new letter.
function sendLetter(questName, factionId) {
  try {
    return !!_host.startQuest(questName, factionId);
  } catch (ex) {
    console.warn(`[crime guilds] the ${questName} letter did not start; it is sent again later`, ex?.message ?? ex);
    return false;
  }
}
