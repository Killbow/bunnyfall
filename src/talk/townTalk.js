// Town interaction shared by both exterior hosts: interaction modes, the activation ray against townsfolk, the
// mobile talk session, and pickpocketing.

import { FactionFile } from '../formats/factionFile.js';
import { noteTalkFace } from '../quests/giverFaces.js';
import { spokenName } from '../characters/names.js';
import { addCustomFactions } from '../guilds/factionRep.js';
import { racialSuppressTalk } from '../afflictions/lycanthropy.js';
import { TextRsc } from '../formats/textRsc.js';
import { FntFile } from '../formats/fntFile.js';
import { makeFont } from '../ui/text.js';
import { HudText } from '../ui/hudText.js';
import { TalkWindow } from '../ui/talkWindow.js';
import { hudScale } from '../ui/hud.js';
import { hudRenderEnabled } from '../ui/hudShortcuts.js';
import { setMidScreenText, midScreenText } from '../ui/midScreenText.js';
import { overlayAction, actionsOf, isTextEntryTarget, isDomControlTarget, isDomFocusWalk } from '../ui/input.js';
import { makeWindowStack, pauseWhileOpen, hidesHud } from '../ui/windowStack.js';
import { hudFade } from '../ui/fadeLayer.js';
import {
  getPeopleOfCurrentRegion, getReactionToPlayer, markPickpocketCrime, pickpocket, findFactions,
  MOBILE_NPC_ACTIVATION_DISTANCE, RAY_DISTANCE, PICKPOCKET_DISTANCE, FOUND_NOTHING_VALUABLE_TEXT_ID,
} from './talk.js';
import { tooFarAwayText } from '../player/activate.js';
import { startMobileTalk, expandMacros, expandAnswerRecord, oathTextId, honorificOf, raceDisplayName } from './talkSession.js';
import { REGION_RACES } from '../formats/mapsFile.js';
import { getLocalizedLocationName, getLocalizedRegionName } from '../ui/textManager.js'; import { shownFactionNames } from '../world/buildingNames.js';
import { ChoiceWindow } from '../ui/talkWindow.js';
import { markMagicTavernRows } from '../scenes/magicTavernRoom.js';
import { buildBuildingDirectory, questorCandidateBuildings, TOPIC_CATEGORIES, whereIsAnswer, reactionTier012, buildingHint, toneTaste } from './talkTopics.js';
import { yardDirectoryRows } from '../world/merchantYards/merchantYards.js';
import { markBunnyHallRows, bunnyHallsCaption } from '../guilds/bunnyHall.js';
import { portDirectoryRows, FOUND_KIND_ORDER, FOUND_TALK_GROUPS, lettersOnMap } from '../travel/portPlaces.js';
import { OPENED_SHOP_TYPES, OPENED_SHOP_GROUPS } from '../world/buildingNames.js';
import { LIST_ITEM_TYPE, QUESTION_TYPE } from './topicTree.js';
import { discoverBuilding } from '../maps/discovery.js';
import { getNameBankOfRegion, fullName as nameHelperFullName, GENDERS } from '../characters/nameHelper.js';
import { talkMacroSource } from './talkMacros.js';
import { bumpSeed } from '../formats/dfRandom.js';
import { FACTION_TYPES } from '../formats/factionFile.js';
import { skillValue, tallySkill, SKILLS } from '../characters/skills.js';
import { liveStat } from '../characters/statMods.js';
import { ActionTextBox } from '../ui/actionText.js';
import { registerPresenter, messageBox } from '../ui/notify.js';
import { preloadTalkArt, setNpcPortrait, clearNpcPortrait } from '../ui/nativeTalk.js';
import { showSpeaker, personSpeaker } from '../ui/speakerStage.js';
import { npcHeadImage } from '../characters/headPortraits.js';
import { createTalkWindow, talkDoorReady } from '../ui/talkDoor.js';
import { requestLook } from '../player/pointerLock.js';
import { nativeMetrics, pointToNative } from '../ui/nativePanel.js';
import { preloadExteriorAutomapArt } from '../ui/exteriorAutomapWindow.js';
import { playTheftChallenge, theftChallengeActive, trackTheftVictim } from '../ui/theftChallenge.js';
import { theftCaughtText } from '../justice/theft.js';

export const TONE_NAMES = ['Polite', 'Normal', 'Blunt'];

export { MODES, nextInteractionMode } from '../player/interactionMode.js';
import { awakenedVampirism } from '../systems/vampire/vitae.js';
import { feedOnPerson } from '../scenes/vampire/vampireFeed.js';
import { ownMinutes } from '../world/worldTick.js';
import { MODES, MODE_ACTIONS, getInteractionMode, setInteractionMode, nextInteractionMode, interactionModeText, askInteractionMode } from '../player/interactionMode.js';
import { modeWheel, MODE_WHEEL_ACTION } from '../ui/modeWheel.js';
import { skinRing, SKIN_RING_ACTION } from '../ui/skinRing.js';
import { getClassicQuestionIndex } from './answerPipeline.js';
import { friendLine } from '../systems/livingWorld/friendWord.js';
export const PERSON_HIT_RADIUS = 0.45;
export const PERSON_HIT_HEIGHT = 1.8;

/** @returns {{entry: object, index: number, distance: number}|null} */
export function nearestPerson(camPos, fwd, persons) {
  let best = null, bestI = -1, bestDist = Infinity;
  let i = -1;
  for (const p of persons ?? []) {
    i += 1;
    const d = rayPersonDistance(camPos, fwd, p.pos);
    if (d < bestDist) { best = p; bestI = i; bestDist = d; }
  }
  return best ? { entry: best, index: bestI, distance: bestDist } : null;
}

export function rayPersonDistance(camPos, fwd, feet) {
  const cx = feet[0] - camPos[0], cz = feet[2] - camPos[2];
  const fl = Math.hypot(fwd[0], fwd[2]) || 1e-6;
  const dx = fwd[0] / fl, dz = fwd[2] / fl;
  const t = cx * dx + cz * dz;
  if (t <= 0) return Infinity;
  const px = cx - dx * t, pz = cz - dz * t;
  if (Math.hypot(px, pz) > PERSON_HIT_RADIUS) return Infinity;
  const y = camPos[1] + fwd[1] * (t / fl);
  if (y < feet[1] - 0.1 || y > feet[1] + PERSON_HIT_HEIGHT + 0.1) return Infinity;
  return t / fl * Math.hypot(fwd[0], fwd[1], fwd[2]);
}

export function createTownTalk({ renderer, canvas, fetchBytes, playerEntity, regionIndex, onCrime = null, topics = null, palette = null, rolls = Math.random, talkEngine = null, onBuildingList = null, otherOverlayActive = null, otherHudCovered = null, keysLive = null, questBuildingSource = null, livingTalk = null, livingTone = null, legacyTopics = null, vampireFeed = null, theftAnchor = null, streetCrime = null }) {
  // regionIndex is a number or a getter; the world host passes a getter so region-keyed answers follow the player.
  const regionNow = typeof regionIndex === 'function' ? regionIndex : () => regionIndex;
  const engine = () => (typeof talkEngine === 'function' ? talkEngine() : talkEngine);
  const hud = new HudText('town');
  let _notebookSink = null;
  let font = null, factions = null, textRsc = null, people = null;
  let _peopleRegion = null;
  const peopleNow = () => {
    if (!factions) return people;
    const r = regionNow();
    if (r !== _peopleRegion) { _peopleRegion = r; people = getPeopleOfCurrentRegion(factions.factionDict, r); }
    return people;
  };
  let overlay = null;
  const toastsCovered = () => (talkPaused() && windows.hudCovered(overlay)) || hidesHud(overlay) || !!otherHudCovered?.();
  const windows = makeWindowStack({ onTop: (w) => { overlay = w; } });
  const talkPaused = () => windows.paused() || pauseWhileOpen(overlay);
  const _suspendedCallbacks = [];
  let loaded = false, loading = null;
  let directory = [];
  // The tone state below is a fallback for a host with no talk engine mounted; with one, the engine owns it.
  let tone = 1;
  let toneSession = [0, 0, 0];
  let lastToneIndex = -1;
  let currentTier = 1;
  let _questionsAsked = 0;

  const npcRaceNow = () => (REGION_RACES[regionNow()] === 1 ? 'Redguard' : 'Breton');

  async function ensureLoaded() {
    if (loaded || loading) return loading;
    loading = (async () => {
      try { font = makeFont(renderer, new FntFile().load(await fetchBytes('FONT0003.FNT')), 'FONT0003'); }
      catch { console.warn('[town] FONT0003.FNT unavailable; talk UI text disabled'); }
      if (palette) preloadTalkArt({ renderer, fetchBytes, palette });
      if (palette) {
        preloadExteriorAutomapArt({ renderer, fetchBytes, palette })
          .catch(() => console.warn('[town] AMAP00I0/TOWN00I0 unavailable; the town map keeps its keyed shell'));
      }
      try {
        factions = new FactionFile();
        factions.load(await fetchBytes('FACTION.TXT'));
        addCustomFactions(factions.factionDict, factions.factionNameToId);
        _peopleRegion = regionNow();
        people = getPeopleOfCurrentRegion(factions.factionDict, _peopleRegion);
      } catch (e) { console.warn('[town] FACTION.TXT unavailable:', e.message); }
      try { textRsc = new TextRsc().load(await fetchBytes('TEXT.RSC')); }
      catch { console.warn('[town] TEXT.RSC unavailable; classic strings fall back'); }
      rebuildDirectory();
      loaded = true;
    })();
    return loading;
  }

  function nameOpts() {
    if (!factions) return null;
    const region = topics?.regionIndex ?? regionNow();
    const province = findFactions(factions.factionDict, { type: FACTION_TYPES.Province, region })[0];
    return {
      locationName: topics?.locationName, regionName: topics?.regionName,
      shownLocationName: shownLocationName(), shownRegionName: shownRegionName(),
      nameBank: getNameBankOfRegion(region),
      regentRuler: province?.ruler ?? 0,
      factionName: (id) => factions.getFaction(id)?.name ?? '',
      templeName: (id) => { const f = factions.getFaction(id); return (f?.children?.length ? factions.getFaction(f.children[0])?.name : f?.name) ?? ''; },
      ...shownFactionNames((id) => factions.getFaction(id)),
      palaceName: (locName) => {
        const id = { Daggerfall: 475, Wayrest: 476, Sentinel: 477 }[locName];
        const v = id ? textRsc?.plainText(id) : null;
        return v?.[0] ? v[0].replace(/\.$/, '') : null;
      },
    };
  }

  function rebuildDirectory() {
    directory = [];
    if (!topics || !factions) return;
    try {
      const opts = nameOpts();
      if (!opts) return;
      directory = buildBuildingDirectory(topics.exteriorBuildings, topics.blocks, opts);
      directory.push(...yardDirectoryRows(topics.yards));
      directory.push(...portDirectoryRows(topics.ports));
      markBunnyHallRows(directory);
      markMagicTavernRows(directory, topics.mapId ?? 0);
      onBuildingList?.(questorCandidateBuildings(topics.exteriorBuildings, topics.blocks, {
        locationIndex: topics.locationIndex ?? 0,
        mapId: topics.mapId ?? 0,
        nameOpts: opts,
        getFaction: (id) => factions?.factionDict?.get(id) ?? null,
        raceOfCurrentRegion: () => (REGION_RACES[topics.regionIndex ?? regionNow()] ?? 0) + 1,
      }));
    } catch (e) { console.warn('[town] building directory failed:', e.message); }
  }

  function setTopics(t) {
    topics = t;
    if (loaded) rebuildDirectory();
  }
  function setPorts(rows) {
    if (!topics) return;
    topics = { ...topics, ports: rows };
    if (loaded) rebuildDirectory();
  }

  const textVariants = (id) => textRsc?.plainText(id) ?? [''];
  const cityName = () => topics?.locationName ?? topics?.regionName ?? '';
  const shownCityName = () => shownLocationName() ?? shownRegionName() ?? '';
  function shownLocationName() { return topics?.locationName == null ? topics?.locationName : getLocalizedLocationName(topics.mapId, topics.locationName); }
  function shownRegionName() {
    const i = topics?.regionIndex ?? regionNow();
    return topics?.regionName == null || !Number.isInteger(i) ? topics?.regionName : getLocalizedRegionName(i, () => topics.regionName);
  }
  const addressNow = () => spokenName(playerEntity, peopleNow() ? getReactionToPlayer(peopleNow(), playerEntity) : 0);
  const expandRecord = (raw) => expandMacros(raw, {
    playerName: playerEntity.name ?? '', address: addressNow(),
    oath: raw.includes('%oth') ? randomPooledText(oathTextId(npcRaceNow()), '') : '',
    cityName: shownCityName(),
  });
  const randomVariant = (id, fallback) => {
    const v = textRsc?.plainText(id);
    return v?.length ? v[Math.floor(rolls() * v.length)] : fallback;
  };
  const randomPooledText = (id, fallback) => {
    const t = textRsc?.randomTextById(id, rolls);
    return t?.length ? t : fallback;
  };

  function setMode(m, ask = true) {
    if (ask) askInteractionMode(m);
    if (m === getInteractionMode()) return;
    setInteractionMode(m);
    setMidScreenText(interactionModeText(m));
  }

  function keydown(e, keys = null) {
    // The gate is the pause, not the slot: a non-pausing window such as the status readout must not eat keys.
    if (overlay && talkPaused()) {
      // A key typed into a DOM text field belongs to the field: consumed for the host, not prevented.
      if (isTextEntryTarget(e.target)) return true;
      if ((e.key === 'Enter' || e.key === ' ') && isDomControlTarget(e.target)) return true;
      if (isDomFocusWalk(e)) return true;
      e.preventDefault();
      // Choice windows get the raw code; other windows get the mapped action plus the event, so typed names keep
      // capitals.
      if (overlay.isChoiceWindow) overlay.input(e.code, e);
      else {
        const a = overlayAction(e);
        if (a) overlay.input(a, e);
        else if (e.code === 'KeyE') overlay.input('confirm');
      }
      if (overlay?.done) dropOverlay();
      // If that key dismissed the last window, reclaim mouselook while the key is still a user gesture.
      if (!overlay && !otherOverlayActive?.()) requestLook(canvas);
      return true;
    }
    // The mode keys sit below the window gates, as in classic: under a pausing window the key reaches its hotkeys.
    if (otherOverlayActive?.()) return false;
    if (keysLive?.() !== false && !skinRing.isOpen() && actionsOf(e, keys).includes(MODE_WHEEL_ACTION)) { e.preventDefault(); modeWheel.press(e, pickMode); }
    if (keysLive?.() !== false && actionsOf(e, keys).includes(SKIN_RING_ACTION)) { e.preventDefault(); skinRing.press(e); }
    const m = actionsOf(e, keys).map((a) => MODE_ACTIONS[a]).find(Boolean);
    if (m) {
      e.preventDefault();
      setMode(m, !e.repeat);
      return true;
    }
    return false;
  }

  function keyup(e) {
    if (!overlay || !talkPaused()) return false;
    if (typeof overlay.keyup !== 'function') return true;
    overlay.keyup(e.code, e);
    if (overlay?.done) dropOverlay();
    if (!overlay && !otherOverlayActive?.()) requestLook(canvas);
    return true;
  }

  let _onOverlayClosed = null;

  function dropOverlay(fireCallback = true) {
    const win = overlay;
    if (!win) return false;
    // Empty the slot before telling the window: dispose can run host code that closes the slot again and would
    // re-enter.
    const cb = _onOverlayClosed;
    overlay = null;
    _onOverlayClosed = null;
    win.dispose?.();
    if (fireCallback) cb?.();
    // A window opened by the dispose or callback fills the slot; popping then would discard its close callback.
    const successor = overlay;
    windows.reconcile(overlay);
    if (successor) return true;
    if (overlay) _onOverlayClosed = _suspendedCallbacks.pop() ?? null;
    else _suspendedCallbacks.length = 0;
    return true;
  }
  function pushOverlay(win, onClosed = null) {
    if (!win) return false;
    // Gate on fadeInProgress: clearing the fade unconditionally would tear off a black screen that raises no fade.
    if (hudFade.fadeInProgress) hudFade.clearFade();
    const covered = overlay;
    windows.reconcile(overlay);
    if (windows.containsWindow(win)) return true;
    windows.pushWindow(win);
    // A push that waits beneath a window holding the top makes its callback the topmost suspended one.
    if (overlay !== win) { _suspendedCallbacks.push(onClosed); return true; }
    // Only a covered window owes a suspended entry; an empty slot has nothing to push.
    if (covered) _suspendedCallbacks.push(_onOverlayClosed);
    _onOverlayClosed = onClosed;
    return true;
  }
  // Replaces the open window, as classic close-then-push does; pushOverlay lays a box over it instead.
  function showOverlay(win, onClosed = null) {
    if (hudFade.fadeInProgress) hudFade.clearFade();
    const outgoing = (overlay && overlay !== win) ? overlay : null;
    overlay = win;
    _onOverlayClosed = onClosed;
    windows.reconcile(overlay);
    outgoing?.dispose?.();
  }

  function nextMode() {
    // The touch cycle calls this directly, so it needs the same window gates as the mode keys.
    if ((overlay && talkPaused()) || otherOverlayActive?.()) return getInteractionMode();
    setMode(nextInteractionMode(getInteractionMode()));
    return getInteractionMode();
  }

  function pickMode(m) {
    if ((overlay && talkPaused()) || otherOverlayActive?.() || keysLive?.() === false) return false;
    setMode(m);
    return true;
  }

  function tryActivate(camPos, fwd, persons, nearerThan = Infinity) {
    if (theftChallengeActive() || (overlay && talkPaused())) return true;
    const personsNow = typeof persons === 'function' ? persons : () => persons;
    const near = nearestPerson(camPos, fwd, personsNow());
    const best = near?.entry ?? null, bestDist = near?.distance ?? Infinity;
    if (!best || bestDist > RAY_DISTANCE || !(bestDist < nearerThan)) return false;
    // Each mode gates its own distance inside the ray, so a far person gets the too-far line instead of E reaching
    // a door behind.
    if (getInteractionMode() !== 'steal' && bestDist > MOBILE_NPC_ACTIVATION_DISTANCE) { setMidScreenText(tooFarAwayText()); return true; }
    if (getInteractionMode() === 'steal' && (canFeed() || !best.person?.pickpocketAttempted)
        && bestDist > PICKPOCKET_DISTANCE) { setMidScreenText(tooFarAwayText()); return true; }
    const person = best.person;
    const anchor = getInteractionMode() === 'steal' && theftAnchor
      ? trackTheftVictim(theftAnchor, best.pos, () => personsNow().find((entry) => entry.person === person)?.pos, camPos, fwd, bestDist)
      : null;
    ensureLoaded().then(() => {
      if (theftChallengeActive()) return;
      const current = personsNow() ?? [];
      const target = current.find((entry) => entry.person === person);
      if (target) activate(target, bestDist, current, anchor);
    });
    return true;
  }

  const canFeed = () => !!vampireFeed && !!awakenedVampirism(playerEntity);

  function tryFeed(target, persons, distance) {
    if (!canFeed()) return false;
    if (distance > PICKPOCKET_DISTANCE) { setMidScreenText(tooFarAwayText()); return true; }
    return feedOnPerson({
      entity: playerEntity, target, persons, now: Math.floor(ownMinutes()),
      showBox: vampireFeed.showBox, showWindow: vampireFeed.showWindow ?? null,
      say: (line) => hud.add(line), onCrime, rolls,
      regionIndex: typeof regionIndex === 'function' ? regionIndex() : regionIndex,
    });
  }

  function activate(target, dist, persons, anchor) {
    if (getInteractionMode() === 'steal') {
      if (tryFeed(target, persons, dist)) return;
      // Street crimes (justice/street/): offering palmed moon sugar, or mugging with a weapon out.
      if (dist <= PICKPOCKET_DISTANCE && streetCrime?.lean?.(target, persons)) return;
      // One pickpocket attempt per person; an attempted person gives no output at any range, as in classic.
      if (target.person.pickpocketAttempted) return;
      if (dist > PICKPOCKET_DISTANCE) { setMidScreenText(tooFarAwayText()); return; }
      const person = target.person;
      person.pickpocketAttempted = true;
      const finish = (detected) => {
        const r = pickpocket(playerEntity, {
          rolls,
          nothingText: () => randomPooledText(FOUND_NOTHING_VALUABLE_TEXT_ID, 'You found nothing valuable.'),
        });
        if (detected) {
          livingTalk?.caught?.(person);
          const watch = !person.living?.town?.roadside && markPickpocketCrime(playerEntity) && !!onCrime;
          if (watch) onCrime();
          hud.add(theftCaughtText(watch));
        }
        if (r.modal) showOverlay(new ActionTextBox(String(r.message).split('\n')));
        else hud.add(r.message);
        if (r.success) streetCrime?.pickedPocket?.();
      };
      const challenge = playTheftChallenge(skillValue(playerEntity, SKILLS.Pickpocket), { anchor });
      if (challenge) challenge.then((r) => finish(r.detected));
      else finish(false);
      return;
    }
    const sup0 = racialSuppressTalk(playerEntity);
    if (sup0) { showOverlay(new ActionTextBox([sup0.text])); return; }
    const refusal = livingTalk?.refuses?.(target.person) ?? null;
    if (refusal) { const b = livingTalk?.regard?.(target.person) ?? null; setMidScreenText(b ? `${refusal} (${b.label}, ${b.value})` : refusal); return; }
    const moment = target.person?.living?.town?.moment?.(target.person) ?? null;
    if (moment) { showOverlay(new ActionTextBox(moment)); return; }
    if (livingTalk?.kin?.(target.person, () => converse(target))) return;
    if (livingTalk?.offers?.(target.person, () => converse(target))) return;
    converse(target);
  }

  const portraitOf = (person) => ({ ...(person?.living?.res?.portrait ?? { archive: 'CommonFaces', record: person?.personFaceRecordId ?? 0 }), head: person?._mwRes?.look ?? person?._mwFolk?.look ?? person?.living?.res?.look ?? null });

  function converse(target) {
    const eng0 = engine();
    if (eng0?.session) {
      target.person._talkSeed ??= Math.floor(rolls() * 0x7fffffff);
      // A mobile talk uses the region's People faction and resets the tell-me-about answer counter, as in classic.
      const talk = eng0.session.talkToMobileNPC(target.person);
      if (talk?.kind !== 'talk') return;
      _talkNpc = target.person; showSpeaker(personSpeaker(target.person));
      livingTalk?.talked?.(target.person);
      _toneNext = target.person.living ? target.person : null;
      toneSession = [0, 0, 0];
      lastToneIndex = -1;
      // The classic talk window calls StartNewConversation when it sets up, which resets the question counter.
      eng0.session.startNewConversation();
      _questionsAsked = 0;
      openTalkWindow(talk.greeting, {
        npcSeed: target.person._talkSeed, npcName: target.person.nameNPC ?? '',
        portrait: portraitOf(target.person),
      });
      return;
    }
    const reaction = peopleNow() ? getReactionToPlayer(peopleNow(), playerEntity) : 0;
    const t = startMobileTalk({
      reaction, textVariants, playerName: playerEntity.name ?? '', npcRace: npcRaceNow(), rolls, cityName: shownCityName(), address: spokenName(playerEntity, reaction),
    });
    if (t.refused) { hud.add(t.text || 'You get no response.'); return; }
    if (!directory.length) { showOverlay(new TalkWindow(t)); return; }
    target.person._talkSeed ??= Math.floor(rolls() * 0x7fffffff);
    _talkNpc = target.person; showSpeaker(personSpeaker(target.person));
    _toneNext = target.person.living ? target.person : null;
    toneSession = [0, 0, 0];
    lastToneIndex = -1;
    _questionsAsked = 0;
    openTalkWindow(t.text, {
      npcSeed: _talkNpc?._talkSeed ?? 0, npcName: _talkNpc?.nameNPC ?? '',
      portrait: portraitOf(_talkNpc),
    });
  }

  function openTalkWindow(greeting, { npcSeed = 0, npcName = '', portrait = null, push = false, onClosed = null } = {}) {
    _toneTarget = _toneNext;
    _toneNext = null;
    const mount = push ? pushOverlay : showOverlay;
    noteTalkFace(portrait);   // the Quests window's giver portrait (quests/giverFaces.js)
    if (portrait) setNpcPortrait(portrait.archive, portrait.record, { picture: portrait.head ? (renderer) => npcHeadImage(portrait.head, { renderer }) : null });
    else clearNpcPortrait();
    _talkSeed = npcSeed;
    // Every conversation door lands here, so the transformed-player refusal gates them all.
    const sup = racialSuppressTalk(playerEntity);
    if (sup) { showOverlay(new ActionTextBox([sup.text])); return; }
    const eng = engine();
    if (talkDoorReady() && directory.length) {
      mount(createTalkWindow(greeting, {
        categories: () => treeCategories() ?? localCategories(),
        tellMeAboutTopics: () => {
          const own = _toneTarget ? (legacyTopics?.(_toneTarget) ?? []) : [];
          const tree = treeFlatTopics(engine()?.tree?.listTopicTellMeAbout);
          return own.length ? [...own, ...(tree ?? [])] : tree;
        },
        peopleTopics: () => treeFlatTopics(engine()?.tree?.listTopicPerson),
        thingsTopics: () => treeFlatTopics(engine()?.tree?.listTopicThing),
        workQuestion: () => (eng?.pipeline ? eng.pipeline.getQuestionText(workListItem(), tone) : null),
        askWork: () => (_toneHeard(), eng.pipeline.getAnswerText(workListItem(), {
          npcSeed,
          workAvailable: eng.session?.workAvailable ?? false,
        })),
        answer: (row) => {
          if (row.legacy?.hearsTone) return row.legacy.answer(tone, _toneTaste(), _toneHeard);
          _toneHeard();
          if (row.legacy) return row.legacy.answer(tone, _toneTaste());
          if (row.listItem) return eng.pipeline.getAnswerText(row.listItem, { npcSeed });
          const a = answerText(row); _questionsAsked++; return a;
        },
        question: (row) => (row.legacy ? row.legacy.question(tone) : row.listItem
          ? eng.pipeline.getQuestionText(row.listItem, tone)
          : questionText(row)),
        tone: () => tone,
        setTone: (t2) => { tone = t2; },
        npcName,
        regard: () => (_toneTarget ? livingTalk?.regard?.(_toneTarget) ?? null : null),
        copyToNotebook: (tokens) => _notebookSink?.(tokens),
        relock: () => { let under = 0; windows.eachCoveredWindow(() => { under++; }); if (!under) requestLook(canvas); },
      }), onClosed);
      return;
    }
    showGreeting(greeting, mount, onClosed);
  }

  function treeCategories() {
    const tree = engine()?.tree;
    if (!tree || !engine()?.pipeline) return null;
    return (tree.listTopicLocation ?? [])
      .map((group) => ({
        label: group.caption,
        buildings: (group.listChildItems ?? [])
          .filter((child) => child.type !== LIST_ITEM_TYPE.NavigationBack)
          .map((child) => ({ label: child.caption, listItem: child })),
      }))
      .filter((group) => group.buildings.length);
  }

  function treeFlatTopics(list) {
    if (!engine()?.pipeline || !list) return null;
    return list
      .filter((child) => child.type !== LIST_ITEM_TYPE.NavigationBack)
      .map((child) => ({ label: child.caption, listItem: child }));
  }

  const workListItem = () => ({ type: LIST_ITEM_TYPE.Item, questionType: QUESTION_TYPE.Work, caption: '' });

  const directoryByCategory = () => [
    ...TOPIC_CATEGORIES.map((c) => ({ label: c.caption, buildings: directory.filter((b) => b.buildingType === c.type) })),
    ...OPENED_SHOP_TYPES.map((t) => ({ label: OPENED_SHOP_GROUPS[t], buildings: directory.filter((b) => b.buildingType === t) })),
    ...FOUND_KIND_ORDER.map((k) => ({ label: FOUND_TALK_GROUPS[k], buildings: directory.filter((b) => b.yard === k) })),
    { label: bunnyHallsCaption(), buildings: directory.filter((b) => b.bunnyHall) },
  ].filter((c) => c.buildings.length);
  function localCategories() {
    return directoryByCategory()
      .map((c) => ({ label: c.label, buildings: c.buildings.map((b) => ({ label: b.name, ...b })) }));
  }

  let _talkNpc = null;
  let _toneTarget = null, _toneNext = null;
  const _toneTaste = () => toneTaste(tone, engine()?.session?.npcData?.socialGroup ?? 0);
  const _toneHeard = () => { if (_toneTarget) livingTone?.(_toneTarget, _toneTaste()); };
  const sayFriends = () => {
    if (overlay || toastsCovered()) return;
    for (const f of livingTalk?.friendsMade?.() ?? []) hud.add(friendLine(f));
  };
  let _talkSeed = 0;

  function computeTier(questionType, socialGroup) {
    return reactionTier012({
      personality: playerEntity.stats?.personality != null ? liveStat(playerEntity, 'personality') : 50,
      npcSeed: _talkSeed,
      socialGroup: socialGroup ?? 0,
      questionIndex: getClassicQuestionIndex(questionType), toneIndex: tone,
      skillValue: tone === 0 ? skillValue(playerEntity, SKILLS.Etiquette)
        : tone === 2 ? skillValue(playerEntity, SKILLS.Streetwise) : 0,
      session: engine()?.session?.toneReactionForTalkSession ?? toneSession,
      rolls,
      onTally: (sk) => tallySkill(playerEntity, SKILLS[sk], 1),
    });
  }

  function tierNow() {
    const e = engine();
    if (e?.pipeline) return e.pipeline.reactionToPlayer012;
    if (lastToneIndex !== tone) {
      currentTier = computeTier(null, 0);
      lastToneIndex = tone;
    }
    return currentTier;
  }

  const toneOption = (reshow) => ({
    code: 'KeyT', label: `T: tone (${TONE_NAMES[tone]})`,
    action: () => { tone = (tone + 1) % 3; reshow(); },
  });

  function showGreeting(text, mount = showOverlay, onClosed = null) {
    mount(new ChoiceWindow({
      lines: [text],
      options: [
        { code: 'KeyW', label: 'W: where is...', action: () => openCategories(onClosed) },
        toneOption(() => showGreeting(text, showOverlay, onClosed)),
        { code: 'Escape', label: 'Esc: goodbye', action: () => {} },
        { code: 'KeyE', label: '', action: () => {} },
        { code: 'Enter', label: '', action: () => {} },
      ],
    }), onClosed);
  }

  function pagedList(lines, items, onPick, page = 0, onClosed = null) {
    const per = 8;
    const slice = items.slice(page * per, (page + 1) * per);
    const options = slice.map((it, i) => ({ code: `Digit${i + 1}`, label: `${i + 1} - ${it.label}`, action: () => onPick(it) }));
    if ((page + 1) * per < items.length) options.push({ code: 'KeyN', label: 'N: more', action: () => pagedList(lines, items, onPick, page + 1, onClosed) });
    options.push({ code: 'Escape', label: 'Esc: goodbye', action: () => {} });
    showOverlay(new ChoiceWindow({ lines, options }), onClosed);
  }

  function openCategories(onClosed = null) {
    pagedList(['Where is...'], directoryByCategory(), (cat) => {
      pagedList([cat.label], cat.buildings.map((b) => ({ label: b.name, building: b })), (it) => answerWhereIs(it.building, onClosed), 0, onClosed);
    }, 0, onClosed);
  }

  function answerWhereIs(building, onClosed = null) {
    showAnswer(answerText(building), onClosed);
  }

  function questionText(building) {
    // The first question opens with a greeting (7215 plus tone) and later ones with a follow-up (7218 plus tone).
    const asked = engine()?.pipeline?.numQuestionsAsked ?? _questionsAsked;
    const opening = randomVariant((asked === 0 ? 7215 : 7218) + tone, 'Hail to thee');
    const rp = peopleNow() ? getReactionToPlayer(peopleNow(), playerEntity) : 0;
    const npcName = (rp <= 0 ? randomVariant(7221 + tone, 'stranger') : (_talkNpc?.nameNPC || 'stranger'));
    const q = randomVariant(7225 + tone, '%1com. Where can I find %key?');
    return expandRecord(q)
      .replaceAll('%1com', expandRecord(opening).replaceAll('%n', npcName))
      .replaceAll('%key', building.name ?? building.label ?? '');
  }

  function answerText(building) {
    const a = whereIsAnswer(topics.playerPos(), building, playerEntity.stats?.personality != null ? liveStat(playerEntity, 'personality') : 50, _talkNpc?._talkSeed ?? 0, 0, { tier: tierNow() });
    const raw = randomVariant(a.textId, '%hnt');
    // The hint rolls only when the record carries %hnt, so a refusal never rolls or marks the map.
    const hint = () => {
      const h = buildingHint(rolls, !lettersOnMap(building.buildingKey));
      const text = randomVariant(h.textId, h.reveal ? '... Let me just mark %loc here on your map' : '%di of here')
        .replaceAll('%loc', building.name).replaceAll('%di', a.direction);
      if (h.reveal) discoverBuilding(`${regionNow()}:${cityName()}`, building, null, questBuildingSource);
      return text;
    };
    const names = talkMacroSource({
      fullName: (gender) => nameHelperFullName(getNameBankOfRegion(regionNow()), gender === 'female' ? GENDERS.Female : GENDERS.Male),
      bumpSeed,
    });
    return expandAnswerRecord(raw, {
      playerName: playerEntity.name ?? '', address: addressNow(),
      oath: raw.includes('%oth') ? randomPooledText(oathTextId(npcRaceNow()), '') : '',
      cityName: shownCityName(),
      hint, key: building.name,
      honorific: honorificOf(playerEntity.gender),
      race: raceDisplayName(playerEntity.race),
      femaleName: () => names.femaleName(), maleName: () => names.maleName(),
    });
  }

  function showAnswer(text, onClosed = null) {
    showOverlay(new ChoiceWindow({
      lines: [text],
      options: [
        { code: 'KeyW', label: 'W: ask another', action: () => openCategories(onClosed) },
        toneOption(() => showAnswer(text, onClosed)),
        { code: 'Escape', label: 'Esc: goodbye', action: () => {} },
        { code: 'KeyE', label: '', action: () => {} },
      ],
    }), onClosed);
  }

  function frame(dt) {
    hud.tick(dt);
    sayFriends();
    overlay?.tick?.(dt);
    if (overlay?.done) dropOverlay();
    const s = hudScale(canvas.width, canvas.height);
    hud.observe(toastsCovered());
    if (font && hudRenderEnabled()) hud.draw(renderer, canvas, font, s); else hud.hide();
    // The stack is painted, not just its top: a pushed box draws over the live window beneath it.
    if (overlay && font) {
      windows.eachPaintedBeneath((w) => w.draw(renderer, canvas, font, s));
      overlay.draw(renderer, canvas, font, s);
    } else if (overlay && !font) dropOverlay(false);
  }

  // A click is consumed whenever a pausing window is open, even one with no click handler, so it never reaches
  // pointer lock.
  function pointerdown(e) {
    if (!overlay || !talkPaused()) return false;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    const m = nativeMetrics(canvas);
    const v = pointToNative(m, px, py);
    if (v) {
      if (overlay.pointer) overlay.pointer('down', v[0], v[1], e.button ?? 0);
      else overlay.click?.(v[0], v[1], e.button === 2, e.button === 1);
    }
    if (overlay?.done) dropOverlay();
    return true;
  }

  function pointer(phase, e) {
    if (!overlay || !talkPaused()) return false;
    // The release reaches any window with a release seam, not only pointer windows, so a drag latched on the press
    // can end.
    if (!overlay.pointer && !(phase === 'up' && overlay.release)) return false;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    const v = pointToNative(nativeMetrics(canvas), px, py);
    overlay.pointer?.(phase, v ? v[0] : -1, v ? v[1] : -1, e.button ?? 0);
    if (phase === 'up') overlay.release?.();
    if (overlay?.done) dropOverlay();
    return true;
  }

  function hover(e) {
    if (!overlay?.hover) return false;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    const v = pointToNative(nativeMetrics(canvas), px, py);
    overlay.hover(v ? v[0] : -1, v ? v[1] : -1, e);
    return true;
  }

  function wheel(e) {
    if (!overlay || !talkPaused()) return false;
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    const v = pointToNative(nativeMetrics(canvas), px, py);
    // The pointer position rides the wheel notch: a window opened by key has had no mouse move to give it a point.
    overlay.wheel?.(Math.sign(e.deltaY), v ? v[0] : -1, v ? v[1] : -1);
    return true;
  }

  registerPresenter({
    mount: (win, { push }) => { if (push) return pushOverlay(win); showOverlay(win); return true; },
    hudText: (line, delayInSeconds) => { hud.add(line, delayInSeconds); return true; },
    priority: 0,
  });
  registerPresenter({ holds: (win) => windows.containsWindow(win) });
  return {
    keydown, keyup, tryActivate, tryFeed, canFeed, frame, ensureLoaded, nextMode, setMode, pickMode, showOverlay, pushOverlay, setTopics, setPorts, pointerdown, pointer, wheel, hover,
    openTalkWindow, theftAnchor,
    toneIndex: () => tone,
    computeTier,
    texts: (id) => textVariants(id),
    get factionDict() { return factions?.factionDict ?? null; },
    nameOpts,
    get buildingDirectory() { return directory; },
    lines: (id, pick = rolls) => textRsc?.variantLinesById(id, pick) ?? [],
    cityName: () => shownCityName(),
    variantTokens: (id) => textRsc?.variantTokensById(id, rolls) ?? [],
    recordTokens: (id) => textRsc?.tokensById(id) ?? [],
    showBox: (rows) => messageBox(rows.length ? rows : ['']),
    randomText: (id) => textRsc?.randomTextById(id, rolls) ?? '',
    ensureFactions: () => ensureLoaded(),
    say: (line, delayInSeconds = undefined) => hud.add(line, delayInSeconds),
    set hudMessageSink(fn) { hud.onMessage = fn; midScreenText.onMessage = fn; },
    get hudMessageSink() { return hud.onMessage; },
    set notebookSink(fn) { _notebookSink = fn; },
    get notebookSink() { return _notebookSink; },
    hudFrame: (dt, font_ = font) => {
      hud.tick(dt);
      sayFriends();
      hud.observe(toastsCovered());
      if (font_ && hudRenderEnabled()) hud.draw(renderer, canvas, font_, hudScale(canvas.width, canvas.height)); else hud.hide();
    },
    get overlayActive() { return talkPaused(); },
    get overlayDone() { return !!overlay?.done; },
    get hudCovered() { return talkPaused() && windows.hudCovered(overlay); },
    get hudHidden() { return hidesHud(overlay); },
    get font() { return font; },
    get overlay() { return overlay; },
    containsOverlay(win) { return windows.containsWindow(win); },
    // No close callbacks of the discarded windows run: the game they answer is the one a load replaces.
    discardBeneath(keep) {
      windows.keepOnly(keep, (w) => w.dispose?.());
      _suspendedCallbacks.length = 0;
    },
    closeOverlay(win = null) {
      // The identity guard is here; the empty-slot guard is dropOverlay's.
      if (win && overlay !== win) return false;
      return dropOverlay();
    },
    get mode() { return getInteractionMode(); },
    get directory() { return directory; },
    get locationName() { return shownCityName(); },
    // Probe surface: the answer a townsperson gives to "Any news?" (tools/questFerryProbe.mjs).
    _askNews: () => engine()?.pipeline?.getAnswerText({ type: LIST_ITEM_TYPE.Item, questionType: QUESTION_TYPE.News, caption: '' }) ?? null,
    _debug: () => ({
      mode: getInteractionMode(), overlay: !!overlay, people: peopleNow()?.name ?? null,
      buildings: directory.length, tone: TONE_NAMES[tone], toneSession: [...toneSession],
      native: !!overlay?.conversation, topicMode: overlay?.topicMode ?? null,
      topicCount: overlay?.topics?.length ?? null,
      overlayText: overlay?.conversation?.at(-1) ?? overlay?.lines?.[0] ?? overlay?.text ?? null,
      overlayOptions: overlay?.options?.filter((o) => o.label).map((o) => o.label) ?? null,
      overlayFlow: overlay?.flow ?? null,
      npcName: overlay?.hooks?.npcName ?? null,
      hooks: overlay?.hooks ?? null,
      overlayBox: (overlay?.boxes?.[0]?.rows ?? []).map((r) => r.text ?? r).join(' | ') || null,
      overlayRest: !!overlay?.isRestWindow,
      hud: hud.lines.map((l) => l.text),
    }),
  };
}
