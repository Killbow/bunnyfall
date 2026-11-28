// A guard's first hit during a crime is withheld and opens the surrender box, a warning, or a werebeast's halt box.
// Later hits land, except a would-be-fatal hit on a non-beast forces a surrender attempt that can be refused.
// The sentence is served, not summarized: the prison screen counts down a day per 0.3 real seconds, and only when
// it empties does the clock advance, once.

import { expandMacroValues } from '../systems/quest/questMacros.js';
import { ChoiceWindow } from '../ui/talkWindow.js';
import {
  CRIMES, CRIME_NAMES, penaltyText, TEXT_SURRENDER, TEXT_COURT_START, TEXT_FOUND_GUILTY,
  TEXT_FREE_TO_GO, TEXT_BANISHED, TEXT_HOW_CONVINCE,
  lowerRepForCrime, surrenderToCityGuards, startCourt, pleaGuilty,
  pleaNotGuilty, resolveGuiltyVerdict, raiseRepForSentence, TEXT_EXECUTED,
  guildRescue, setCrimeCommitted, confiscateStolen, legalRepOf,
} from './court.js';
import { confiscatedText, piecesOf } from './stolenGoods.js';
import { isTransformedLycanthrope, frightenChance, frightenRoar } from '../afflictions/lycanthropy.js';
import { guildOfFaction, membershipOf, activeMemberships } from '../guilds/guilds.js';
import { resolveVariantGuild } from '../guilds/guildVariants.js';
import { advanceOwnMinutes, MINUTES_PER_DAY, ownMinutes, trustedWorldMinutes } from '../world/worldTick.js';
import { banish, grantGrace, warningDue, noteWarning, sentenceMends } from './standing.js';
import { setSyntheticTimeIncrease } from '../magic/effectBroker.js';
import { fillVitalSigns } from '../characters/statMods.js';
import { alignSurvival } from '../systems/survival/needs.js';
import { registerPlayerDamageVeto } from '../characters/playerEntity.js';
import { SEVERE_PUNISHMENT_EXECUTED } from '../characters/encounters.js';
import { PrisonScreenWindow, CourtScreenWindow } from '../ui/prisonScreen.js';

export const RELEASE_MINUTES = 240;

export const BEAST_HALT_LINES = Object.freeze(['Halt! The watch has you cornered.', 'You cannot surrender in this form.']);
export const BEAST_FRIGHTENED_TEXT = 'The watch flees in terror. Your crime is forgotten.';
export const BEAST_STOOD_TEXT = 'The watch stands its ground.';

export function createArrestFlow({
  townTalk, playerEntity, regionIndex,
  advanceDays = (days) => advanceOwnMinutes(days * MINUTES_PER_DAY),
  advanceMinutes = (m) => advanceOwnMinutes(m),
  rolls = Math.random,
  onCourtScreen = () => {},
  clearEnemies = () => {},
  positionPlayerAtLocationEntrance = () => {},
  localizedText = null,
  backButtonHeld = null,
  guildRankOf = (factionId) => {
    const dict = townTalk.factionDict ?? null;
    const g = guildOfFaction(factionId, resolveVariantGuild(dict), dict);
    const m = g ? membershipOf(activeMemberships(playerEntity), g) : null;
    return m ? (m.rank ?? 0) : null;
  },
  say = () => {},
  playSound = () => {},
  watchFlees = () => 0,
  warnsFirst = () => false,
  regionName = () => 'this region',
  worldNow = () => ownMinutes(),
}) {
  const region = () => (typeof regionIndex === 'function' ? regionIndex() : regionIndex);

  const text = (id, fallback) => {
    const v = townTalk.texts(id);
    return v?.length && v[0] ? v : [fallback];
  };

  let courtScreen = null;
  let trial = null;
  const own = (win) => { trial?.windows.add(win); return win; };
  const step = (fn) => { const t = trial; return (...args) => (t && trial === t && !t.released ? fn(...args) : undefined); };
  function openCourtScreen() {
    courtScreen = own(new CourtScreenWindow());
    townTalk.showOverlay(courtScreen);
  }
  function courtBox(win, onClosed = null) {
    own(win);
    if (courtScreen && townTalk.overlay === courtScreen) townTalk.pushOverlay(win, onClosed);
    else townTalk.showOverlay(win, onClosed);
  }
  function closeCourtScreen() { if (courtScreen) courtScreen.done = true; }

  function crimeId() {
    const c = playerEntity.crimeCommitted;
    return typeof c === 'string' ? (CRIMES[c] ?? 0) : (c ?? 0);
  }

  let awaitingSurrenderAnswer = false;
  let surrenderBox = null;

  const inCourt = () => awaitingSurrenderAnswer || !!playerEntity.arrested;
  registerPlayerDamageVeto(inCourt);

  function chargeOnce() {
    if (playerEntity.chargedCrime === crimeId()) return;
    playerEntity.chargedCrime = crimeId();
    playerEntity.chargedFrom = legalRepOf(playerEntity, region());
    playerEntity.chargedFactor = lowerRepForCrime(playerEntity, region(), crimeId(), { curfew: true });
  }

  /**
   * @param {number} crime
   * @param {string} name
   */
  function warningLines(crime, name) {
    return [`Hold! ${CRIME_NAMES[crime] ?? 'That'} is against the law of ${name}.`, 'This once, you have a warning. The next time, it is the court.'];
  }

  function onGuardHit(dmg, applyDamage, { guardLevel = null } = {}) {
    if (crimeId() === 0) return false;
    if (inCourt()) return true;
    const beast = isTransformedLycanthrope(playerEntity);
    if (!beast && !playerEntity.haveShownSurrenderDialogue && warnsFirst() && warningDue(playerEntity, region(), crimeId(), { ownNow: ownMinutes(), worldNow: worldNow() })) {
      const crime = crimeId();
      chargeOnce();
      noteWarning(playerEntity, region(), ownMinutes());
      setCrimeCommitted(playerEntity, 0);
      townTalk.showOverlay(new ChoiceWindow({ lines: warningLines(crime, regionName(region())) }));
      return true;
    }
    if (!playerEntity.haveShownSurrenderDialogue) {
      playerEntity.haveShownSurrenderDialogue = true;
      chargeOnce();
      awaitingSurrenderAnswer = true;
      const box = beast ? beastHaltBox(() => box, applyDamage, guardLevel) : new ChoiceWindow({
        lines: text(TEXT_SURRENDER, 'Halt! You are under arrest. Do you surrender?'),
        options: [
          { code: 'KeyY', label: 'Y: surrender', action: () => {
            if (surrenderBox !== box) return;
            awaitingSurrenderAnswer = false;
            if (crimeId() === 0) return;
            if (isTransformedLycanthrope(playerEntity)) { applyDamage(); return; }
            if (surrenderToCityGuards(playerEntity, region(), true, { setHealth1: () => { playerEntity.health = 1; } })) startCourtFlow();
          } },
          { code: 'KeyN', label: 'N: fight on', action: () => { if (surrenderBox !== box) return; awaitingSurrenderAnswer = false; if (crimeId() !== 0) applyDamage(); } },
        ],
      });
      box.dispose = () => { if (!box.done) awaitingSurrenderAnswer = false; if (surrenderBox === box) surrenderBox = null; };
      surrenderBox = box;
      townTalk.showOverlay(box);
      return true;
    }
    if (!beast && playerEntity.health <= dmg) {
      const accepted = surrenderToCityGuards(playerEntity, region(), false, { setHealth1: () => { playerEntity.health = 1; } });
      if (accepted) { startCourtFlow(); return true; }
    }
    return false;
  }

  function beastHaltBox(boxOf, applyDamage, guardLevel) {
    return new ChoiceWindow({
      lines: [...BEAST_HALT_LINES],
      options: [
        { code: 'KeyF', label: 'F: frighten', action: () => { if (surrenderBox !== boxOf()) return; awaitingSurrenderAnswer = false; if (crimeId() !== 0) roarAtTheWatch(applyDamage, guardLevel); } },
        { code: 'KeyN', label: 'N: fight on', action: () => { if (surrenderBox !== boxOf()) return; awaitingSurrenderAnswer = false; if (crimeId() !== 0) applyDamage(); } },
      ],
    });
  }

  function roarAtTheWatch(applyDamage, guardLevel) {
    if (!isTransformedLycanthrope(playerEntity)) { applyDamage(); return false; }
    const roar = frightenRoar(playerEntity);
    if (roar != null) playSound(roar);
    const chance = frightenChance(playerEntity.level, guardLevel ?? playerEntity.level);
    if (rolls() * 100 < chance) {
      setCrimeCommitted(playerEntity, 0);
      watchFlees();
      say(BEAST_FRIGHTENED_TEXT);
      return true;
    }
    say(BEAST_STOOD_TEXT);
    applyDamage();
    return false;
  }

  function courtLines(id, fallback, court) {
    return text(id, fallback).map((line) => courtMacros(line, court));
  }

  function courtMacros(t, court) {
    const name = playerEntity.name ?? '';
    if (!name) t = t.replace(/,\s*%pcn\s*,/g, '');
    return expandMacroValues(t, {
      pcn: name,
      cri: CRIME_NAMES[crimeId()] ?? 'None',
      pen: penaltyText(court),
      cn: townTalk.locationName ?? '',
      gtp: String(court.fine),
      dip: String(court.daysInPrison),
    });
  }

  function startCourtFlow() {
    if (playerEntity.arrested) return;
    // The court charges the crime it tries, once, before startCourt prices the fine off the standing the charge
    // leaves.
    if (crimeId() !== 0) chargeOnce();
    const court = startCourt(playerEntity, region(), crimeId(), { rolls });
    if (!court) return;
    court.factor = playerEntity.chargedFactor ?? 1;
    court.from = playerEntity.chargedFrom ?? null;
    trial = { windows: new Set() };
    playerEntity.arrested = true;
    onCourtScreen();
    openCourtScreen();
    const rescue = guildRescue(court, { guildRankOf, roll: rolls });
    if (rescue) {
      fillVitalSigns(playerEntity);
      raiseRepForSentence(playerEntity, court);
      release({ reposition: false });
      courtBox(new ChoiceWindow({
        lines: courtLines(rescue.textId, 'Your guild has arranged your release.', court),
      }));
      return;
    }
    courtBox(new ChoiceWindow({
      lines: [courtMacros(text(TEXT_COURT_START, 'You stand accused. How do you plead?')[0] ?? '', court)],
      options: [
        { code: 'KeyG', label: 'G: guilty', action: step(() => finish(pleaGuilty(court, playerEntity), court)) },
        { code: 'KeyN', label: 'N: not guilty', action: step(() => notGuilty(court)) },
      ],
    }));
  }

  function notGuilty(court) {
    courtBox(new ChoiceWindow({
      lines: text(TEXT_HOW_CONVINCE, 'How will you convince the court?'),
      options: [
        { code: 'KeyD', label: 'D: debate (Etiquette)', action: step(() => verdict(court, true)) },
        { code: 'KeyL', label: 'L: lie (Streetwise)', action: step(() => verdict(court, false)) },
      ],
    }));
  }

  function verdict(court, useDebate) {
    const r = pleaNotGuilty(court, playerEntity, useDebate, { rolls });
    if (r.outcome === 'free') {
      fillVitalSigns(playerEntity);
      raiseRepForSentence(playerEntity, court, { acquitted: true });
      release();
      courtBox(new ChoiceWindow({ lines: courtLines(TEXT_FREE_TO_GO, 'The court finds you not guilty. You are free to go.', court) }));
      return;
    }
    if (r.outcome === 'banished') { finish({ outcome: 'banished' }, court); return; }
    courtBox(new ChoiceWindow({ lines: courtLines(TEXT_FOUND_GUILTY, 'The court finds you guilty.', court) }),
      step(() => finish(resolveGuiltyVerdict(court, playerEntity), court)));
  }

  function finish(result, court) {
    if (trial) trial.taken = confiscateStolen(playerEntity);
    if (result.outcome === 'banished') {
      banish(playerEntity, region(), trustedWorldMinutes());
      fillVitalSigns(playerEntity);
      release();
      courtBox(new ChoiceWindow({ lines: courtLines(TEXT_BANISHED, 'You are banished from this region.', court) }));
      return;
    }
    if (result.outcome === 'executed') {
      severePunishment(SEVERE_PUNISHMENT_EXECUTED);
      release();
      courtBox(new ChoiceWindow({ lines: courtLines(TEXT_EXECUTED, 'You have been executed.', court) }));
      return;
    }
    if (result.outcome === 'prison') {
      playerEntity.inPrison = true;
      // Daggerfall Unity credits the sentence first, then elapses the days with PreventNormalizingReputations set
      // so they cannot decay it.
      raiseRepForSentence(playerEntity, court);
      const days = result.days;
      townTalk.showOverlay(own(new PrisonScreenWindow({
        daysInPrison: days,
        localizedText,
        speedUp: backButtonHeld,
        // The zero arm runs in this order: both prevent flags, one RaiseTime for the whole sentence, then InPrison
        // clears and the vitals refill.
        onEndPrisonTime: step(() => {
          playerEntity.preventEnemySpawns = true;
          playerEntity.preventNormalizingReputations = true;
          advanceDays(days);
          setSyntheticTimeIncrease(true);
          playerEntity.inPrison = false;
          fillVitalSigns(playerEntity);
          sentenceMends(playerEntity, court.regionIndex, { from: court.from, ownNow: ownMinutes() });
          if (playerEntity.survival) alignSurvival(playerEntity, Math.floor(ownMinutes()), null);
        }),
      })), step(() => release()));
      return;
    }
    sentenceMends(playerEntity, court.regionIndex, { from: court.from, ownNow: ownMinutes() });
    fillVitalSigns(playerEntity);
    release();
  }

  function severePunishment(bit) {
    const r = playerEntity.regionConditions?.[region()];
    if (r) r.severePunishmentFlags |= bit;
  }

  function clearArrest() {
    // Release raises 240 minutes on every exit, even a zero-day plea, after PreventEnemySpawns.
    playerEntity.preventEnemySpawns = true;
    advanceMinutes(RELEASE_MINUTES);
    playerEntity.arrested = false;
    playerEntity.crimeCommitted = 0;
    playerEntity.chargedCrime = 0;
    playerEntity.watchSlain = false;
    playerEntity.haveShownSurrenderDialogue = false;
    grantGrace(playerEntity, region(), ownMinutes());
    playerEntity.inPrison = false;
  }

  // The refill belongs to the arms: every exit except execution refills all three pools. Only the guild rescue
  // never sets repositionPlayer.
  function release({ reposition = true } = {}) {
    if (trial) trial.released = true;
    clearArrest();
    closeCourtScreen();
    if (reposition) positionPlayerAtLocationEntrance();
    clearEnemies();
    playerEntity.health = Math.max(1, playerEntity.health);
    if (trial?.taken?.length) say(confiscatedText(piecesOf(trial.taken)));
  }

  function dispose() { registerPlayerDamageVeto(null); }

  function withdrawQuestion() {
    const box = surrenderBox;
    surrenderBox = null;
    awaitingSurrenderAnswer = false;
    if (box) box.done = true;
  }

  function crimeCleared() {
    if (crimeId() !== 0 || !surrenderBox) return;
    withdrawQuestion();
  }

  // A load ends the arrest it did not save, as OnPop does, and nothing of ReleaseFromPrison runs: its effects
  // belong to the replaced game.
  function abandon() {
    withdrawQuestion();
    const t = trial;
    trial = null;
    for (const win of t?.windows ?? []) win.done = true;
    courtScreen = null;
    playerEntity.arrested = false;
    playerEntity.inPrison = false;
    playerEntity.chargedCrime = 0;
    playerEntity.watchSlain = false;
  }
  function surrenderToChallenge() {
    if (inCourt() || isTransformedLycanthrope(playerEntity)) return false;
    if (crimeId() === 0) playerEntity.crimeCommitted = CRIMES.Criminal_Conspiracy;
    playerEntity.haveShownSurrenderDialogue = true;
    chargeOnce();
    if (!surrenderToCityGuards(playerEntity, region(), true, { setHealth1: () => { playerEntity.health = 1; } })) return false;
    startCourtFlow();
    return !!playerEntity.arrested;
  }

  return { onGuardHit, startCourtFlow, inCourt, crimeCleared, abandon, dispose, surrenderToChallenge };
}
