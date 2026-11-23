import { fpArm, hasDaggerfallArrows } from '../combat/fpArm.js';
import { questRail, shelvedRail, unloggedRail, journalLines, questTitleOf, QUEST_URGENT_SECONDS, remainWords } from './questRail.js';
import { entryTarget, targetWords, WHERE_TEXT } from './questLens.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { drawTutorialsPane, releaseTutorialsPane } from './tutorialsPane.js';
import { noteFirstUse } from './tutorials.js';
import { drawRoleplayPane } from './rp/roleplayPane.js';   // BUNNYFALL RP tab
import { drawShotsPane, releaseShotsPane } from './shotsPane.js';
import { COMBAT_PREVIEW_PRESET } from '../combat/abilities/progress.js';
import { PLAYABLE_RACE_TEMPLATES } from '../characters/races.js';
import { COMBAT_PREVIEW_POWER, TEST_PRESETS, TEST_RIDE, TEST_SEA, TEST_LOOT } from '../characters/testRoom.js';
import { mwRaceId } from '../formats/mwNpc.js';
import { EQUIP_SLOTS, equipTableOf } from '../characters/equip.js';
import { dfWornEquipment } from '../formats/mwItemMap.js';
import { ARMOR_ENUM } from '../combat/enemyEquipment.js';
import { morrowindDataCount, morrowindDataCounted, countMorrowindArchives, assetPickerOpen, textureStoreRegistered, textureStoreSettled } from '../scenes/dataSource.js';
import { CATEGORIES, keysOf, isSettingItem, optionPath, whereIs } from './settingsMap.js';
import { GRAPHICS_PRESETS, PRESET_ROWS, PRESET_PARTS, presetNow } from '../platform/graphicsPresets.js';
import { widgetFor, blockedReason, formatValue, stepValue, COLOUR_KEYS, ENUM_LAW, enumWords } from './settingsLaw.js';
import { labelOf, helpOf, INSTEAD, TIER_TEXT } from './settingsCopy.js';
import {
  effectiveSettings, setValue, saveSettings, resetToDefaults, tierOf, DEFAULTS, defaultOf,
} from '../platform/settings.js';
import { mostRecentRestorable, restorableCards, firstRestorable, deleteSave, QUICK_SAVE_NAME, loadSlot, saveSlot } from '../saves/saveSlots.js';
import { offlineCopyOf, onlineCopyOf } from '../saves/offlineCopy.js';
import { sharedClassicMinutes } from '../net/wire.js';
import { SKY_SEGMENTS, skyClassicMinutes, wallMsForSkyMinutes } from '../net/skyLaw.js';
import {
  realmIo, realmList, realmCustoms, realmPut, realmDelete, realmUndo, realmFetch, realmRowAsSave, realmSummaryOf, realmRefusalText, takeRealmNotice,
  sweepUnsent,
} from '../saves/realmSaves.js';
const customsKit = () => import('../saves/realmCustoms.js');
/** The skin card's module once loaded, so a repaint draws the card in the same pass. */
let skinCardMod = null;
import { REALM_COPY_SAVE_NAME, realmCopyIds } from '../saves/realmCopyMark.js';
import { bringOnlineButton } from './bringOnlineButton.js';
import { summaryOf, cardFieldsOf } from '../saves/saveSummary.js';
import { createRealmLine } from '../systems/legacy/realmLine.js';
import { loadFamily } from '../systems/legacy/store.js';
import { waitingHouses, takeUpLine, houseWaitsTitle, houseWaitsLine, heirButtonLabel, newbornButtonLabel } from '../systems/legacy/waitingHouses.js';
import { legacySettings } from '../systems/legacy/settings.js';
import { mintCharacterId } from '../characters/characterId.js';
import { exportSavesZip, collectSlots, importSlots, entriesFromFiles, slotPathOf, TRANSFER_ZIP_NAME } from '../saves/saveTransfer.js';
import { appStorage, tabStorage, rescanSaves } from '../platform/appStorage.js';
import { getPref, setPref, isOpen, setOpen, PREF_DEFAULTS } from './uiPrefs.js';
import { EG_DANGER_PALETTES, EG_DANGER_PALETTE_KEYS } from './eliteGates/egAccess.js';
import { TOUCH_BUTTON_SLOTS, touchButtonSlots, nextTouchButton, touchButtonChoices } from './touchButtons.js';
import { DEFAULT_SERVER } from '../net/online.js';
import { GATE_CROWD_TIERS } from '../net/gateCrowd.js';
import { REDUCED_VISUAL_INTENSITY, visualIntensity } from '../magic/spellVisualSettings.js';
import { PEER_RANGE_TIERS, peerRangeOf } from '../net/peerRange.js';
import { YARD_RANGE_TIERS, yardRangeOf } from '../net/yardRange.js';
import { replacementCount } from '../audio/musicReplacement.js';
import { midiOutSupported, midiOutDenied, midiOutName, midiOutputs, setMidiOut, nextMidiOut, MIDI_OUT_PREF } from '../audio/midiOut.js';
import { brandMark } from './brandMark.js';
import { titleHeld } from './titleHeld.js';
import { soundReplacementCount } from '../audio/soundReplacer.js';
import { textureReplacementCount, bundleTextureCount } from '../render/textureReplacement.js';
import { attachedDfmods, DFMOD_DETAIL, dfmodMaxSize, setDfmodEnabled, unregisteredDfmods } from '../mods/dfmodTextures.js';
import { MOD_PACKS, modPackManifest } from '../systems/modPacks/modPacks.js';
import { flatReplacerCounts, setDibellanOn, DIBELLAN_PREF } from '../systems/flatReplacer/flatReplacer.js';
import { isIilMod } from '../render/improvedInteriorLighting.js';
import { isTouchDevice } from './touch.js';
import { dateFromClassicMinutes, dateString } from '../world/gameDate.js';
import { worldMinutes, skyMinutes, trustedWorldMinutes, worldSpanRealWords, ownMinutes } from '../world/worldTick.js';
import { BUILD_TAG, UPDATE } from '../buildTag.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { repaintKeepingScroll } from './domRepaint.js';
import { patchInPlace, UNIT_INPUTS } from './domPatch.js';
import { NAV_MARK } from './menuNav.js';
import { drawPixelGround } from './pixelGround.js';
import { hudLocked, setHudLocked, resetHudLayout, hudBarsSplit, setHudBarsSplit } from './hudLayout.js';
import { enhancedHudScale as hudScaleNow, HUD_SCALE_MIN, HUD_SCALE_MAX } from './enhancedHud.js';
import { mapScaleLabel, nextMapScale } from './mapScale.js';
import { playerEntity } from '../characters/playerEntity.js';
import { overlayAction, bindings, eventMeans } from './input.js';
import { bindings as liveBindings } from './input.js';
import { resetPlusPadLayout } from './plusPad.js';
import { hdGlyphSvg, hdGlyphName } from './padGlyphsHD.js';
import { padFamily as livePadFamily } from './padGlyphs.js';
import { openPlusPadBinds, plusPadLegend } from './plusPadBinds.js';
import { plusBindsOpen, resetPlusDpad } from './plusPad.js';
import { peerBindBusy } from './peerMenuBindCard.js';
import { modKeyRows } from './controlsConfig.js';
import { MOD_SETTINGS, modSetting, setModSetting, onlineModSetting, isIntKey, isFloatKey, isChoiceKey, isTextKey, isTupleKey } from '../mods/modSettings.js';
import { keyCodeForDomCode, KEYCODE_NONE } from './keyCodes.js';
import { isOnlinePage, onlineForcedPref, onlineForcedModSetting, onlineForcedSetting, onlineWholeModKey, ONLINE_ROOM_MOD_KEYS } from '../platform/onlineLane.js';
import { onlineSyncPlan, applyOnlineSync, lastOnlineSync, undoOnlineSync } from '../platform/onlineSync.js';
import { CREDITS, translationCredits } from './credits.js';
import { ownerUpdateMark } from './ownerUpdate.js';
import { skinMark } from './skinsMenu.js';
import { PACK_LAYOUTS, packLayout, setPackLayout } from './packLayout.js';
import { buildTavernHome } from './tavernFrontDoor.js';
import { tavernPaperdoll } from './tavernPaperdoll.js';
import { SUPPORT_ASKS } from './supportAsks.js';
import { t, tIn, currentLocale, localeInfo, localeTable, availableLocales, BASE_LOCALE, localizedText, formatText } from './textManager.js';
import { localeForBrowser, catalogLocale } from './localeCatalog.js';
import { paneControls, discardControlsStaging, captureArmed, controlsPromptOpen, dismissControlsPrompt } from './enhancedControls.js';
import { OVERHAUL_PANELS, currentOption } from '../mods/overhauls.js';
import { setVeAddon } from '../mods/vanillaEnhanced.js';
import { installVanillaEnhancedPack } from '../mods/vanillaEnhancedPack.js';
import { PLUS_THEMES } from './enhancedFrame.js';
import { activeTheme, activeThemeId } from './theme/themeManager.js';
import { themePicker } from './theme/themePicker.js';
import { toast } from './kit/kit.js';
import { plusTheme, setPlusTheme } from './enhancedPlusStyle.js';
import { plusCursorOn, setPlusCursor } from './plusCursor.js';
import { CHAT_LANGS } from '../net/wire.js';
import { TEXT_FONTS, textFont, textFontChoice, textFontSystem, setTextFont, setTextFontSystem, cleanFamily, canListFonts, installedFamilies, fontMatches } from './textFont.js';
import { CHAT_FONT_SAME, CHAT_TEXT_SIZES, chatFont, chatTextSize } from './chatLook.js';
import { CHAT_BOX_CUSTOM, chatBoxPreset, setChatBoxPreset, resetChatBox } from './chatPlace.js';
import { GRIMOIRE_PAGES, GRIMOIRE_BACKDROPS, GRIMOIRE_VITALS, GRIMOIRE_SPELLBOOKS, GRIMOIRE_DIALS, GRIMOIRE_TEXTS, GRIMOIRE_COMPASSES, grimoireText, grimoireCompass, setGrimoireText, setGrimoireCompass, grimoirePages, grimoireBackdrop, grimoireVitals, grimoireSpellbook, grimoireDial, setGrimoirePages, setGrimoireBackdrop, setGrimoireVitals, setGrimoireSpellbook, setGrimoireDial, isDressMark } from './grimoireDress.js';
import { UI_PACKS, packUrl } from './uiPack.js';
import { FEATURES, KINDS, KIND_ORDER, featureForControl, resolveControl, modModules, modDials, featureSearchText } from '../mods/features.js';
import '../world/landView.js';
import '../world/outdoors.js';
import '../mods/featureLanes.js';
import { AccountFlow } from './accountFlow.js';
import { accountCard } from './enhancedAccount.js';
import { saveTile, cloudStateOf, saveFromCard, newerBackup } from './saveTile.js';
import { loadFace } from './facePortrait.js';
import { timersMark, timersWindow, anchorBeside } from './enhancedTimers.js';
import { postMark, postWindow, watchPostMark, anchorPost } from './enhancedPost.js';
import { seasonMark, seasonWindow, seasonSource, anchorSeason } from './enhancedSeason.js';
import { profileBadge, portraitSave, liveCharacter, characterLine } from './profileBadge.js';
import { profileIconNode } from './profileIcons.js';
import { ownIcon } from '../characters/ownGlyphs.js';
import { cloudIo, cloudList, pushSlot, pullSlot, removeCloudSlot, cloudOnly, slotKeyOf, cloudRefusalText } from '../saves/cloudSaves.js';
import { serviceBase, storedSession } from '../net/accountClient.js';

// The pause window's pages load with the first pause window (enhancedPauseTabs.js); the boot menu draws none of them.
const none = () => {};
const no = () => false;
let pauseTabsLoaded = false;
let workstationOpen = no;
let statsHunt = none, dressStanding = none;
let qlObjectivesBlock = none, qlOfferDetail = none, offerRowWords = none, qlLineDetail = none, lineStateWords = none;
let qlLadderDetail = none, lineStepOf = none, TITLE_TEXT = null, filedOutcome = none, questTracker = none, followOn = none;
let trackButton = none, boonStatRows = none, sheetModel = none, resetProfPages = none, profActUnderWay = no, setDownProfAct = none;
let drawCraftTab = none, resetCraftTab = none, setCraftSection = none, craftPageAt = no, craftTabShown = no, craftWorkshopBusy = no;
let setDownCraftWorkshop = none, boundKeyName = none, vendorPageShown = no, VENDOR_PAGE_SECTIONS = [], drawVendorPage = none, REVENANT_PAGE_SECTIONS = [];
let revenantPageShown = no, drawRevenantsPage = none, COMPANION_PAGE_SECTIONS = [], companionPageShown = no, drawCompanionsPage = none, resetCompanionRoster = none;
let STABLE_PAGE_SECTIONS = [], stablePageShown = no, drawStablePage = none, resetHoldingsPages = none, holdingsProvider = none, FAMILY_PAGE_SECTIONS = [];
let drawTreePage = none, drawHousePage = none, drawHallPage = none, drawGuidePage = none, resetFamilyPages = none, disarmFamilyPages = none;
let sheetHouse = none, familyTabShown = no, FLEET_PAGE_SECTIONS = [], fleetPageShown = no, drawFleetPage = none, resetFleetPage = none;
let CAMPS_PAGE_SECTIONS = [], campsPageShown = no, drawCampsPage = none, CAPTAIN_PAGE_SECTIONS = [], captainPageShown = no, drawCaptainPage = none;
let drawGrowthTab = none, resetGrowthTab = none, releaseGrowthTab = none, growthBack = no, growthAsks = no, growthPageAt = no;
let setGrowthSection = none, growthDue = no, stageLive = no, COLLECTION_PAGE_SECTIONS = [], COLLECTION_PARTS = [], collectionsPageShown = no;
let drawCollectionsPage = none, resetCollectionsPage = none, disarmCollectionsPage = none, setCollectionsPart = none, rereadCollectionsAccount = none, swornBodyOf = none;
let enemyDisplayName = none, affiliations = none, ROLL_GAIN_DAY_MAX = null, legalRepOf = none, banishmentLeft = none, banishmentDaysLeft = none;
let KNOWN_CRIMINAL_BELOW = null, pardonPrice = none, challengeFine = none, legalStandingWord = none, REGION_NAMES = null, standingGroups = none;
let wayBackQuestLine = none, activeMemberships = none, guildOfFaction = none, resolveVariantGuild = none, SKILLS = null, SKILL_NAMES = null;
let isBountyQuestId = none, abandonBountyQuest = none, shareBountyQuest = none, bountyQuestShareable = none, isHuntQuestId = none, abandonHuntQuest = none;
let liveBundles = none, canEndBundle = none, endBundle = none, maxRoundsRemaining = none;
/** Loads the pause window's pages once; the pause doors await it before they mount. */
export async function ensurePauseTabs() {
  if (pauseTabsLoaded) return;
  const mod = await import('./enhancedPauseTabs.js');
  ({ workstationOpen, statsHunt, dressStanding, qlObjectivesBlock, qlOfferDetail, offerRowWords, qlLineDetail, lineStateWords, qlLadderDetail, lineStepOf, TITLE_TEXT, filedOutcome, questTracker, followOn, trackButton, boonStatRows, sheetModel, resetProfPages, profActUnderWay, setDownProfAct, drawCraftTab, resetCraftTab, setCraftSection, craftPageAt, craftTabShown, craftWorkshopBusy, setDownCraftWorkshop, boundKeyName, vendorPageShown, VENDOR_PAGE_SECTIONS, drawVendorPage, REVENANT_PAGE_SECTIONS, revenantPageShown, drawRevenantsPage, COMPANION_PAGE_SECTIONS, companionPageShown, drawCompanionsPage, resetCompanionRoster, STABLE_PAGE_SECTIONS, stablePageShown, drawStablePage, resetHoldingsPages, holdingsProvider, FAMILY_PAGE_SECTIONS, drawTreePage, drawHousePage, drawHallPage, drawGuidePage, resetFamilyPages, disarmFamilyPages, sheetHouse, familyTabShown, FLEET_PAGE_SECTIONS, fleetPageShown, drawFleetPage, resetFleetPage, CAMPS_PAGE_SECTIONS, campsPageShown, drawCampsPage, CAPTAIN_PAGE_SECTIONS, captainPageShown, drawCaptainPage, drawGrowthTab, resetGrowthTab, releaseGrowthTab, growthBack, growthAsks, growthPageAt, setGrowthSection, growthDue, stageLive, COLLECTION_PAGE_SECTIONS, COLLECTION_PARTS, collectionsPageShown, drawCollectionsPage, resetCollectionsPage, disarmCollectionsPage, setCollectionsPart, rereadCollectionsAccount, swornBodyOf, enemyDisplayName, affiliations, ROLL_GAIN_DAY_MAX, legalRepOf, banishmentLeft, banishmentDaysLeft, KNOWN_CRIMINAL_BELOW, pardonPrice, challengeFine, legalStandingWord, REGION_NAMES, standingGroups, wayBackQuestLine, activeMemberships, guildOfFaction, resolveVariantGuild, SKILLS, SKILL_NAMES, isBountyQuestId, abandonBountyQuest, shareBountyQuest, bountyQuestShareable, isHuntQuestId, abandonHuntQuest, liveBundles, canEndBundle, endBundle, maxRoundsRemaining } = mod);
  pauseTabsLoaded = true;
}

const SECTIONS_BOOT = ['Online', 'Continue', 'New Game', 'Load Game', 'Test Room', 'Settings', 'Overhauls', 'Tutorials', 'Screenshots', 'About'];
const SECTIONS_PAUSE = ['Resume', 'Save Game', 'Load Game', 'Settings', 'Overhauls', 'Tutorials', 'Screenshots', 'About', 'Exit'];

const idOf = (label) => label.toLowerCase().split(' ')[0];

export const HOME_OFFLINE = Object.freeze(['Continue', 'New Game', 'Load Game', 'Test Room']);
export const HOME_LINKS = Object.freeze(['Settings', 'Overhauls']);
export const offlineSection = (id) => HOME_OFFLINE.some((l) => idOf(l) === id);

const RAIL_TEXT = Object.freeze({
  continue: () => t('menu.rail.continue', 'Continue'),
  new: () => t('menu.rail.new', 'New Game'),
  load: () => t('menu.rail.load', 'Load Game'),
  online: () => t('menu.rail.online', 'Online'),
  test: () => t('menu.rail.test', 'Test Room'),
  settings: () => t('menu.rail.settings', 'Settings'),
  features: () => t('menu.rail.features', 'Features'),
  overhauls: () => t('menu.rail.overhauls', 'Overhauls'),
  tutorials: () => t('menu.rail.tutorials', 'Tutorials'),
  screenshots: () => t('menu.rail.screenshots', 'Screenshots'),
  about: () => t('menu.rail.about', 'About'),
  begin: () => t('menu.rail.begin', 'Begin'),
  resume: () => t('menu.rail.resume', 'Resume'),
  save: () => t('menu.rail.save', 'Save Game'),
  exit: () => t('menu.rail.exit', 'Exit'),
});
const railLabel = (label) => RAIL_TEXT[idOf(label)]?.() ?? label;

const RAIL_ACTS = Object.freeze({ resume: 'resume' });

let section = 'continue';
let category = CATEGORIES[0].id;
let pickedKey = null;
let sheetOpen = false;
let app = null;
let onAction = () => {};
let mode = 'boot';
let sections = SECTIONS_BOOT;
let hooks = {};
let homeLevel = 'top';
function focusDoor(id) {
  globalThis.requestAnimationFrame?.(() => (app?.querySelector?.(`.px-menu .door-${id}, .td-menu .door-${id}`) ?? app?.querySelector?.('.px-menu .doorbtn, .td-menu .td-door'))?.focus?.());
}
let keyHandler = null;
let accountOpen = false;
let timersOpen = false;
let timersView = null;
let timersAnchor = null;
let timersFocusBack = false;
let timersFocusIn = false;
const stopTimers = () => { timersView?.stop(); timersView = null; timersAnchor?.(); timersAnchor = null; };
const timersDoor = (fn) => {
  if (pauseTab === 'growth' && growthAsks()) { timersOpen = false; timersFocusBack = true; render(); return; }
  handoff(fn, (r) => !!r);
};
function handoff(fn, opened = (r) => r !== false) {
  // The handler is read first because the handoff unmounts the face, which empties onAction.
  const act = onAction;
  onAction('handoff');
  const r = fn();
  if (!opened(r)) act('resume');
  return r;
}
let postOpen = false;
let postView = null;
let postWatch = null;
let postAnchor = null;
let postFocusBack = false;
let postKeep = {};
const stopPost = () => { postView?.stop(); postView = null; postWatch?.(); postWatch = null; postAnchor?.(); postAnchor = null; };
function postEnvelope(home, glass) {
  if (!hooks.post?.()) return null;
  const envelope = postMark(document, { open: postOpen, count: hooks.post()?.waiting ?? 0, onOpen: () => { postOpen = true; render(); } });
  home.append(envelope);
  postAnchor = anchorPost(envelope, glass, home.querySelector?.('.px-profile'), home);
  postWatch = watchPostMark(envelope, () => hooks.post?.() ?? null);
  if (postFocusBack && !postOpen) { postFocusBack = false; globalThis.requestAnimationFrame?.(() => envelope.focus?.()); }
  return envelope;
}
let seasonOpen = false;
let seasonView = null;
let seasonAnchor = null;
let seasonFocusBack = false;
let seasonFocusIn = false;
const stopSeason = () => { seasonView?.stop(); seasonView = null; seasonAnchor?.(); seasonAnchor = null; };
const closeSeason = () => { seasonOpen = false; seasonFocusBack = true; render(); };
const seasonDoor = (fn) => { if (pauseTab === 'growth' && growthAsks()) { closeSeason(); return; } timersDoor(fn); };
function seasonLaurel(home, chain) {
  if (!hooks.timers?.()) return null;
  const laurel = seasonMark(document, { open: seasonOpen, onOpen: () => { seasonOpen = true; seasonFocusIn = true; render(); } });
  home.append(laurel);
  seasonAnchor = anchorSeason(laurel, chain, home.querySelector?.('.px-profile'), home);
  if (seasonFocusBack && !seasonOpen) { seasonFocusBack = false; globalThis.requestAnimationFrame?.(() => laurel.focus?.()); }
  return laurel;
}
let accountOffered = false;
let cloudCards = null;
let cloudAsked = false;
let cloudBusy = null;
let cloudWhy = null;
let cloudArm = null;
let lockHandler = null;
let resizeHandler = null;
let textKeyCapture = null;
let groundTimer = null;
let questTimer = null;
let pauseTab = 'system';
let questSel = null;
let bountyAbandonArmed = null;
let journalCleanArmed = null;
let questShowHidden = false;
let questReveal = false;
let questShelfSaid = null;
let statsSec = 'character';
let famSec = 'tree';
let holdSec = 'stable';
let statsAllSkills = false;
let sysSec = 'save';

const el = (t, cls, txt) => {
  const n = document.createElement(t);
  if (cls) n.className = cls;
  if (txt != null) n.textContent = txt;
  return n;
};
/** @param {any} n @param {string} inputs */
const unitOf = (n, inputs) => { n[UNIT_INPUTS] = inputs; return n; };

let _pickedSaveKey = null;
let _pickedSaveName = null;
let _saveNameDraft = '';
export function skyDayWords(nowMs = Date.now(), localTime = (ms) => new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }),
  localMinute = (ms) => { const d = new Date(ms); return d.getMinutes() + d.getSeconds() / 60; }) {
  const turn = SKY_SEGMENTS[SKY_SEGMENTS.length - 1].fromMs;
  const midnight = wallMsForSkyMinutes(Math.ceil(skyClassicMinutes(turn) / 1440) * 1440);
  const m0 = ((localMinute(midnight) % 60) + 60) % 60;
  const at = (m) => { const v = ((m % 60) + 60) % 60; return `:${String(Math.floor(v)).padStart(2, '0')}${v % 1 ? ':30' : ''}`; };
  const day = { onHour: m0 === 0 ? 'yes' : 'no', midnight: at(m0), dusk: at(m0 + 45) };
  return nowMs >= turn
    ? t('menu.online.skyDay', 'A day in the world lasts one real hour. {onHour, select, yes {Midnight falls on the hour} other {Midnight falls at {midnight}}}, and dusk at {dusk}.', day)
    : t('menu.online.skyDayUntil', 'A day in the world lasts two real hours until {turn}, then one hour. {onHour, select, yes {Midnight falls on the hour} other {Midnight falls at {midnight}}}, and dusk at {dusk}.', { ...day, turn: localTime(turn) });
}

export function takePickedSaveKey() { const k = _pickedSaveKey; _pickedSaveKey = null; return k; }
let _pickedRealmId = null;
export function takePickedRealmId() { const id = _pickedRealmId; _pickedRealmId = null; return id; }
let _pickedRealmRestore = false;
export function takePickedRealmRestore() { const r = _pickedRealmRestore; _pickedRealmRestore = false; return r; }
let _pickedLegacyBirth = null;
export function takePickedLegacyBirth() { const b = _pickedLegacyBirth; _pickedLegacyBirth = null; return b; }
let realmRows = null;
let realmAsked = false;
let realmMax = 0;
let realmWords = [];
let realmBusy = false;
let realmLineIds = null;
let realmLinesAsked = false;
export function takePickedSaveName() { const n = _pickedSaveName; _pickedSaveName = null; return n; }

function saveOf(entry) {
  const f = cardFieldsOf(entry.summary ?? summaryOf(entry.snap));
  const date = Number.isFinite(f.classicMinutes) ? dateFromClassicMinutes(f.classicMinutes) : null;
  return {
    key: entry.key,
    saveName: entry.info?.saveName ?? QUICK_SAVE_NAME,
    characterName: entry.info?.characterName ?? f.name ?? '',
    characterId: entry.info?.characterId ?? null,
    dateAndTime: entry.info?.dateAndTime ?? null,
    name: f.name || t('menu.save.unnamed', 'Unnamed'),
    race: f.race,
    gender: f.gender,
    faceIndex: f.faceIndex,
    career: f.career,
    level: f.level,
    health: f.health, maxHealth: f.maxHealth,
    gold: f.gold,
    when: date ? dateString(date) : null,
    hour: date ? `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}` : null,
    chargenDone: f.chargenDone,
    testRoom: f.testRoom,
    realmCopy: f.realmCopy,
  };
}

function savedGames() {
  rescanSaves();
  try { return restorableCards().map(saveOf); } catch { return []; }
}

export function newestPortraitSave(storage) {
  try {
    const hit = firstRestorable((entry) => portraitSave([saveOf(entry)]) !== null, storage);
    return hit ? saveOf(hit) : null;
  } catch { return null; }
}

const cloudKeyOf = (save) => slotKeyOf(save);

function ensureCloud() {
  if (cloudAsked) return;
  cloudAsked = true;
  const io = cloudIo({ fetch: (...a) => globalThis.fetch(...a), storage: appStorage() });
  if (!io) return;
  cloudList(io).then((r) => {
    if (!r.ok) return;
    cloudCards = r.saves;
    if (cloudWhy?.error === 'stale') cloudWhy = null;
    render();
  }).catch(() => {});
}

function cloudFor(save, { restore = false } = {}) {
  const slot = cloudKeyOf(save);
  const card = (cloudCards ?? []).find((c) => slotKeyOf(c) === slot) ?? null;
  const state = cloudStateOf({
    signedIn: !!cloudIo({ fetch: () => {}, storage: appStorage() }),
    characterId: save.characterId,
    card,
    busy: cloudBusy === slot,
    error: cloudWhy?.slot === slot && (cloudWhy.act !== 'restore' || cloudWhy.key === save.key) ? cloudWhy.error : null,
    nowS: Math.floor(Date.now() / 1000),
    localTime: save.dateAndTime,
  });
  const why = state.error ? cloudRefusalText(state.error) : null;
  const line = { state: state.state, when: state.when, why, actions: [] };
  switch (state.state) {
    case 'off': case 'busy': case 'wait': break;
    case 'bad': {
      const act = cloudWhy?.slot === slot ? cloudWhy.act : 'push';
      if (act === 'restore') {
        if (restore && newerBackup(card, save.dateAndTime)) line.actions.push({ label: t('menu.cloud.tryAgain', 'Try again'), onClick: () => restoreBackup(save, card) });
      } else if (act === 'delete') line.actions.push({ label: t('menu.cloud.tryAgain', 'Try again'), onClick: () => removeBackup(save) });
      else if (newerBackup(card, save.dateAndTime)) line.actions.push(guardedPush(save, t('menu.cloud.tryAgain', 'Try again')));
      else line.actions.push({ label: t('menu.cloud.tryAgain', 'Try again'), onClick: () => backUp(save) });
      break;
    }
    case 'saved':
      line.actions.push({ label: t('menu.cloud.backUpAgain', 'Back up again'), onClick: () => backUp(save) });
      line.actions.push(cloudArm === slot
        ? { label: t('menu.cloud.deleteBackupAsk', 'Delete backup?'), primary: true, onClick: () => removeBackup(save) }
        : { label: t('menu.cloud.deleteBackup', 'Delete backup'), onClick: () => { cloudArm = slot; render(); } });
      break;
    case 'newer':
      if (restore) {
        line.actions.push(cloudArm === `restore|${save.key}`
          ? { label: t('menu.cloud.replaceWithBackup', 'Replace with backup?'), primary: true, onClick: () => restoreBackup(save, card) }
          : { label: t('menu.cloud.restoreBackup', 'Restore backup'), primary: true, onClick: () => { cloudArm = `restore|${save.key}`; render(); } });
      }
      line.actions.push(guardedPush(save, t('menu.cloud.backUpAgain', 'Back up again')));
      break;
    default:
      line.actions.push({ label: t('menu.cloud.backUp', 'Back up'), onClick: () => backUp(save) });
  }
  return line;
}

function guardedPush(save, label) {
  return cloudArm === `push|${save.key}`
    ? { label: t('menu.cloud.replaceNewer', 'Replace newer backup?'), onClick: () => { cloudArm = null; backUp(save); } }
    : { label, onClick: () => { cloudArm = `push|${save.key}`; render(); } };
}

function backUp(save) {
  runCloud(save, (io) => pushSlot(io, appStorage(), save.key), 'push');
}

function removeBackup(save) {
  cloudArm = null;
  runCloud(save, (io) => removeCloudSlot(io, { characterId: save.characterId, saveName: save.saveName }), 'delete');
}

function restoreBackup(save, card) {
  cloudArm = null;
  const replaces = { key: save.key, gameTime: save.dateAndTime?.gameTime, realTime: save.dateAndTime?.realTime };
  runCloud(save, (io) => pullSlot(io, appStorage(), card, { replaces }), 'restore');
}

function download(card) {
  runCloud(card, (io) => pullSlot(io, appStorage(), card), 'download');
}

function cloudForCard(card) {
  const slot = slotKeyOf(card);
  const state = cloudStateOf({
    signedIn: true,
    card,
    local: false,
    busy: cloudBusy === slot,
    error: cloudWhy?.slot === slot ? cloudWhy.error : null,
    nowS: Math.floor(Date.now() / 1000),
  });
  const line = { state: state.state, when: state.when, why: state.error ? cloudRefusalText(state.error) : null, actions: [] };
  if (state.state === 'only') {
    line.actions.push(cloudArm === slot
      ? { label: t('menu.cloud.deleteBackupAsk', 'Delete backup?'), primary: true, onClick: () => removeBackup(card) }
      : { label: t('menu.cloud.deleteBackup', 'Delete backup'), onClick: () => { cloudArm = slot; render(); } });
  }
  return line;
}

function runCloud(save, call, act = 'push') {
  const io = cloudIo({ fetch: (...a) => globalThis.fetch(...a), storage: appStorage() });
  if (!io) return;
  const slot = cloudKeyOf(save);
  cloudBusy = slot;
  cloudWhy = null;
  render();
  call(io).then((r) => {
    cloudBusy = null;
    if (r.ok || r.error === 'stale') { cloudAsked = false; ensureCloud(); }
    if (!r.ok) cloudWhy = { slot, key: save?.key, error: r.error, act };
    render();
  }).catch(() => { cloudBusy = null; render(); });
}

function tileOf(save, { actions, current = false, restore = false }) {
  return saveTile(document, save, {
    actions,
    cloud: cloudFor(save, { restore }),
    face: faceOf(save),
    current,
  });
}

/** Faces drawn this visit, by who they show: a repaint hands the same canvas back to the new tile. */
const faceKeep = new Map();
function faceOf(save) {
  const id = `${save.key}|${save.race}|${save.gender}|${save.faceIndex}`;
  const kept = faceKeep.get(id);
  if (kept && !kept.isConnected) return Promise.resolve(kept);
  return loadFace(save, { scale: 2, copy: true }).then((canvas) => { if (canvas) faceKeep.set(id, canvas); return canvas; });
}

function tileGrid(saves, forSave) {
  ensureCloud();
  const grid = el('div', 'svgrid');
  for (const save of saves) grid.append(tileOf(save, forSave(save)));
  return grid;
}

function cloudOnlyGrid(saves) {
  const cards = cloudOnly(cloudCards, saves);
  if (!cards.length) return null;
  const box = el('div', 'svcloudonly');
  box.append(el('h4', null, t('menu.cloud.onlyInBackup', '{n, plural, =1 {One save is only in your backup} other {# saves are only in your backup}}', { n: cards.length })));
  box.append(el('p', 'meta', t('menu.cloud.downloadHint', 'Download one to bring it back to this device.')));
  const grid = el('div', 'svgrid');
  for (const card of cards) {
    grid.append(saveTile(document, saveFromCard(card, dateFromClassicMinutes, dateString), {
      cloud: cloudForCard(card),
      actions: [{
        label: t('menu.cloud.download', 'Download'),
        primary: true,
        disabled: cloudBusy === slotKeyOf(card),
        onClick: () => download(card),
      }],
    }));
  }
  box.append(grid);
  return box;
}

function savedGame() {
  let entry = null;
  try { entry = mostRecentRestorable(); } catch { entry = null; }
  if (!entry) return null;
  const snap = entry.snap;
  const date = Number.isFinite(snap.classicMinutes) ? dateFromClassicMinutes(snap.classicMinutes) : null;
  return {
    key: entry.key,
    name: snap.name || t('menu.save.unnamed', 'Unnamed'),
    career: snap.career?.name ?? null,
    level: snap.level ?? null,
    health: snap.health, maxHealth: snap.maxHealth,
    gold: snap.goldPieces ?? null,
    when: date ? dateString(date) : null,
    hour: date ? `${String(date.hour).padStart(2, '0')}:${String(date.minute).padStart(2, '0')}` : null,
    chargenDone: snap.chargenDone !== false,
  };
}

const saveLine = (save) => [save.career, save.level ? t('menu.save.level', 'level {level}', { level: save.level }) : null,
  save.when, save.hour].filter(Boolean).join(' · ');

const saveStats = (save) => [
  [localizedText('health', 'Health'), save.maxHealth ? `${save.health} / ${save.maxHealth}` : save.health],
  [t('menu.save.gold', 'Gold'), save.gold != null ? save.gold.toLocaleString() : null],
];

function stats(pairs) {
  const dl = el('dl', 'stats');
  for (const [k, v] of pairs) {
    if (v == null) continue;
    dl.append(el('dt', null, k), el('dd', null, String(v)));
  }
  return dl;
}

function acts(list) {
  const wrap = el('div', 'acts');
  for (const a of list) {
    const b = el('button', a.primary ? 'act primary' : 'act', a.label);
    if (a.disabled) b.disabled = true;
    if (a.onClick) b.onclick = a.onClick;
    wrap.append(b);
  }
  return wrap;
}

function empty(title, line = null) {
  const e = el('div', 'empty');
  e.append(el('h3', null, title));
  if (line) e.append(el('p', null, line));
  return e;
}

let confirming = null;

function confirmCard() {
  const c = el('div', 'card');
  c.append(el('h3', null, confirming.title));
  c.append(el('p', 'meta', confirming.body));
  c.append(acts([
    { label: confirming.label, primary: true, onClick: () => { const f = confirming.onYes; answered(); f(); render(); } },
    { label: localizedText('cancel', 'Cancel'), onClick: () => { answered(); render(); } },
  ]));
  return c;
}

let askOpenedSheet = false;
const ask = (title, body, label, onYes) => { confirming = { title, body, label, onYes }; askOpenedSheet = !sheetOpen; sheetOpen = true; render(); };
function answered() { confirming = null; if (askOpenedSheet) sheetOpen = false; askOpenedSheet = false; }

const head = (title) => {
  const h = el('div', 'head');
  h.append(el('h2', null, title));
  return h;
};

function paneContinue(body) {
  const save = savedGame();
  if (!save) {
    body.append(empty(t('menu.continue.none', 'No game in progress'), t('menu.continue.noneHint', 'Quicksave with F9 and it shows up here.')));
    body.append(acts([{ label: t('menu.continue.startNew', 'Start a new game'), primary: true, onClick: () => go('new') }]));
    return;
  }
  const c = el('div', 'card');
  c.append(el('h3', null, save.name));
  c.append(el('p', 'meta', saveLine(save)));
  c.append(stats(saveStats(save)));
  c.append(acts([{ label: t('menu.continue.play', 'Continue'), primary: true, onClick: () => onAction('continue') }]));
  body.append(c);
}

function paneNew(body) {
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.new.title', 'New character')));
  c.append(el('p', 'meta', t('menu.new.blurb', 'Choose your race, class, biography, face, and skills.')));
  c.append(acts([{ label: t('menu.act.begin', 'Begin'), primary: true, onClick: () => onAction('new') }]));
  body.append(c);

  const opts = el('div', 'card');
  opts.append(el('h3', null, t('menu.new.wake', 'Starting location')));
  // The start's map square (Startup/StartCellX, StartCellY) is numbers on the world map: it stays under Settings.
  put(opts, settingRow('Startup/StartInDungeon', { compact: true }));
  body.append(opts);
}

function paneBegin(body) {
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.begin.title', 'Classic')));
  c.append(el('p', 'meta', t('menu.begin.blurb', 'The classic start: the original game’s title, intro, and menu (Load Game, Start New Game, Exit).')));
  c.append(acts([{ label: t('menu.act.begin', 'Begin'), primary: true, onClick: () => onAction('begin') }]));
  body.append(c);
}

function combatPreviewControls(preset) {
  const controls = el('div', 'row');
  const makeSelect = (label, options, selected) => {
    const field = el('label', 'row-main');
    const select = el('select', 'act');
    for (const [value, text] of options) {
      const option = el('option', '', text);
      option.value = value;
      select.append(option);
    }
    select.value = selected;
    field.append(el('span', 'row-name', label), select);
    controls.append(field);
    return select;
  };
  const race = makeSelect(t('menu.test.race', 'Race'),
    PLAYABLE_RACE_TEMPLATES.map(({ key, name }) => [key, name]), preset.race);
  const powerLabels = {
    '1': t('menu.test.allAtOne', 'All at 1'),
    '50': t('menu.test.allAtFifty', 'All at 50'),
    max: t('menu.test.maxCharacter', 'Max Character'),
  };
  const power = makeSelect(t('menu.test.startingPower', 'Starting power'),
    COMBAT_PREVIEW_POWER.map(value => [value, powerLabels[value]]), 'max');
  return [controls, acts([{
    label: t('menu.test.startCombatPreview', 'Start Combat Preview'),
    primary: true,
    onClick: () => onAction(`test:${preset.id}:${race.value}:${power.value}`),
  }])];
}

function paneTest(body) {
  const intro = el('div', 'card');
  intro.append(el('h3', null, t('menu.test.title', 'The test room')));
  intro.append(el('p', 'meta', t('menu.test.blurb',
    'Load a ready-made character carrying every weapon, armor material, and shield, plus spare clothes, without affecting your saves. Equip gear to preview it in your hands, on the paperdoll, or on the Morrowind body, and scroll to switch views.')));
  body.append(intro);
  for (const p of TEST_PRESETS) {
    const c = el('div', 'card');
    c.append(el('h3', null, p.label));
    c.append(el('p', 'meta', p.blurb));
    if (p.id === COMBAT_PREVIEW_PRESET) c.append(...combatPreviewControls(p));
    else c.append(acts([{ label: t('menu.test.enterAs', 'Enter as the {preset}', { preset: p.label }), primary: true, onClick: () => onAction(`test:${p.id}`) }]));
    body.append(c);
  }
  const ride = el('div', 'card');
  ride.append(el('h3', null, TEST_RIDE.label));
  ride.append(el('p', 'meta', TEST_RIDE.blurb));
  ride.append(acts([{ label: t('menu.test.rideOut', 'Ride out'), primary: true, onClick: () => onAction(`test:${TEST_RIDE.id}`) }]));
  body.append(ride);
  const sea = el('div', 'card');
  sea.append(el('h3', null, TEST_SEA.label));
  sea.append(el('p', 'meta', TEST_SEA.blurb));
  sea.append(acts([{ label: t('menu.test.setSail', 'Set sail'), primary: true, onClick: () => onAction(`test:${TEST_SEA.id}`) }]));
  body.append(sea);
  const loot = el('div', 'card');
  loot.append(el('h3', null, TEST_LOOT.label));
  loot.append(el('p', 'meta', TEST_LOOT.blurb));
  loot.append(acts([{ label: t('menu.test.enterLadder', 'Enter with the ladder'), primary: true, onClick: () => onAction(`test:${TEST_LOOT.id}`) }]));
  body.append(loot);
  const outdoors = el('div', 'card');
  outdoors.append(el('h3', null, t('menu.test.outdoors', 'The outdoors')));
  outdoors.append(outdoorsTestRow());
  body.append(outdoors);
}

let acctFlow = null;
let acctPaint = null;
let acctOff = null;
// A close is refused while recovery codes show or a press is out, since either could hide new codes unseen.
const accountMayClose = () => !acctFlow || (acctFlow.stage !== 'code' && !acctFlow.busy);
function closeAccount() {
  if (!accountMayClose()) return;
  accountOpen = false;
  acctFlow = null;
  acctOff?.(); acctOff = null;
  acctPaint = null;
  rereadCollectionsAccount();
  render();
}
const newAccountFlow = (onChange) => AccountFlow({ io: { fetch: (...a) => globalThis.fetch(...a), base: serviceBase(appStorage()) }, storage: appStorage(), onChange });
function accountBody() {
  const host = el('div', 'acctmount');
  // The flow lives as long as the window, because a repaint that rebuilt it would drop shown recovery codes.
  const fresh = !acctFlow;
  if (fresh) acctFlow = newAccountFlow(() => acctPaint?.());
  const save = profileCharacter();
  const card = accountCard(document, acctFlow, {
    onClose: closeAccount,
    face: save ? loadFace(save, { scale: 2, copy: true }) : null,
    character: save ? `Playing ${characterLine(save)}` : null,
  });
  acctPaint = card.paint;
  acctOff?.(); acctOff = card.off ?? null;
  host.append(card.root);
  if (fresh) Promise.resolve(acctFlow.start()).catch(() => {});
  return host;
}

const signedIn = () => !!storedSession(appStorage());

function profileCharacter() {
  return mode === 'pause' ? liveCharacter(playerEntity) : newestPortraitSave();
}

function portraitOf(save) {
  const icon = ownIcon(appStorage());
  if (icon) return Promise.resolve(profileIconNode(document, icon));
  return save ? loadFace(save, { scale: 2, copy: true }) : null;
}

function profileMark() {
  const who = storedSession(appStorage());
  const save = profileCharacter();
  return profileBadge(document, {
    session: who,
    save,
    face: portraitOf(save),
    onOpen: () => { accountOpen = true; render(); },
  });
}

function supportMarks() {
  const nav = el('nav', 'px-support');
  nav.setAttribute('aria-label', t('menu.support.navLabel', 'Support'));
  for (const ask of SUPPORT_ASKS) {
    const a = el('a', `px-supportlink px-support-${ask.id}`);
    a.href = ask.url; a.target = '_blank'; a.rel = 'noopener';
    a.title = ask.label;
    a.setAttribute('aria-label', ask.label);
    const mark = el('i', `supmark supmark-${ask.id}`);
    mark.setAttribute('aria-hidden', 'true');
    a.append(mark);
    nav.append(a);
  }
  return nav;
}

function accountWindow() {
  const win = el('div', 'px-win px-acctwin');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));
  const body = el('div', 'px-body');
  body.append(accountBody());
  const skinSlot = el('div');
  body.append(skinSlot);
  const putSkin = (mod) => skinSlot.append(mod.skinCard(document, { gender: () => playerEntity?.gender }).root);
  if (skinCardMod) putSkin(skinCardMod);
  else import('./skinCard.js').then((mod) => { skinCardMod = mod; putSkin(mod); }, () => {});
  win.append(body);
  return win;
}

function paneOnline(body) {
  const saves = savedGames();
  const who = storedSession(appStorage());
  if (!who) {
    const c = el('div', 'card');
    c.append(el('p', 'meta bad', t('menu.online.needsAccount', 'Online play requires an account so nobody else can take your name. You can continue as a guest in one click with no email required.')));
    const go = el('button', 'act primary');
    go.type = 'button';
    go.textContent = t('menu.online.signIn', 'Sign in or continue as guest');
    go.onclick = () => { section = 'home'; accountOpen = true; render(); };
    c.append(go);
    body.append(c);
  }
  body.append(realmCard(who));
  if (!saves.length) {
    body.append(empty(t('menu.saves.none', 'No saved games'), t('menu.online.noSaves', 'Each offline character can be brought online from here, once.')));
    body.append(onlineSyncCard());
    return;
  }
  body.append(el('h4', null, t('menu.online.bringHeading', 'Bring an offline character online (once per character)')));
  const realmCopies = realmCopyIds(saves);
  body.append(tileGrid(saves, (save) => {
    const button = bringOnlineButton(save, { realmCopy: realmCopies.has(save.characterId) });
    return {
      current: false,
      actions: [{
        label: button.label,
        disabled: !who || button.offlineOnly,
        onClick: () => { if (!realmBusy) bringOnline(save); },
      }],
    };
  }));
  const field = (label, key, placeholder, maxLength) => {
    const wrap = el('label', 'field');
    wrap.append(el('span', 'fieldlabel', label));
    const input = el('input');
    input.type = 'text'; input.maxLength = maxLength; input.placeholder = placeholder; input.value = getPref(key) || '';
    input.oninput = () => setPref(key, input.value.trim());
    wrap.append(input);
    return wrap;
  };
  const foot = el('div', 'card svonlinefoot');
  foot.append(el('p', 'meta', t('menu.online.rules', 'You keep your own save and interface while sharing the world. Resting and travel do not move the sky, so quests that need a certain hour wait for it. Quest deadlines and character timers advance only while you play. {skyDay}', { skyDay: skyDayWords() })));
  foot.append(field(t('menu.online.relay', 'Relay'), 'onlineServer', DEFAULT_SERVER, 200));
  body.append(foot);
  body.append(onlineSyncCard());
}

function realmCard(who) {
  const box = el('div', 'svrealm');
  box.append(el('h4', null, t('menu.realm.heading', 'Your online characters')));
  for (const w of realmWords) box.append(el('p', 'meta', w));
  if (!who) return box;
  if (!realmAsked) {
    realmAsked = true;
    realmList(realmIo({ fetch: (...a) => globalThis.fetch(...a), storage: appStorage() })).then((r) => {
      realmRows = r.ok ? r.characters : [];
      if (r.ok) sweepUnsent(appStorage(), r.characters, storedSession(appStorage())?.id ?? null);
      realmMax = r.ok ? r.max : 0;
      if (!r.ok) realmWords = [...realmWords, realmRefusalText(r.error)];
      render();
    }).catch(() => {});
  }
  if (realmRows == null) { box.append(el('p', 'meta', t('menu.realm.asking', 'Loading your online characters...'))); return box; }
  if (realmRows.length) {
    const grid = el('div', 'svgrid');
    for (const row of realmRows) {
      const save = realmRowAsSave(row, { dateText: (sec) => new Date(sec * 1000).toLocaleDateString() });
      grid.append(saveTile(document, save, {
        face: loadFace(save, { scale: 2, copy: true }),
        actions: [
          { label: save.unfinished ? t('menu.realm.neverSaved', 'Never saved') : t('menu.realm.play', 'Play'), primary: true, disabled: realmBusy || save.unfinished, onClick: () => { _pickedRealmId = row.id; onAction('online'); } },
          { label: t('menu.realm.copyOffline', 'Copy to offline'), disabled: realmBusy || save.unfinished, onClick: () => copyToOffline(row) },
          { label: t('menu.realm.restore', 'Restore character'), disabled: realmBusy || save.unfinished, onClick: () => ask(t('menu.realm.restoreAsk', 'Restore {name}?', { name: row.name }), t('menu.realm.restoreBody', 'Use this if {name} is stuck or sends you back to the menu. The character loads into Gothway Garden instead of their saved location, taking over any old session with all items, gold, and progress intact.', { name: row.name }), t('menu.realm.restoreYes', 'Restore'), () => { _pickedRealmId = row.id; _pickedRealmRestore = true; onAction('online'); }) },
          row.customs && save.unfinished ? { label: t('menu.realm.undo', 'Undo transfer'), disabled: realmBusy, onClick: () => ask(t('menu.realm.undoAsk', 'Undo bringing {name} online?', { name: row.name }), t('menu.realm.undoBody', '{name} never finished coming online because the first save did not complete. Undo removes this entry and returns their home and company place to the offline character (or click Bring online below to finish).', { name: row.name }), t('menu.realm.undoYes', 'Undo'), () => realmAct(() => realmUndo(realmIoNow(), row.id), () => [t('menu.realm.undone', '{name} is offline again. Their home and company place have been returned to the offline character.', { name: row.name })])) }
            : { label: t('menu.realm.delete', 'Delete character'), disabled: realmBusy, onClick: () => ask(t('menu.realm.deleteAsk', 'Delete {name}?', { name: row.name }), t('menu.realm.deleteBody', 'Deleting an online character permanently removes their Renown, professions, Stores, and company place, though any offline copies remain. Owned houses transfer to the first co-owner with room, or are lost to your account if there are no co-owners.'), t('menu.realm.deleteYes', 'Delete'), () => realmAct(() => realmDelete(realmIoNow(), row.id), () => [t('menu.realm.deleted', '{name} was deleted.', { name: row.name })])) },
        ],
      }));
    }
    box.append(grid);
  } else box.append(el('p', 'meta', t('menu.realm.none', 'No online characters yet. Create one, or bring an offline one in below.')));
  for (const card of waitingHouseCards()) box.append(card);
  box.append(acts([{ label: t('menu.realm.new', 'New online character'), primary: !realmRows.length, disabled: realmBusy || realmRows.length >= realmMax, onClick: () => onAction('online-new') }]));
  return box;
}
let realmLine = null;
function waitingHouseCards() {
  if (!realmRows) return [];
  if (!realmLinesAsked) {
    realmLinesAsked = true;
    realmLine = createRealmLine({ io: () => realmIoNow(), storage: () => appStorage() });
    realmLine.pull().then((r) => { realmLineIds = r?.ok ? r.ids : []; render(); }).catch(() => { realmLineIds = []; });
  }
  if (!realmLineIds?.length) return [];
  const living = new Set(realmRows.map((r) => String(r.id)));
  const families = realmLineIds.map((id) => loadFamily(appStorage(), id)).filter(Boolean);
  return waitingHouses(families, { played: (cid) => living.has(cid), settings: legacySettings() }).map(({ family, fallen, heirs, newborn }) => {
    const card = el('div', 'card svhousewaits');
    card.append(el('h4', null, houseWaitsTitle(family)), el('p', 'meta', houseWaitsLine(family, fallen)));
    card.append(acts([...heirs.map((p) => ({
      label: heirButtonLabel(p),
      disabled: realmBusy || realmRows.length >= realmMax,
      onClick: () => carryOn(family.id, p.id),
    })), ...(newborn ? [{
      label: newbornButtonLabel(fallen),
      disabled: realmBusy || realmRows.length >= realmMax,
      onClick: () => carryOn(family.id, null, true),
    }] : [])]));
    return card;
  });
}
function carryOn(familyId, personId, newborn = false) {
  realmBusy = true; render();
  const took = takeUpLine({ storage: appStorage(), tab: tabStorage(), familyId, personId, newborn, settings: legacySettings() });
  if (!took.ok) { realmWords = [took.why]; realmBusy = false; render(); return; }
  Promise.resolve(realmLine?.push(took.family)).then(() => realmLine?.flush()).then((ok) => {
    if (!ok) { realmWords = [realmRefusalText(realmLine?.refusalOf(familyId) ?? realmLine?.error ?? 'server')]; realmBusy = false; render(); return; }
    _pickedLegacyBirth = { personId: took.heirId, region: took.place.region, loc: took.place.loc };
    realmBusy = false;
    onAction('online-new');
  }).catch(() => { realmWords = [realmRefusalText('server')]; realmBusy = false; render(); });
}
const realmIoNow = () => realmIo({ fetch: (...a) => globalThis.fetch(...a), storage: appStorage() });
function realmAct(run, words) {
  realmBusy = true; render();
  return Promise.resolve().then(run).then((r) => {
    realmWords = r?.ok === false ? [realmRefusalText(r.error)] : (typeof words === 'function' ? words(r) : words);
  }).catch(() => { realmWords = [realmRefusalText('server')]; }).finally(() => { realmBusy = false; realmAsked = false; realmRows = null; render(); });
}
async function bringOnline(save) {
  const snap = realmIoNow() ? loadSlot(save.key) : null;
  if (!snap || typeof snap.characterId !== 'string' || !snap.characterId || snap.testRoom === true) return customsNow(save, snap);
  const kit = await customsKit().catch(() => null);
  if (!kit) return customsNow(save, snap);
  const { applyCustoms, customsLines, crossLeveling, LEVELING_CROSS_LINE } = kit;
  const trial = JSON.parse(JSON.stringify(snap));
  const leveling = crossLeveling(trial);
  const preview = [...(leveling ? [LEVELING_CROSS_LINE.before] : []), ...customsLines(applyCustoms(trial), { before: true })];
  return ask(t('menu.online.bringAsk', 'Bring {name} online?', { name: save.name }), preview.join(' '), t('menu.online.bring', 'Bring online'), () => { customsNow(save); });
}
function customsNow(save, read = null) {
  return realmAct(async () => {
    const io = realmIoNow();
    if (!io) return { ok: false, error: 'signed-out' };
    const snap = read ?? loadSlot(save.key);
    if (!snap) return { ok: false, error: 'no-data' };
    if (typeof snap.characterId !== 'string' || !snap.characterId) return { ok: false, error: 'customs-load-once' };
    if (snap.testRoom === true) return { ok: false, error: 'test-room' };
    const { applyCustoms, customsLines, crossLeveling, LEVELING_CROSS_LINE } = await customsKit();
    const copy = onlineCopyOf(snap, sharedClassicMinutes(Date.now()));
    const leveling = crossLeveling(copy);
    const report = applyCustoms(copy);
    const made = await realmCustoms(io, snap.characterId, copy.name || save.name, realmSummaryOf(copy));
    if (!made.ok) return made;
    copy.characterId = made.data.id;
    const put = await realmPut(io, made.data.id, { lease: made.data.lease, seq: 1, summary: realmSummaryOf(copy) }, JSON.stringify(copy), { gzip: made.data.gzip === true });
    return put.ok ? { ok: true, lines: [...(leveling ? [LEVELING_CROSS_LINE.after] : []), ...customsLines(report)] } : put;
  }, (r) => [...r.lines, t('menu.realm.broughtIn', '{name} is online now. Play them from the list above.', { name: save.name })]);
}
function copyToOffline(row) {
  return realmAct(async () => {
    const got = await realmFetch(realmIoNow(), row.id);
    if (!got.ok) return got;
    let snap = null;
    try { snap = JSON.parse(got.text); } catch { snap = null; }
    if (!snap || typeof snap !== 'object') return { ok: false, error: 'no-data' };
    snap = offlineCopyOf(snap);
    snap.characterId = mintCharacterId();
    const r = saveSlot(snap.name || row.name, REALM_COPY_SAVE_NAME, snap, { storage: appStorage() });
    return r.ok ? { ok: true } : { ok: false, error: 'no-room' };
  }, () => [t('menu.realm.copied', '{name} was copied to a new offline character. Changes made to the offline copy do not affect your online character.', { name: row.name })]);
}

export const ONLINE_SYNC_TITLE = 'Sync from server';
export const ONLINE_SYNC_NOTE = 'Play offline with the same rules used online. This updates only the settings that are locked in online play, leaving everything else untouched.';
export const ONLINE_SYNC_SAME = 'Your offline game already plays by the online rules.';
export const onlineSyncTitle = () => t('menu.sync.title', ONLINE_SYNC_TITLE);
export const onlineSyncNote = () => t('menu.sync.note', ONLINE_SYNC_NOTE);
export const onlineSyncSame = () => t('menu.sync.same', ONLINE_SYNC_SAME);
const syncWord = (v) => (v === true || /^true$/i.test(String(v)) ? t('menu.toggle.on', 'On') : v === false || /^false$/i.test(String(v)) ? t('menu.toggle.off', 'Off') : String(v));
export function onlineSyncCard() {
  const card = el('div', 'card svsync');
  card.append(el('h3', null, onlineSyncTitle()));
  card.append(el('p', 'meta', onlineSyncNote()));
  const plan = onlineSyncPlan() ?? [];
  const differ = plan.filter((r) => !r.same);
  const acts = el('div', 'acts');
  if (differ.length) {
    const list = el('ul', 'svsync-list');
    for (const r of differ) {
      const li = el('li', 'svsync-row');
      li.append(el('span', 'svsync-name', r.label), el('span', 'svsync-was', syncWord(r.offline)),
        el('span', 'svsync-arrow', '\u2192'), el('span', 'svsync-to', syncWord(r.online)));
      list.append(li);
    }
    card.append(list);
    const go = el('button', 'act primary svsync-go', t('menu.sync.go', '{n, plural, one {Sync # setting} other {Sync # settings}}', { n: differ.length }));
    go.type = 'button';
    go.onclick = () => { applyOnlineSync(plan); render(); };
    acts.append(go);
  } else {
    card.append(el('p', 'meta svsync-same', onlineSyncSame()));
  }
  const last = lastOnlineSync();
  if (last?.rows?.length) {
    const undo = el('button', 'act svsync-undo', t('menu.sync.undo', 'Undo sync'));
    undo.type = 'button';
    undo.title = t('menu.sync.undoTip', '{n, plural, one {Restores the # setting changed by the last sync} other {Restores the # settings changed by the last sync}}', { n: last.rows.length });
    undo.onclick = () => { undoOnlineSync(); render(); };
    acts.append(undo);
  }
  if (acts.children.length) card.append(acts);
  return card;
}

function paneLoad(body) {
  const locked = hooks.loadingPrevented?.();
  if (locked) {
    body.append(empty(t('menu.load.onlineLocked', 'You can’t load a save while playing online.'),
      t('menu.load.onlineLockedWhy', 'Leave the shared world first.')));
    return;
  }
  const saves = savedGames();
  const canLoad = mode !== 'pause' || typeof hooks.quickLoad === 'function';
  body.append(tileGrid(saves, (save) => ({
    current: save.key === saves[0]?.key,
    restore: true,
    actions: [
      { label: localizedText('loadButton', 'Load'), primary: true, disabled: !canLoad, onClick: () => { _pickedSaveKey = save.key; onAction('load'); } },
      { label: localizedText('deleteSave', 'Delete'), onClick: () => ask(
        t('menu.load.deleteTitle', 'Delete this save'),
        t('menu.load.deleteBody', 'Deleting {name}\'s "{slot}" cannot be undone.', { name: save.name, slot: save.saveName }),
        localizedText('deleteSave', 'Delete'),
        () => { try { deleteSave(save.key); } catch { } render(); },
      ) },
    ],
  })));
  const onlyCloud = cloudOnlyGrid(saves);
  if (onlyCloud) body.append(onlyCloud);
  if (!saves.length && !onlyCloud) body.append(empty(t('menu.saves.none', 'No saved games'), t('menu.load.noneHint', 'Your saved games appear here.')));
  if (mode === 'pause' && typeof hooks.quickLoad !== 'function') {
    body.append(empty(t('menu.load.notHere', 'Cannot load from here'),
      t('menu.load.notHereWhy', 'You can\u2019t load a game from here. Use the main menu instead.')));
  }
  body.append(transferCard(saves.length));
}

let _transferNote = null;
function transferCard(count) {
  const c = el('div', 'card');
  c.append(el('span', 'tag grey', t('menu.transfer.tag', 'Move saves')));
  c.append(el('h3', null, t('menu.transfer.title', 'Between the website and the app')));
  const shell = globalThis.daggerShell;
  c.append(el('p', 'meta', shell?.savesPath
    ? t('menu.transfer.app', 'This app stores your saves as files in {path}. Export them as a zip file to use on the website, or import a zip file exported from the website.', { path: shell.savesPath })
    : t('menu.transfer.web', 'The website stores your saves in this browser. Export them as a zip file to move to the desktop app or another browser, or import a zip file exported from either one.')));
  if (_transferNote) { c.append(el('p', 'meta', _transferNote)); _transferNote = null; }
  const zipIn = el('input'); zipIn.type = 'file'; zipIn.accept = '.zip,application/zip'; zipIn.style.display = 'none';
  const dirIn = el('input'); dirIn.type = 'file'; dirIn.setAttribute('webkitdirectory', ''); dirIn.multiple = true; dirIn.style.display = 'none';
  const done = (slots, r) => {
    const n = r.imported.length;
    _transferNote = !slots.length ? t('menu.transfer.noneIn', 'No saves found. Choose an exported saves zip file, or a Saves folder containing SAVE0, SAVE1, and other save subfolders.')
      : t('menu.transfer.imported', 'Imported {n, plural, one {# save} other {# saves}}{skipped, plural, =0 {} other {, # already here}}{failed, plural, =0 {} other {, # could not be written}}.', { n, skipped: r.skipped || 0, failed: r.failed || 0 });
    render();
  };
  zipIn.onchange = async () => {
    const f = zipIn.files?.[0]; if (!f) return;
    try {
      const { readZipEntries } = await import('../scenes/dataSource.js');
      const slots = collectSlots(await readZipEntries(f, { pick: (names) => names.filter((n) => slotPathOf(n)) }));
      done(slots, importSlots(slots, appStorage()));
    } catch (err) { _transferNote = t('menu.transfer.readFailed', 'Could not read {file}: {error}', { file: f.name, error: err?.message ?? err }); render(); }
  };
  dirIn.onchange = async () => {
    const slots = collectSlots(await entriesFromFiles([...(dirIn.files ?? [])]));
    done(slots, importSlots(slots, appStorage()));
  };
  c.append(zipIn, dirIn);
  c.append(acts([
    { label: t('menu.transfer.export', 'Export all saves'), primary: true, disabled: !count, onClick: () => {
      const zip = exportSavesZip(appStorage());
      if (!zip) { _transferNote = t('menu.transfer.nothing', 'Nothing to export.'); render(); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
      a.download = TRANSFER_ZIP_NAME;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } },
    { label: t('menu.transfer.importZip', 'Import zip file'), onClick: () => zipIn.click() },
    { label: t('menu.transfer.importFolder', 'Import Saves folder'), onClick: () => dirIn.click() },
  ]));
  return c;
}

function paneSave(body) {
  // savingPrevented may answer with the reason in words; the page shows it rather than guessing one.
  const prevented = hooks.savingPrevented?.() || typeof hooks.quickSave !== 'function';
  if (prevented) {
    const why = typeof prevented === 'string' ? prevented
      : t('menu.save.notNowWhy', 'Saving is closed here for now. Finish what you are doing or leave this place to save again.');
    body.append(empty(localizedText('cannotSaveNow', 'You cannot save now.'), why));
    return;
  }
  const me = hooks.playerName?.() ?? savedGame()?.name ?? '';
  const myId = hooks.playerId?.() ?? null;
  const mine = savedGames().filter((s) => (myId ? s.characterId === myId : s.characterName === me));
  const c = el('div', 'card');
  c.append(el('span', 'tag', t('menu.save.tag', 'Save as')));
  c.append(el('h3', null, me || t('menu.save.yourCharacter', 'Your character')));
  const wrap = el('label', 'field');
  wrap.append(el('span', 'fieldlabel', t('menu.save.slotName', 'Slot name')));
  const input = el('input');
  input.type = 'text'; input.maxLength = 32; input.placeholder = QUICK_SAVE_NAME; input.value = _saveNameDraft || QUICK_SAVE_NAME;
  wrap.append(input);
  c.append(wrap);
  const line = el('p', 'meta', '');
  const numbers = el('div');
  const describe = () => {
    const name = input.value.trim() || QUICK_SAVE_NAME;
    const save = mine.find((s) => s.saveName.localeCompare(name, undefined, { sensitivity: 'accent' }) === 0) ?? null;
    line.textContent = save ? t('menu.save.overwrites', 'Overwrites "{slot}" ({line})', { slot: save.saveName, line: saveLine(save) }) : t('menu.save.newSlot', 'New slot: "{slot}"', { slot: name });
    numbers.replaceChildren(); if (save) numbers.append(stats(saveStats(save)));
  };
  input.oninput = () => { _saveNameDraft = input.value; describe(); };
  describe();
  c.append(line, numbers);
  c.append(acts([{ label: localizedText('saveButton', 'Save'), primary: true, onClick: () => { _pickedSaveName = input.value.trim() || QUICK_SAVE_NAME; onAction('save'); } }]));
  body.append(c);
  const grid = tileGrid(mine, (save) => ({
    current: save.saveName.localeCompare(input.value.trim() || QUICK_SAVE_NAME, undefined, { sensitivity: 'accent' }) === 0,
    actions: [{ label: t('menu.save.overwrite', 'Overwrite'), primary: true, onClick: () => { _pickedSaveName = save.saveName; onAction('save'); } }],
  }));
  body.append(grid);
}

function paneExit(body) {
  const save = savedGame();
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.exit.title', 'Back to the main menu')));
  c.append(el('p', 'meta', t('menu.exit.blurb', 'This takes you back to the main menu. A browser tab can\u2019t close itself.')));
  c.append(stats([[t('menu.exit.lastSave', 'Last save'), save ? saveLine(save) : t('menu.exit.none', 'none')]]));
  c.append(acts([{
    label: t('menu.exit.leave', 'Leave this game'),
    primary: true,
    onClick: () => ask(
      t('menu.exit.leave', 'Leave this game'),
      save
        ? (save.when != null ? t('menu.exit.lostSince', 'Anything since {when} will be lost. Your quicksave stays as it is.', { when: save.when })
          : t('menu.exit.lostSinceLast', 'Anything since your last save will be lost. Your quicksave stays as it is.'))
        : t('menu.exit.allLost', 'Nothing in this game has been saved, so all of it will be lost.'),
      t('menu.exit.yes', 'Exit'),
      () => onAction('exit'),
    ),
  }]));
  body.append(c);
}

let optQuery = '';
let optFilter = 'all';
let pickedFeature = null;
let optScrollTo = null;

const OPT_FILTERS = Object.freeze([['all', 'All'], ['changed', 'Changed'], ['enhanced', 'Enhanced'], ['mod', 'Mods'], ['classic', 'Daggerfall Unity']]);

export function portPool({ pause = false } = {}) {
  const pool = new Map();
  for (const r of [...portRowsGame({ pause }), peerSpellShakeRow(), ...spellVisualRows(), ...portRowsAudio(), ...portRowsControls({ pause }), ...portRowsInterface({ pause })]) {
    if (r?.dataset?.opt) pool.set(r.dataset.opt, r);
  }
  return pool;
}

function featureValue(id) {
  const c = resolveControl(FEATURES.find((f) => f.id === id));
  return c?.read ? c.read() : getPref(c?.key);
}

export function itemChanged(item, pool) {
  if (isSettingItem(item)) {
    const [sec, k] = item.split('/');
    const d = defaultOf(sec, k);
    return d !== undefined && String(effective()[sec]?.[k] ?? d) !== String(d);
  }
  if (item.startsWith('feat:')) {
    const f = FEATURES.find((x) => x.id === item.slice(5));
    const st = f && tileStates(f);
    if (!st || st.locked) return false;
    const d = defaultSegment(f, st);
    if (d >= 0 && d !== st.at) return true;
    return (resolveControl(f)?.parts ?? []).some((pt) => Object.hasOwn(PREF_DEFAULTS, pt.key) && onlineForcedPref(pt.key) === undefined && String(getPref(pt.key)) !== String(PREF_DEFAULTS[pt.key]));
  }
  if (item.startsWith('port:')) {
    const pref = pool?.get(item.slice(5))?.dataset?.pref;
    return !!pref && Object.hasOwn(PREF_DEFAULTS, pref) && onlineForcedPref(pref) === undefined && String(getPref(pref)) !== String(PREF_DEFAULTS[pref]);
  }
  return false;
}

function itemKinds(item) {
  if (isSettingItem(item)) return ['classic'];
  if (item.startsWith('feat:')) return FEATURES.find((f) => f.id === item.slice(5))?.kinds ?? [];
  if (item.startsWith('port:')) return ['enhanced'];
  return [];
}

function itemText(item, pool) {
  if (isSettingItem(item)) return `${labelOf(item)} ${helpOf(item)} ${item}`;
  if (item.startsWith('feat:')) { const f = FEATURES.find((x) => x.id === item.slice(5)); return f ? featureSearchText(f) : ''; }
  if (item.startsWith('port:')) return pool.get(item.slice(5))?.textContent ?? '';
  if (item === 'preset:graphics') return presetSearchText();
  if (item === 'link:overhauls') return 'overhauls looks textures vanilla enhanced sounds interface';
  if (item === 'bindings') return 'key bindings keys keyboard rebind controls';
  if (item.startsWith('card:')) return { morrowind: 'morrowind files data body 3d attach', packs: 'packs textures music replacement folder',
    peerSprites: 'other players look sprites', nightSounds: 'night sounds crickets howl' }[item.slice(5)] ?? '';
  return '';
}
const normWords = (s) => String(s).toLowerCase().replace(/[\u2018\u2019]/g, "'");
function itemMatches(item, pool, q) {
  const text = normWords(itemText(item, pool));
  return normWords(q).split(/\s+/).filter(Boolean).every((w) => text.includes(w));
}

const drawsHere = (key, pause) => (pause ? tierOf(key) === 'live' : drawsFlat(key));

function itemNodes(item, ctx) {
  const { pool, pause, fold = null, any = false } = ctx;
  if (optFilter !== 'all') {
    if (optFilter === 'changed' ? !itemChanged(item, pool) : !itemKinds(item).includes(optFilter)) return [];
  }
  const mark = (n) => { if (n && itemChanged(item, pool)) n.classList.add('changed'); return n; };
  if (isSettingItem(item)) {
    if (featureForControl('settings', item)) return [];
    if (!drawsHere(item, pause)) {
      if (any && !pause) return [mark(settingRow(item))].filter(Boolean);
      fold?.push(item);
      return [];
    }
    return [mark(settingRow(item))].filter(Boolean);
  }
  if (item.startsWith('feat:')) {
    const f = FEATURES.find((x) => x.id === item.slice(5));
    return f ? [mark(featureTile(f))] : [];
  }
  if (item === 'port:language') { const r = pool.get('language'); const pack = r ? translationPackRow() : null; return r ? [mark(r), ...(pack ? [pack] : [])] : []; }
  if (item.startsWith('port:')) { const r = pool.get(item.slice(5)); return r ? [mark(r)] : []; }
  if (item === 'preset:graphics') return [graphicsPresetRow()];
  if (item === 'link:overhauls') return pause ? [] : [overhaulsLinkRow()];
  if (item === 'mods-index') return modsIndexRows();
  if (item === 'bindings') { const box = el('div', 'opt-bindings'); paneControls(box, { render }); return [box]; }
  if (item.startsWith('card:')) {
    const make = { morrowind: () => morrowindCard(), packs: () => packsCard(), peerSprites: () => peerSpritesCard(), nightSounds: () => nightSoundsCard(), paperdoll: () => paperdollGraphicsCard() }[item.slice(5)];
    return make ? [make()] : [];
  }
  return [];
}

function sectionHead(tab, s, n, { path = false } = {}) {
  const head = el('div', 'sec-head');
  head.id = `sec-${tab.id}-${s.id}`;
  const t = el('div', 'sec-title');
  t.append(el('h3', null, path ? `${tab.title} \u203a ${s.title}` : s.title));
  if (n) t.append(el('span', 'count', String(n)));
  head.append(t);
  return unitOf(head, '');
}

const isOptionNode = (x) => (x.classList?.contains('row') && !x.classList.contains('opt-link') && x.dataset?.live !== '0') || x.classList?.contains('ft-tile');

function tabSections(tab, ctx) {
  const fold = [];
  const out = [];
  for (const s of tab.sections) {
    const nodes = s.items.flatMap((item) => itemNodes(item, { ...ctx, fold }));
    if (nodes.length) out.push({ s, nodes });
  }
  return { sections: out, fold };
}

function tabCount(tab, ctx) {
  let n = 0;
  for (const s of tab.sections) {
    for (const item of s.items) {
      if (isSettingItem(item)) { if (!featureForControl('settings', item) && drawsHere(item, ctx.pause)) n++; }
      else if (item.startsWith('feat:')) n++;
      else if (item.startsWith('port:')) { const r = ctx.pool.get(item.slice(5)); if (r && r.dataset.live !== '0') n++; }
      else if (item === 'mods-index') n += FEATURES.filter((f) => f.kinds.includes('mod')).length;
      else if (item === 'preset:graphics') n++;
    }
  }
  return n;
}

function paintOptionsBody(body, { pause = false } = {}) {
  const pool = portPool({ pause });
  const ctx = { pool, pause };
  body.replaceChildren();
  const q = optQuery.trim();
  if (q) {
    let found = 0;
    for (const tab of CATEGORIES) {
      for (const s of tab.sections) {
        const nodes = s.items.filter((item) => item !== 'mods-index' && itemMatches(item, pool, q)).flatMap((item) => itemNodes(item, { ...ctx, any: true }));
        if (!nodes.length) continue;
        body.append(sectionHead(tab, s, nodes.filter(isOptionNode).length, { path: true }), ...nodes);
        found += nodes.length;
      }
    }
    if (!found) body.append(empty(t('menu.settings.noMatches', 'No matches')));
    return;
  }
  const tab = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];
  if (tab.id === 'mods' && isOnlinePage()) body.append(el('p', 'meta opt-note', noteText(ONLINE_MODS_NOTE)));
  const { sections, fold } = tabSections(tab, ctx);
  if (sections.length >= 3 && !pause) {
    const strip = el('nav', 'sec-jump');
    strip.setAttribute('aria-label', t('menu.sections.navLabel', 'Sections'));
    for (const { s } of sections) {
      const b = el('button', 'sec-jumpbtn', s.title);
      b.type = 'button';
      b.onclick = () => document.getElementById(`sec-${tab.id}-${s.id}`)?.scrollIntoView({ block: 'start' });
      strip.append(b);
    }
    body.append(strip);
  }
  const many = sections.length > 1;
  for (const { s, nodes } of sections) {
    const n = nodes.filter(isOptionNode).length;
    if (many) body.append(sectionHead(tab, s, n));
    body.append(...nodes);
  }
  if (!sections.length) body.append(empty(optFilter === 'changed' ? t('menu.settings.nothingChanged', 'Nothing changed') : t('menu.settings.nothingHere', 'Nothing here')));
  if (pause) body.append(el('p', 'meta opt-note', t('menu.settings.moreInMain', 'More options in the main menu\u2019s Settings.')));
  if (!pause) {
    for (const [tier, title, blurb] of TIER_GROUPS) {
      const ks = fold.filter((k) => tierOf(k) === tier);
      if (ks.length) body.append(tierGroup(tab.id, tier, title(), blurb(), ks));
    }
  }
}

export function stickUnderToolbar(list, bar, RO = globalThis.ResizeObserver) {
  const put = () => { const h = bar.offsetHeight; if (Number.isFinite(h) && h > 0) list.style?.setProperty?.('--opt-tools-h', `${h}px`); };
  if (typeof RO !== 'function') return null;
  const ro = new RO(() => { if (bar.isConnected === false) { ro.disconnect(); return; } put(); });
  ro.observe(bar);
  return ro;
}

function optionsToolbar(body, { pause = false } = {}) {
  const bar = el('div', 'opt-tools');
  const search = el('input', 'opt-search');
  search.type = 'search';
  search.id = 'opt-search';
  search.placeholder = t('menu.settings.searchPlaceholder', 'Search settings');
  search.setAttribute('aria-label', t('menu.settings.searchPlaceholder', 'Search settings'));
  search.value = optQuery;
  search.oninput = () => {
    discardControlsStaging();
    optQuery = search.value; pickedKey = null; pickedFeature = null;
    paintOptionsBody(body, { pause });
    for (const b of search.closest('.panes')?.querySelectorAll('.subbtn') ?? []) b.classList.toggle('on', !optQuery.trim() && b.dataset.tab === category);
  };
  bar.append(search);
  const chips = el('div', 'opt-filters');
  const pool = portPool({ pause });
  const changed = CATEGORIES.reduce((n, t) => n + t.sections.reduce((m, s) => m + s.items.filter((i) => !(isSettingItem(i) && featureForControl('settings', i)) && itemChanged(i, pool)).length, 0), 0);
  for (const [id, label] of OPT_FILTERS) {
    const b = el('button', `chip${optFilter === id ? ' on' : ''}${id === 'all' || id === 'changed' ? '' : ` ${id}`}`, label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(optFilter === id));
    if (id === 'changed') b.append(el('span', 'n', String(changed)));
    b.onclick = () => { discardControlsStaging(); optFilter = id; pickedKey = null; pickedFeature = null; render(); };
    chips.append(unitOf(b, id));
  }
  bar.append(chips);
  const kept = getPref(FEATURES_RESTORE_PREF);
  bar.append(acts([
    { label: t('menu.features.allOff', 'All off'), onClick: () => ask(t('menu.features.allOffTitle', 'Turn Everything Off'), allOffAsk(), t('menu.features.allOff', 'All off'), () => { featuresAllOff(); }) },
    ...(kept && typeof kept === 'object' ? [{ label: t('menu.features.restore', 'Restore'), onClick: () => { featuresRestore(); render(); } }] : []),
    { label: t('menu.settings.reset', 'Reset everything to defaults'), onClick: () => ask(t('menu.settings.resetTitle', 'Reset Everything'), resetAllAsk(), t('menu.settings.resetYes', 'Reset'), () => { resetEverything(); }) },
  ]));
  return bar;
}

export const RESET_ALL_ASK = 'Every setting and mod resets to its default. Your interface, text size, and key bindings stay unchanged.';
const resetAllAsk = () => t('menu.settings.resetBody', RESET_ALL_ASK);
function resetEverything() {
  resetToDefaults(); _eff = null;
  featuresDefaults();
}

export function restoreTabDefaults(tab) {
  const items = tab.sections.flatMap((s) => s.items);
  for (const item of items) {
    if (!isSettingItem(item) || featureForControl('settings', item)) continue;
    const [sec, k] = item.split('/');
    if (onlineForcedSetting(sec, k) !== undefined) continue;
    const d = defaultOf(sec, k);
    if (d !== undefined) setValue(sec, k, d);
  }
  saveSettings(); _eff = null;
  featuresDefaults(items.filter((i) => i.startsWith('feat:')).map((i) => FEATURES.find((f) => f.id === i.slice(5))).filter(Boolean), { spendKeep: false });
  const pool = portPool();
  for (const item of items) {
    const pref = item.startsWith('port:') ? pool.get(item.slice(5))?.dataset?.pref : null;
    if (pref === MIDI_OUT_PREF) setMidiOut(PREF_DEFAULTS[pref]);
    else if (pref && Object.hasOwn(PREF_DEFAULTS, pref) && onlineForcedPref(pref) === undefined) setPref(pref, PREF_DEFAULTS[pref]);
  }
}

function paneSettings(pane, { pause = false } = {}) {
  const panes = el('div', 'panes opt');
  const pool = portPool({ pause });

  const rail = el('div', 'subrail');
  for (const cat of CATEGORIES) {
    const on = cat.id === category && !optQuery.trim();
    const b = el('button', `subbtn${on ? ' on' : ''}`, cat.title);
    b.dataset.tab = cat.id;
    b.append(el('span', 'count', String(tabCount(cat, { pool, pause }))));
    b.onclick = () => {
      if (on) { pickedKey = null; pickedFeature = null; sheetOpen = true; } else { discardControlsStaging(); category = cat.id; pickedKey = null; pickedFeature = null; optQuery = ''; }
      render();
    };
    if (on) b.append(el('span', 'more-dot'));
    rail.append(unitOf(b, `${cat.id}=${on}`));
  }

  const list = el('div', 'list');
  const body = el('div', 'opt-body');
  const tools = optionsToolbar(body, { pause });
  list.append(tools, body);
  toolsObserver = stickUnderToolbar(list, tools);
  paintOptionsBody(body, { pause });
  if (optScrollTo) {
    const id = optScrollTo;
    optScrollTo = null;
    globalThis.requestAnimationFrame?.(() => document.getElementById(id)?.scrollIntoView({ block: 'center' }));
  }

  const detail = el('div', 'detail');
  const close = el('button', 'sheet-close', t('menu.sheet.close', 'Close'));
  close.onclick = () => { sheetOpen = false; confirming = null; render(); };
  detail.append(unitOf(close, ''));
  const f = pickedFeature ? FEATURES.find((x) => x.id === pickedFeature) : null;
  detail.append(unitOf(confirming ? confirmCard() : (pickedKey ? helpCard(pickedKey) : f ? featureCard(f) : categoryCard({ pool, pause })), `${category}|${pickedKey}|${pickedFeature}`));
  if (sheetOpen) detail.classList.add('open');

  panes.append(rail, list, detail);
  pane.append(panes);
}

function categoryCard({ pool = portPool(), pause = false } = {}) {
  const cat = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0];
  const d = el('div', 'dcard');
  d.append(el('h3', null, cat.title));
  const ctx = { pool, pause };
  const changed = cat.sections.reduce((n, s) => n + s.items.filter((i) => !(isSettingItem(i) && featureForControl('settings', i)) && itemChanged(i, ctx.pool)).length, 0);
  d.append(el('p', 'status', t('menu.settings.tabStatus', '{n} options \u00b7 {changed} changed', { n: tabCount(cat, ctx), changed })));
  const b = el('button', 'act', t('menu.settings.restoreTab', 'Restore defaults'));
  b.onclick = () => ask(
    t('menu.settings.restoreTabTitle', 'Restore {tab} Defaults', { tab: cat.title }),
    t('menu.settings.restoreTabBody', 'Resets every option on this tab to its default.'),
    t('menu.settings.restoreYes', 'Restore'),
    () => { restoreTabDefaults(cat); },
  );
  d.append(b);
  return d;
}

const PRESET_WORDS = {
  name: () => t('menu.settings.preset.name', 'Quality preset'),
  note: () => t('menu.settings.preset.note', 'View distance, grass, clouds, ground sharpness, water, windows, and steady shadows.'),
  effect: () => t('menu.settings.preset.effect', 'Steady shadows, windows, and ground sharpness change right away. Other settings apply the next time the world loads.'),
  custom: () => t('menu.settings.preset.custom', 'Custom'),
};
const PRESET_LABELS = {
  low: () => t('menu.settings.preset.low', 'Low'), medium: () => t('menu.settings.preset.medium', 'Medium'),
  high: () => t('menu.settings.preset.high', 'High'), ultra: () => t('menu.settings.preset.ultra', 'Ultra'),
};
export const presetSearchText = () => ['quality preset graphics low medium high ultra performance frame rate slow',
  'View distance, grass, clouds, ground sharpness, water, windows and steady shadows.', PRESET_WORDS.name(), PRESET_WORDS.note(), PRESET_WORDS.effect(),
  ...GRAPHICS_PRESETS.map((p) => PRESET_LABELS[p.id]?.() ?? p.label),
  ...PRESET_ROWS.map((id) => FEATURES.find((f) => f.id === id)?.title ?? ''),
  ...PRESET_PARTS.map((k) => FEATURES.flatMap((f) => resolveControl(f)?.parts ?? []).find((pt) => pt.key === k)?.label ?? k)].join(' ');
export function graphicsPresetRow() {
  const now = presetNow(featureValue, getPref);
  const row = el('div', 'row opt-preset');
  row.dataset.opt = 'graphicsPreset';
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', PRESET_WORDS.name()));
  main.append(el('div', 'row-note', PRESET_WORDS.note()));
  main.append(el('div', 'row-sub', PRESET_WORDS.effect()));
  row.append(main);
  const ctl = el('div', 'ctl');
  const seg = el('div', 'ft-seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', PRESET_WORDS.name());
  for (const p of GRAPHICS_PRESETS) {
    const b = el('button', 'ft-segb', PRESET_LABELS[p.id]?.() ?? p.label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(now?.id === p.id));
    b.onclick = (e) => { e.stopPropagation(); applyGraphicsPreset(p); render(); };
    seg.append(b);
  }
  if (!now) { const c = el('span', 'ft-segb custom', PRESET_WORDS.custom()); c.setAttribute('aria-current', 'true'); seg.append(c); }
  ctl.append(seg);
  row.append(ctl);
  return unitOf(row, `preset=${now?.id ?? ''}`);
}
export function applyGraphicsPreset(p) {
  for (const id of PRESET_ROWS) {
    const f = FEATURES.find((x) => x.id === id);
    const c = resolveControl(f);
    const st = f && tileStates(f);
    if (!st || st.locked || !c?.tiers) continue;
    const i = c.tiers.findIndex(([v]) => String(v) === String(p.values[id]));
    if (i >= 0 && (i !== st.at || c.write)) st.set(i);
  }
  for (const k of PRESET_PARTS) if (onlineForcedPref(k) === undefined && String(getPref(k)) !== String(p.parts[k])) setPref(k, p.parts[k]);
}

function overhaulsLinkRow() {
  const row = el('div', 'row opt-link');
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('menu.overhauls.linkName', 'Overhauls')));
  main.append(el('div', 'row-note', t('menu.overhauls.linkNote', 'Overhauls for the world, its sounds and the interface, such as Vanilla Enhanced, are on the Overhauls page.')));
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', 'act rowact', t('menu.overhauls.open', 'Open'));
  b.type = 'button';
  b.onclick = () => go('overhauls');
  ctl.append(b);
  row.append(ctl);
  return row;
}

function modsIndexRows() {
  return FEATURES.filter((f) => f.kinds.includes('mod')).sort((a, b) => a.title.localeCompare(b.title)).map((f) => {
    const st = tileStates(f);
    const row = el('div', 'row opt-modrow');
    const main = el('button', 'row-main');
    main.type = 'button';
    main.append(el('div', 'row-name', f.title), el('div', 'row-note', optionPath(`feat:${f.id}`).replace(/^Settings \u203a /, '')));
    main.onclick = () => { const w = whereIs(`feat:${f.id}`); if (w) { category = w.tab.id; pickedFeature = f.id; pickedKey = null; optScrollTo = `opt-${f.id}`; render(); } };
    row.append(main);
    const ctl = el('div', 'ctl');
    if (st) ctl.append(segBar(st, f.title));
    row.append(ctl);
    return row;
  });
}

function featureCard(f) {
  const c = resolveControl(f);
  const d = el('div', 'dcard ft-card');
  d.append(el('div', 'ft-rail-k', optionPath(`feat:${f.id}`)));
  d.append(el('h3', null, f.title));
  d.append(kindTags(f.kinds));
  if (f.note) d.append(el('p', 'ft-rail-note', f.note));
  if (f.effect) d.append(el('p', 'ft-rail-effect', f.effect));
  const kv = el('dl', 'ft-rail-kv');
  const pair = (k, v) => { kv.append(el('dt', null, k), el('dd', null, v)); };
  const rv = c.store === 'mods' ? c.vendor
    : (Array.isArray(c.also) ? c.also.find((a) => a.store === 'mods')?.vendor : null) ?? null;
  if (rv) {
    const keys = modKeyRows(rv, bindings());
    if (keys.length) pair(t('menu.features.keysLabel', 'Keys'), t('menu.features.keysList', '{keys}. {note}', { keys: keys.map((k) => `${k.label}: ${k.key}`).join(' · '), note: featureKeysNote() }));
  }
  if (kv.children?.length) d.append(kv);
  return d;
}

function helpCard(key) {
  const tier = tierOf(key);
  const d = el('div', 'dcard');
  d.append(el('h3', null, labelOf(key)));
  const help = helpOf(key);
  if (help) d.append(el('p', null, help));
  d.append(el('p', 'status', TIER_TEXT[tier]));
  if (tier === 'unavailable') {
    d.append(el('p', null, blockedReason(key)));
    if (INSTEAD[key]) d.append(el('p', null, INSTEAD[key]));
  }
  const [sec, k] = key.split('/');
  d.append(el('code', null, `[${sec}] ${k}`));
  return d;
}

// Every path that writes the store resets this cache to null, and so does the mount.
let _eff = null;
const effective = () => (_eff ??= effectiveSettings());

function settingRow(key, { compact = false, home = false } = {}) {
  if (!home) {
    const moved = featureForControl('settings', key);
    if (moved) return movedRow(moved);
  }
  const widget = widgetFor(key);
  const [_sec, _k] = key.split('/');
  const raw = effective()[_sec]?.[_k];
  const tier = tierOf(key);
  const blocked = widget === 'blocked';

  const row = el('div', `row${key === pickedKey ? ' on' : ''}${blocked ? ' blocked' : ''}`);

  const main = el('button', 'row-main');
  main.append(el('div', 'row-name', labelOf(key)));
  main.onclick = () => { pickedKey = key; sheetOpen = true; render(); };
  row.append(main);

  const ctl = el('div', 'ctl');
  const val = el('span', 'val', formatValue(key, raw));

  if (blocked || widget === 'text') {
    ctl.append(val);
  } else if (widget === 'colour') {
    const sw = el('input', 'swatch');
    sw.type = 'color';
    sw.value = `#${String(raw ?? '').slice(0, 6)}`;
    sw.setAttribute('aria-label', labelOf(key));
    // The picker owns RGB only, so the stored alpha byte is carried through unchanged.
    sw.oninput = () => write(key, (sw.value.slice(1) + String(raw ?? '').slice(6)).toUpperCase());
    ctl.append(sw, val);
  } else if (widget === 'switch') {
    const b = el('button', 'act', formatValue(key, raw));
    b.classList.add('rowact');
    b.classList.toggle('on', raw === 'True');
    b.setAttribute('aria-pressed', String(raw === 'True'));
    b.onclick = () => write(key, stepValue(key, raw, 1));
    if (onlineForcedSetting(_sec, _k) !== undefined) lockOnline(b, null, { note: ONLINE_SETTING_NOTE, value: raw === 'True' });
    ctl.append(b);
  } else {
    ctl.append(val);
    for (const [dir, glyph] of [[-1, '\u2039'], [1, '\u203a']]) {
      const b = el('button', 'step', glyph);
      b.setAttribute('aria-label', dir < 0 ? t('menu.settings.less', 'Decrease {name}', { name: labelOf(key) }) : t('menu.settings.more', 'Increase {name}', { name: labelOf(key) }));
      b.onclick = (e) => write(key, stepValue(key, raw, dir, e.shiftKey));
      ctl.append(b);
    }
  }

  if (!compact) ctl.append(el('span', `tier ${tier}`));
  row.append(ctl);
  return unitOf(row, `${key}=${raw}`);
}

function movedRow(_f) { return null; }
const paneKeys = (catId) => keysOf(catId).filter((key) => !featureForControl('settings', key));
const put = (parent, row) => { if (row) parent.append(row); };


function write(key, next) {
  if (next == null) return;
  const [sec, k] = key.split('/');
  setValue(sec, k, next);
  saveSettings();
  _eff = null;
  render();
}

const ONLINE_LOCK_NOTE = 'Always enabled online: the shared world uses every enhancement. Offline, your own choice applies.';
const ONLINE_MODS_NOTE = 'Most mods remain your choice online, while those affecting terrain, combat, enemies, loot, leveling, and travel are shared for everyone. Shopkeeper appearance, your character’s leveling mode, and the travel map style still stay your choice.';
const ONLINE_GROUND_NOTE = 'Set for everyone online so all players share the same terrain, including roads, rivers, campsites, ship decks, and the seafloor. Offline, your own choice applies.';
const ONLINE_GROUND_VENDORS = Object.freeze(['roads-hazelnut', 'world-of-daggerfall', 'detailed-ships', 'ocean-holes']);
const ONLINE_GROUND_KEYS = Object.freeze({ 'iliac-puddle-no-more': Object.freeze(['Enabled', 'General.WaterDepth']) });
const ONLINE_SHARED_NOTE = 'Enabled for everyone online, since a dungeon’s host controls its enemies and loot passes between players. Offline, your own choice applies.';
const ONLINE_RULESET_NOTE = 'Set for everyone online, so all players share one set of combat, training, and swimming rules. Offline, your own choice applies.';
const ONLINE_RULESET_KEYS = Object.freeze({
  'roleplay-realism': Object.freeze(['advancedArchery', 'weaponSpeed', 'weaponMaterials', 'classicStrengthDamageBonus', 'equipDamage', 'encumbranceEffects', 'RefinedTraining.intensiveTraining']),
  'iliac-puddle-no-more': Object.freeze(['General.SwimSpeedMultiplier', 'General.EnableSwimStroke', 'General.ArgonianInfiniteBreath']),
});
const ONLINE_BALANCE_NOTE = 'Set for everyone online, so no setting makes one character stronger or richer than the rest. Offline, your own choice applies.';
const ONLINE_SETTING_NOTE = 'Set for everyone online, so enchanted items are repaired the same way for all players. Offline, your own choice applies.';
const ONLINE_WORLD_EVENT_VENDORS = Object.freeze(['world-events-raiding-parties']);
const ONLINE_WORLD_EVENT_NOTE = 'On for everyone online: a raid is shared, so everyone in town fights the same raiders and every kill counts for all. Offline, your own choice applies.';
const ONLINE_TRAVEL_VENDORS = Object.freeze(['travel-options']);
const ONLINE_TRAVEL_NOTE = 'Enabled for everyone online: every overland trip plays out in full, and ships sail only from ports. Offline, your own choice applies.';
const ONLINE_CARRIAGE_VENDORS = Object.freeze(['immersive-travel']);
const ONLINE_CARRIAGE_NOTE = 'Set for everyone online: carriages wait at city gates for overland fast travel at standard fares, while travel-map trips play out in full. Offline, your own choice applies.';
const NOTE_TEXT = new Map([
  [ONLINE_LOCK_NOTE, () => t('menu.online.lockNote', ONLINE_LOCK_NOTE)],
  [ONLINE_MODS_NOTE, () => t('menu.online.modsNote', ONLINE_MODS_NOTE)],
  [ONLINE_GROUND_NOTE, () => t('menu.online.groundNote', ONLINE_GROUND_NOTE)],
  [ONLINE_SHARED_NOTE, () => t('menu.online.sharedNote', ONLINE_SHARED_NOTE)],
  [ONLINE_RULESET_NOTE, () => t('menu.online.rulesetNote', ONLINE_RULESET_NOTE)],
  [ONLINE_BALANCE_NOTE, () => t('menu.online.balanceNote', ONLINE_BALANCE_NOTE)],
  [ONLINE_SETTING_NOTE, () => t('menu.online.settingNote', ONLINE_SETTING_NOTE)],
  [ONLINE_WORLD_EVENT_NOTE, () => t('menu.online.worldEventNote', ONLINE_WORLD_EVENT_NOTE)],
  [ONLINE_TRAVEL_NOTE, () => t('menu.online.travelNote', ONLINE_TRAVEL_NOTE)],
  [ONLINE_CARRIAGE_NOTE, () => t('menu.online.carriageNote', ONLINE_CARRIAGE_NOTE)],
]);
const noteText = (note) => NOTE_TEXT.get(note)?.() ?? note;
const onlineLockNote = (vendor, key) => (ONLINE_GROUND_VENDORS.includes(vendor) || ONLINE_GROUND_KEYS[vendor]?.includes(key) ? ONLINE_GROUND_NOTE : ONLINE_RULESET_KEYS[vendor]?.includes(key) ? ONLINE_RULESET_NOTE : ONLINE_WORLD_EVENT_VENDORS.includes(vendor) ? ONLINE_WORLD_EVENT_NOTE : ONLINE_TRAVEL_VENDORS.includes(vendor) ? ONLINE_TRAVEL_NOTE : ONLINE_CARRIAGE_VENDORS.includes(vendor) ? ONLINE_CARRIAGE_NOTE : ONLINE_SHARED_NOTE);
const modLockNote = (vendor, key) => (!Object.hasOwn(ONLINE_ROOM_MOD_KEYS[vendor] ?? {}, key) && onlineWholeModKey(vendor, key, undefined, { offline: true }) ? ONLINE_BALANCE_NOTE : onlineLockNote(vendor, key));
function lockDial(ctl, note) {
  for (const b of ctl.querySelectorAll('button')) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); b.title = noteText(note); }
  ctl.title = noteText(note);
}
function lockOnline(b, main, { note = ONLINE_LOCK_NOTE, value = true } = {}) {
  b.textContent = value ? t('menu.online.lockedOn', 'On (online)') : t('menu.online.lockedOff', 'Off (online)');
  b.classList.toggle('on', !!value);
  b.setAttribute('aria-pressed', String(!!value));
  b.disabled = true;
  b.title = noteText(note);
  b.setAttribute('aria-disabled', 'true');
  if (main) main.onclick = null;
}

function prefRow(key, name, note, { onChange = null, home = false } = {}) {
  if (!home) { const moved = featureForControl('prefs', key); if (moved) return movedRow(moved); }
  const row = el('div', 'row');
  row.dataset.opt = key; row.dataset.pref = key;
  const main = el('button', 'row-main');
  main.append(el('div', 'row-name', name));
  if (note) main.append(el('div', 'row-note', note));
  const on = !!getPref(key);
  main.onclick = () => { setPref(key, !on); onChange?.(!on); render(); };
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', `act${on ? ' on' : ''}`, on ? t('menu.toggle.on', 'On') : t('menu.toggle.off', 'Off'));
  b.classList.add('rowact');
  b.setAttribute('aria-pressed', String(on));
  b.onclick = () => { setPref(key, !on); onChange?.(!on); render(); };
  if (onlineForcedPref(key) !== undefined) lockOnline(b, main);
  ctl.append(b, el('span', 'tier live'));
  row.append(ctl);
  return unitOf(row, `${key}=${on}`);
}


function choiceRow(key, name, note, tiers, { home = false, read = null, write = null } = {}) {
  if (!home) { const moved = featureForControl('prefs', key); if (moved) return movedRow(moved); }
  const cur = String(read ? read() : getPref(key));
  const found = tiers.findIndex(([v]) => String(v) === cur);
  const at = found >= 0 ? found : Math.max(0, tiers.findIndex(([v]) => String(v) === String(featureForControl('prefs', key)?.control?.default ?? featureForControl('prefs', key)?.control?.initial)));
  const row = el('div', 'row');
  const main = el('button', 'row-main');
  main.append(el('div', 'row-name', name));
  main.append(el('div', 'row-note', note));
  const step = () => { (write ?? ((v) => setPref(key, v)))(tiers[(at + 1) % tiers.length][0]); render(); };
  main.onclick = step;
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', 'act rowact', tiers[at][1]);
  b.onclick = step;
  if (onlineForcedPref(key) !== undefined) { lockOnline(b, main); b.textContent = t('menu.online.lockedTier', '{tier} (online)', { tier: tiers[at][1] }); }
  ctl.append(b, el('span', 'tier live'));
  row.append(ctl);
  return unitOf(row, `${key}=${at}`);
}

function stepRow(key, name, note, { min, max, step: inc, fmt }) {
  const row = el('div', 'row');
  row.dataset.opt = key; row.dataset.pref = key;
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', name));
  if (note) main.append(el('div', 'row-note', note));
  row.append(main);
  const ctl = el('div', 'ctl');
  const cur = () => { const v = Number(getPref(key)); return Number.isFinite(v) ? v : 1; };
  const val = el('span', 'val', fmt(cur()));
  const step = (delta, label) => {
    const b = el('button', 'step', label);
    b.onclick = () => {
      const next = Math.round(Math.max(min, Math.min(max, cur() + delta)) * 100) / 100;
      setPref(key, next);
      val.textContent = fmt(next);
    };
    return b;
  };
  ctl.append(step(-inc, '\u2039'), val, step(inc, '\u203a'));
  row.append(ctl);
  return unitOf(row, key);
}

function languageRow() {
  const row = el('div', 'row');
  row.dataset.opt = 'language'; row.dataset.pref = 'language';
  const main = el('div', 'row-main');
  const cur = currentLocale();
  main.append(el('div', 'row-name', t('settings.language.name', 'Language')));
  main.append(el('div', 'row-note', t('settings.language.note', 'Sets the language for game text. Takes effect immediately.')));
  if (localeInfo(cur)?.source === 'machine') main.append(el('div', 'row-note', t('settings.language.machine', 'Machine translated')));
  row.append(main);
  const ctl = el('div', 'ctl');
  const sel = el('select', 'act langsel');
  sel.setAttribute('aria-label', t('settings.language.name', 'Language'));
  const offered = availableLocales();
  for (const l of offered.length ? offered : [catalogLocale(BASE_LOCALE)]) {
    if (l.hidden && l.code !== cur) continue;
    const o = el('option', '', l.name === l.englishName ? l.name : `${l.name} (${l.englishName})`);
    o.value = l.code;
    o.lang = l.code === 'qps-ploc' ? BASE_LOCALE : l.code;
    if (l.code === cur) o.selected = true;
    sel.append(o);
  }
  sel.onchange = () => { chooseLanguage(sel.value); };
  ctl.append(sel, el('span', 'tier live'));
  row.append(ctl);
  return row;
}

function translationPackRow() {
  const cur = currentLocale();
  const info = localeInfo(cur);
  if (!info || cur === BASE_LOCALE || info.hidden) return null;
  const pack = info.pack ?? null;
  const row = el('div', 'row');
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('settings.pack.name', 'Translation pack')));
  main.append(el('div', 'row-note', pack
    ? t('settings.pack.installed', '{name}: {tables, plural, one {# table} other {# tables}}, {quests, plural, one {# quest} other {# quests}}, and {books, plural, one {# book} other {# books}}. Replaces the machine translation.', { name: pack.name, tables: pack.counts?.table ?? 0, quests: pack.counts?.quest ?? 0, books: pack.counts?.book ?? 0 })
    : t('settings.pack.none', 'Install a Daggerfall Unity {language} translation from your own files. Nothing is uploaded.', { language: info.name })));
  row.append(main);
  const ctl = el('div', 'ctl');
  const install = el('button', 'act', pack ? t('settings.pack.replace', 'Replace…') : t('settings.pack.install', 'Install…'));
  install.onclick = async () => {
    const ds = await import('../scenes/dataSource.js');
    await ds.pickTranslationPack(cur, info.name);
    render();
  };
  ctl.append(install);
  if (pack) {
    const remove = el('button', 'act', t('settings.pack.remove', 'Remove'));
    remove.onclick = async () => {
      const { removeTranslationPack } = await import('./localeData.js');
      await removeTranslationPack(cur);
      render();
    };
    ctl.append(remove);
  }
  row.append(ctl);
  return row;
}

async function chooseLanguage(code) {
  setPref('language', code);
  setPref('languageOffered', true);
  try {
    const { switchLocale } = await import('./localeData.js');
    await switchLocale(code);
  } catch (err) { console.error('[text] the language could not switch:', err?.message ?? err); }
  render();
}

function languageOffer() {
  if (getPref('languageOffered') || currentLocale() !== BASE_LOCALE) return null;
  const nav = globalThis.navigator;
  const code = localeForBrowser(nav?.languages?.length ? nav.languages : [nav?.language], (c) => availableLocales().some((l) => l.code === c));
  if (!code || !localeTable(code, 'Port_Strings')?.has('lang.offer')) return null;
  const card = el('div', 'px-langoffer');
  card.lang = code;
  card.append(el('div', 'px-langoffer-q', tIn(code, 'lang.offer', 'Play in English?')));
  if (localeInfo(code)?.source === 'machine') card.append(el('div', 'px-langoffer-note', tIn(code, 'lang.offer.machine', 'This is a machine translation and is still being reviewed.')));
  card.append(acts([
    { label: tIn(code, 'lang.offer.yes', 'Yes'), primary: true, onClick: () => { chooseLanguage(code); } },
    { label: tIn(code, 'lang.offer.no', 'No, keep English'), onClick: () => { setPref('languageOffered', true); render(); } },
  ]));
  return card;
}

function slotChoiceRow(key, name, note, choices, current) {
  const row = el('div', 'row');
  row.dataset.opt = key; row.dataset.pref = key;
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', name));
  if (note) main.append(el('div', 'row-note', note));
  row.append(main);
  const ctl = el('div', 'ctl');
  const labelOf = (id) => choices.find(([c]) => c === id)?.[1] ?? id;
  let cur = current();
  const val = el('span', 'val', labelOf(cur));
  const step = (dir, label) => {
    const b = el('button', 'step', label);
    b.onclick = () => { cur = nextTouchButton(cur, dir); setPref(key, cur); val.textContent = labelOf(cur); };
    return b;
  };
  ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
  row.append(ctl);
  return row;
}

function hudScaleRow() {
  const row = el('div', 'row');
  row.dataset.opt = 'hudScale'; row.dataset.pref = 'hudScale';
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('menu.hud.scale', 'Gameplay HUD scale')), el('div', 'row-note', t('menu.hud.scaleNote', 'Compass, bars, and effect icons.')));
  row.append(main);
  const ctl = el('div', 'ctl');
  const val = el('span', 'val', `${hudScaleNow().toFixed(2)}\u00d7`);
  const step = (delta, label) => {
    const b = el('button', 'step', label);
    b.onclick = () => {
      const next = Math.round(Math.max(HUD_SCALE_MIN, Math.min(HUD_SCALE_MAX, hudScaleNow() + delta)) * 20) / 20;
      setPref('hudScale', next);
      val.textContent = `${next.toFixed(2)}\u00d7`;
    };
    return b;
  };
  ctl.append(step(-0.05, '\u2039'), val, step(0.05, '\u203a'));
  row.append(ctl);
  return row;
}

function mapScaleRow() {
  const row = el('div', 'row');
  row.dataset.opt = 'mapScale'; row.dataset.pref = 'mapScale';
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('menu.settings.mapScaleName', 'Map text and icons')), el('div', 'row-note', t('menu.settings.mapScaleNote', 'The world, town and dungeon maps. Auto grows them on screens taller than 1080p.')));
  row.append(main);
  const ctl = el('div', 'ctl');
  const h = () => globalThis.innerHeight || 0;
  const val = el('span', 'val', mapScaleLabel(getPref('mapScale'), h()));
  const step = (dir, label) => {
    const b = el('button', 'step', label);
    b.onclick = () => {
      const next = nextMapScale(getPref('mapScale'), dir);
      setPref('mapScale', next);
      val.textContent = mapScaleLabel(next, h());
    };
    return b;
  };
  ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
  row.append(ctl);
  return row;
}

function hudLayoutRows() {
  const lockRow = el('div', 'row');
  lockRow.dataset.opt = 'hudLock';
  const main = el('button', 'row-main');
  const locked = hudLocked();
  main.append(el('div', 'row-name', t('menu.hud.lock', 'Lock UI')), el('div', 'row-note', locked
    ? t('menu.hud.lockOn', 'Turn this off (or press Alt+U) to move HUD elements.')
    : t('menu.hud.lockOff', 'In-game, drag any HUD element to move it. Double-click it to reset its position.')));
  const flip = () => { setHudLocked(!hudLocked()); render(); };
  main.onclick = flip;
  lockRow.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', `act rowact${locked ? ' on' : ''}`, locked ? t('menu.toggle.on', 'On') : t('menu.toggle.off', 'Off'));
  b.setAttribute('aria-pressed', String(locked));
  b.onclick = flip;
  ctl.append(b, el('span', 'tier live'));
  lockRow.append(ctl);

  const barsRow = el('div', 'row');
  barsRow.dataset.opt = 'hudBars';
  const bmain = el('button', 'row-main');
  const split = hudBarsSplit();
  bmain.append(el('div', 'row-name', t('menu.hud.splitBars', 'Move bars separately')), el('div', 'row-note', split
    ? t('menu.hud.splitBarsOn', 'Each bar moves on its own.')
    : t('menu.hud.splitBarsOff', 'The three bars move as one.')));
  const bflip = () => { setHudBarsSplit(!hudBarsSplit()); render(); };
  bmain.onclick = bflip;
  barsRow.append(bmain);
  const bctl = el('div', 'ctl');
  const bb = el('button', `act rowact${split ? ' on' : ''}`, split ? t('menu.toggle.on', 'On') : t('menu.toggle.off', 'Off'));
  bb.setAttribute('aria-pressed', String(split));
  bb.onclick = bflip;
  bctl.append(bb, el('span', 'tier live'));
  barsRow.append(bctl);

  const resetRow = el('div', 'row');
  resetRow.dataset.opt = 'hudReset';
  const rmain = el('div', 'row-main');
  rmain.append(el('div', 'row-name', t('menu.hud.reset', 'Reset UI')), el('div', 'row-note', t('menu.hud.resetNote', 'Resets every moved HUD element to its default position.')));
  resetRow.append(rmain);
  const rctl = el('div', 'ctl');
  const rb = el('button', 'act rowact', t('menu.hud.resetGo', 'Reset'));
  rb.onclick = () => { resetHudLayout(); rb.textContent = t('menu.hud.resetDone', 'Done'); setTimeout(() => { rb.textContent = t('menu.hud.resetGo', 'Reset'); }, 1200); };
  rctl.append(rb, el('span', 'tier live'));
  resetRow.append(rctl);
  return [lockRow, barsRow, resetRow];
}

function outdoorsTestRow() {
  const test = el('div', 'row');
  const testMain = el('div', 'row-main');
  testMain.append(el('div', 'row-name', t('menu.test.outdoorsName', 'Test the outdoors')));
  testMain.append(el('div', 'row-note', t('menu.test.outdoorsNote', 'Pick a season and weather, then drop into a random town. Nothing is saved, and the console names the town.')));
  const testCtl = el('div', 'ctl');
  const seasonSel = el('select', 'act');
  const SEASONS = [['winter', 'winter', 0], ['spring', 'rain', 90], ['summer', 'summer', 180], ['fall', 'summer', 300]];
  const SEASON_TEXT = { winter: () => t('menu.test.season.winter', 'winter'), spring: () => t('menu.test.season.spring', 'spring'), summer: () => t('menu.test.season.summer', 'summer'), fall: () => t('menu.test.season.fall', 'fall') };
  const WEATHER_TEXT = { sunny: () => t('menu.test.weather.sunny', 'sunny'), cloudy: () => t('menu.test.weather.cloudy', 'cloudy'), overcast: () => t('menu.test.weather.overcast', 'overcast'), fog: () => t('menu.test.weather.fog', 'fog'), rain: () => t('menu.test.weather.rain', 'rain'), thunder: () => t('menu.test.weather.thunder', 'thunder'), snow: () => t('menu.test.weather.snow', 'snow') };
  for (const [label, , day] of SEASONS) { const o = el('option', '', SEASON_TEXT[label]()); o.value = String(day); seasonSel.append(o); }
  const weatherSel = el('select', 'act');
  for (const wn of ['sunny', 'cloudy', 'overcast', 'fog', 'rain', 'thunder', 'snow']) { const o = el('option', '', WEATHER_TEXT[wn]()); o.value = wn; weatherSel.append(o); }
  const go = el('button', 'act primary', t('menu.test.spawn', 'Spawn'));
  go.type = 'button';
  go.addEventListener('click', () => {
    const url = new URL(location.href);
    url.search = '';
    const day = Number(seasonSel.value);
    const archive = SEASONS.find((x) => x[2] === day)?.[1] ?? 'summer';
    for (const [k, v] of [['world', ''], ['spawn', 'random'], ['season', archive], ['day', String(day)], ['weather', weatherSel.value], ['class', '1'], ['novideo', '']]) url.searchParams.set(k, v);
    location.href = url.toString().replace(/=(&|$)/g, '$1');
  });
  testCtl.append(seasonSel, weatherSel, go);
  test.append(testMain, testCtl);
  return test;
}


export const MIDI_OUT_NAME = 'MIDI out';
export const MIDI_OUT_NOTE = 'Play the music on a MIDI synth or device.';
export const MIDI_OUT_NONE = 'This browser has no MIDI.';
export const MIDI_OUT_DENIED = 'MIDI is blocked for this site.';
export const MIDI_OUT_EMPTY = 'No MIDI device connected.';
export const MIDI_OUT_AWAY = 'Not connected. The game’s own synthesizer plays.';
let midiOutList = null;
function portRowsAudio() {
  const can = midiOutSupported();
  const cur = midiOutName();
  const note = !can ? MIDI_OUT_NONE
    : midiOutDenied() ? MIDI_OUT_DENIED
    : midiOutList && !midiOutList.length ? MIDI_OUT_EMPTY
    : cur && midiOutList && !midiOutList.some((o) => o.name === cur) ? MIDI_OUT_AWAY
    : MIDI_OUT_NOTE;
  const row = el('div', 'row');
  row.dataset.opt = 'midiOut'; row.dataset.pref = 'midiOut';
  const main = el('button', 'row-main');
  main.append(el('div', 'row-name', MIDI_OUT_NAME));
  main.append(el('div', 'row-note', note));
  const step = async () => {
    if (!can) return;
    midiOutList = await midiOutputs();
    setMidiOut(nextMidiOut(midiOutName(), midiOutList));
    render();
  };
  main.onclick = step;
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', 'act rowact', cur || t('menu.settings.off', 'Off'));
  b.onclick = step;
  if (!can) b.disabled = true;
  ctl.append(b, el('span', `tier ${can ? 'live' : 'unavailable'}`));
  row.append(ctl);
  return [row, monsterVolumeRow(), companionVolumeRow(), horseVolumeRow(), animalVolumeRow()];
}

export const MONSTER_VOLUME_NAME = 'Monster Volume';
function monsterVolumeRow() {
  return volumeRow('monsterVolume', t('menu.audio.monsterVolume', MONSTER_VOLUME_NAME),
    t('menu.audio.monsterVolumeNote', 'How loud monsters call, strike, and cry out.'));
}
export const COMPANION_VOLUME_NAME = 'Companion Idle Volume';
function companionVolumeRow() {
  return volumeRow('companionVolume', t('menu.audio.companionVolume', COMPANION_VOLUME_NAME),
    t('menu.audio.companionVolumeNote', 'How loud your companions and other players’ companions are while idle. 0% mutes them.'));
}
export const HORSE_VOLUME_NAME = 'Horse Volume';
export const ANIMAL_VOLUME_NAME = 'Animal Volume';
function horseVolumeRow() {
  return volumeRow('horseVolume', t('menu.audio.horseVolume', HORSE_VOLUME_NAME),
    t('menu.audio.horseVolumeNote', 'How loud horses neigh and clop, your own mount included.'));
}
function animalVolumeRow() {
  return volumeRow('animalVolume', t('menu.audio.animalVolume', ANIMAL_VOLUME_NAME),
    t('menu.audio.animalVolumeNote', 'How loud dogs, cats, pigs, and cows call.'));
}
function volumeRow(key, name, note) {
  const row = el('div', 'row');
  row.dataset.opt = key; row.dataset.pref = key;
  const main = el('button', 'row-main');
  main.append(el('div', 'row-name', name));
  main.title = note;
  row.append(main);
  const ctl = el('div', 'ctl');
  const cur = () => { const v = Number(getPref(key)); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; };
  const pct = (v) => `${Math.round(v * 100)}%`;
  const val = el('span', 'val', pct(cur()));
  ctl.append(val);
  for (const [dir, glyph] of [[-1, '\u2039'], [1, '\u203a']]) {
    const b = el('button', 'step', glyph);
    b.setAttribute('aria-label', dir < 0 ? t('menu.settings.less', 'Decrease {name}', { name }) : t('menu.settings.more', 'Increase {name}', { name }));
    b.onclick = (e) => {
      const next = Math.round(Math.max(0, Math.min(1, cur() + dir * (e.shiftKey ? 0.2 : 0.05))) * 100) / 100;
      setPref(key, next);
      val.textContent = pct(next);
    };
    ctl.append(b);
  }
  ctl.append(el('span', 'tier live'));
  row.append(ctl);
  return row;
}

function portRowsControls() {
  const out = [];
  out.push(prefRow('padCursorAssist', t('menu.settings.padCursorAssist', 'Controller cursor assist'),
    t('menu.settings.padCursorAssistNote', 'Eases the controller\u2019s menu cursor onto buttons.')));
  if (!isTouchDevice()) return out;
  const times = (v) => `${v.toFixed(2)}\u00d7`;
  out.push(stepRow('touchLookSensitivity', t('menu.touch.look', 'Look sensitivity'),
    t('menu.touch.lookNote', 'How far a drag turns the camera.'),
    { min: 0.25, max: 4, step: 0.25, fmt: times }));
  out.push(prefRow('touchAnalogStick', t('menu.touch.analog', 'Analog stick'),
    t('menu.touch.analogNote', 'Push farther to move faster and run. When off, any push moves at full speed.')));
  {
    const fixed = getPref('touchStickAnchor') === 'fixed';
    const row = el('div', 'row');
    row.dataset.opt = 'touchStickAnchor'; row.dataset.pref = 'touchStickAnchor';
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', t('menu.touch.stick', 'Stick position')));
    main.append(el('div', 'row-note', fixed
      ? t('menu.touch.stickFixedNote', 'Bottom-left.')
      : t('menu.touch.stickFloatNote', 'Wherever your thumb lands.')));
    const flip = () => { setPref('touchStickAnchor', fixed ? 'float' : 'fixed'); render(); };
    main.onclick = flip;
    row.append(main);
    const ctl = el('div', 'ctl');
    const b = el('button', 'act rowact', fixed ? t('menu.touch.stickFixed', 'Fixed') : t('menu.touch.stickFloat', 'Floating'));
    b.onclick = flip;
    ctl.append(b, el('span', 'tier live'));
    row.append(ctl);
    out.push(row);
  }
  out.push(prefRow('touchGyroLook', t('menu.touch.gyro', 'Gyro aim'),
    t('menu.touch.gyroNote', 'Tilt the phone to aim.'), {
    // iOS grants motion access only from a user gesture, so the request runs inside this click.
    onChange: (on) => { if (on) { try { globalThis.DeviceMotionEvent?.requestPermission?.()?.catch?.(() => {}); } catch { } } },
  }));
  out.push(stepRow('touchGyroSensitivity', t('menu.touch.gyroSensitivity', 'Gyro sensitivity'),
    t('menu.touch.gyroSensitivityNote', 'Camera rotation per degree of device tilt.'),
    { min: 0.25, max: 4, step: 0.25, fmt: times }));
  out.push(prefRow('touchHaptics', t('menu.touch.haptics', 'Haptics'),
    t('menu.touch.hapticsNote', 'A short buzz on button presses, weapon swings, and locks.')));
  {
    const choices = touchButtonChoices();
    const slotNames = [t('menu.touch.slot1', 'Corner button'), t('menu.touch.slot2', 'Second button'), t('menu.touch.slot3', 'Third button')];
    TOUCH_BUTTON_SLOTS.forEach((slot, i) => {
      out.push(slotChoiceRow(slot, slotNames[i],
        i === 0 ? t('menu.touch.slotNote', 'The bottom-right buttons, from the corner in.') : null,
        choices, () => touchButtonSlots(getPref)[i].id));
    });
  }
  out.push(prefRow('touchFullscreen', t('menu.touch.fullscreen', 'Fullscreen on touch'),
    t('menu.touch.fullscreenNote', 'Enters fullscreen on your first tap. On iPhone, add the game to your Home Screen instead.')));
  return out.filter(Boolean);
}

function portRowsInterface({ pause = false } = {}) {
  const out = [];
  if (!pause) out.push(languageRow());
  if (!pause) { const packRow = translationPackRow(); if (packRow) out.push(packRow); }
  out.push(hudScaleRow());
  out.push(mapScaleRow());
  out.push(prefRow('standingAll', t('menu.settings.standingAll', 'Every faction\'s standing'),
    'Show your reputation with every guild, temple, knightly order, kingdom, coven, vampire clan and Daedric Prince on the character sheet\'s Standing page, including ones you don\'t belong to.'));   // EVERY-STANDING
  out.push(...hudLayoutRows());
  {
    const blade = getPref('foeBarStyle') === 'blade';
    const row = el('div', 'row');
    row.dataset.opt = 'foeBarStyle'; row.dataset.pref = 'foeBarStyle';
    const main = el('button', 'row-main');
    main.append(el('div', 'row-name', t('menu.hud.foeBar', 'Target bar')));
    main.append(el('div', 'row-note', blade
      ? t('menu.hud.foeBarBladeNote', 'Twin blades under the compass.')
      : t('menu.hud.foeBarBarNote', 'A plain bar under the compass.')));
    const flip = () => { setPref('foeBarStyle', blade ? 'bar' : 'blade'); render(); };
    main.onclick = flip;
    row.append(main);
    const ctl = el('div', 'ctl');
    const b = el('button', 'act rowact', blade ? t('menu.hud.foeBarBlade', 'Blade') : t('menu.hud.foeBarBar', 'Bar'));
    b.onclick = flip;
    ctl.append(b, el('span', 'tier live'));
    row.append(ctl);
    out.push(row);
  }
  out.push(hitTextRow(), foeIconsRow());
  out.push(prefRow('showFps', t('menu.hud.fps', 'FPS counter'),
    t('menu.hud.fpsNote', 'Frame rate in the top-right corner.')));
  if (!pause) out.push(prefRow('skipStartVideo', skipStartVideoName(), skipStartVideoNote()));
  out.push(...spireAccessRows());
  return out.filter(Boolean);
}

function spireAccessRows() {
  const motion = prefRow('reducedMotion', t('menu.spire.motion.name', 'Reduced motion'), t('menu.spire.motion.note', 'Windows, menus, and the HUD stop sliding, pulsing, and shaking. Your system’s reduced-motion setting does the same.'));
  const palette = choiceRow('dangerPalette', t('menu.spire.palette.name', 'Danger colors'), t('menu.spire.palette.note', 'Colors used for incoming attack outlines, safe ground, and hazards.'),
    EG_DANGER_PALETTE_KEYS.map((k) => [k, EG_DANGER_PALETTES[k].name]));
  const fill = choiceRow('telegraphFill', t('menu.spire.fill.name', 'Danger fill'), t('menu.spire.fill.note', 'How strongly incoming attack areas are filled in. The outline always stays visible.'),
    [[1, '100%'], [0.85, '85%'], [0.7, '70%'], [0.5, '50%']]);
  for (const [row, key] of [[palette, 'dangerPalette'], [fill, 'telegraphFill']]) if (row?.dataset) { row.dataset.opt = key; row.dataset.pref = key; }
  // BUNNYFALL (2026-12-09, accessible boss mining): systems/mine/widowMining.js
  const timed = prefRow('bossTimingPress', t('menu.access.bossTiming.name', 'One-press boss mining'),
    t('menu.access.bossTiming.note', 'At Vaskarra, mine a stuck part with one well-timed press of the activate key instead of a run of quick strikes. A hit does the same damage, and the ring starts again while she stays stuck.'));
  return [motion, palette, fill, timed];
}

export const SKIP_START_VIDEO_NAME = 'Skip start video';
export const SKIP_START_VIDEO_NOTE = 'Go straight to the main menu on startup. Applies on next launch.';
export const skipStartVideoName = () => t('menu.skipVideo.name', SKIP_START_VIDEO_NAME);
export const skipStartVideoNote = () => t('menu.skipVideo.note', SKIP_START_VIDEO_NOTE);

let questRepairSaid = null;
export const QUEST_REPAIR_NOTE = 'Restores missing quest people, items, enemies, and map markers without losing your progress.';
export const QUEST_REPAIR_AWAY = 'Available while playing. Open Settings from the in-game pause menu to repair active quests.';
export const QUEST_REPAIR_ASK = 'Restores missing quest people, items, enemies, and map markers without losing your progress.';
const questRepairNote = () => t('menu.questRepair.note', QUEST_REPAIR_NOTE);
const questRepairAway = () => t('menu.questRepair.away', QUEST_REPAIR_AWAY);
const questRepairAsk = () => t('menu.questRepair.ask', QUEST_REPAIR_ASK);
function portRowsGame({ pause = false } = {}) {
  const can = pause && typeof hooks?.repairQuests === 'function';
  const row = el('div', 'row');
  row.dataset.opt = 'questRepair';
  if (!can) row.dataset.live = '0';
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('menu.questRepair.name', 'Repair active quests')));
  main.append(el('div', 'row-note', can ? (questRepairSaid ?? questRepairNote()) : questRepairAway()));
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', 'act rowact', t('menu.questRepair.go', 'Repair'));
  if (!can) b.disabled = true;
  b.onclick = () => {
    if (!can) return;
    ask(t('menu.questRepair.title', 'Repair Active Quests'), questRepairAsk(), t('menu.questRepair.go', 'Repair'), () => {
      let r = null;
      try { r = hooks.repairQuests(); } catch { r = null; }
      questRepairSaid = r?.text ?? t('menu.questRepair.failed', 'Repair isn’t available here.');
    });
  };
  ctl.append(b, el('span', `tier ${can ? 'live' : 'unavailable'}`));
  row.append(ctl);
  return [row, techniqueMotionRow()];
}
function hitTextRow() {
  const row = choiceRow('hitText', t('menu.hud.hitText', 'Hit text'),
    t('menu.hud.hitTextNote', 'Where the damage number and its labels appear when you hit an enemy.'),
    [['above', t('menu.hud.hitTextAbove', 'Above the enemy')], ['beside', t('menu.hud.hitTextBeside', 'Beside the enemy')],
      ['spread', t('menu.hud.hitTextSpread', 'Spread out')], ['off', t('menu.hud.hitTextOff', 'Off')]]);
  if (row?.dataset) { row.dataset.opt = 'hitText'; row.dataset.pref = 'hitText'; }
  return row;
}
function foeIconsRow() {
  const row = choiceRow('foeIcons', t('menu.hud.foeIcons', 'Enemy bar icons'),
    t('menu.hud.foeIconsNote', 'How an enemy\'s Ward and resistance icons appear on its health bar.'),
    [['centered', t('menu.hud.foeIconsCentered', 'Under the bar')], ['name', t('menu.hud.foeIconsName', 'Beside the name')],
      ['left', t('menu.hud.foeIconsLeft', 'Large, on the left')], ['off', t('menu.hud.foeIconsOff', 'Off')]]);
  if (row?.dataset) { row.dataset.opt = 'foeIcons'; row.dataset.pref = 'foeIcons'; }
  return row;
}
function peerSpellShakeRow() {
  const row = choiceRow('peerSpellShake', t('menu.motion.peerShake.name', "Shake from other players' spells"),
    t('menu.motion.peerShake.note', 'How much other players’ spells shake your view when they land nearby. Your own spells and enemy spells always shake it at full strength.'),
    [[1, t('menu.motion.peerShake.full', 'Full')], [0.5, t('menu.motion.peerShake.half', 'Half')], [0, t('menu.motion.peerShake.off', 'Off')]]);
  if (row?.dataset) { row.dataset.opt = 'peerSpellShake'; row.dataset.pref = 'peerSpellShake'; }
  return row;
}
function spellVisualRows() {
  const tiers = [
    [1, t('menu.spellVisuals.full', 'Full')],
    [REDUCED_VISUAL_INTENSITY, t('menu.spellVisuals.reduced', 'Reduced')],
    [0, t('menu.spellVisuals.off', 'Off')],
  ];
  const spellNote = t('menu.spellVisuals.spellNote', 'Adjust spell particles, flashes, and casting effects.');
  const auraNote = t('menu.spellVisuals.auraNote', 'Adjust worn cosmetic auras on characters.');
  return [
    ['spellVisualsFirstPerson', t('menu.spellVisuals.firstPerson', 'Spell effects in first person'), spellNote],
    ['spellVisualsThirdPerson', t('menu.spellVisuals.thirdPerson', 'Spell effects in third person'), spellNote],
    ['aurasFirstPerson', t('menu.spellVisuals.aurasFirstPerson', 'Auras in first person'), auraNote],
    ['aurasThirdPerson', t('menu.spellVisuals.aurasThirdPerson', 'Auras in third person'), auraNote],
  ].map(([key, name, note]) => {
    const row = choiceRow(key, name, note, tiers, { read: () => visualIntensity(getPref(key)) });
    row.dataset.opt = key;
    row.dataset.pref = key;
    return row;
  });
}
function techniqueMotionRow() {
  const row = choiceRow('techniqueMotion', t('menu.settings.techniqueMotion', 'Technique camera motion'),
    t('menu.settings.techniqueMotionNote', 'How much a weapon technique shakes and tilts the view and dips your hands. On the Enhanced skin, it also sets how far your hands dip when you gather.'),
    [[1, 'Full'], [0.75, '75%'], [0.5, 'Half'], [0.25, 'Low'], [0, 'Off']]);
  if (row?.dataset) { row.dataset.opt = 'techniqueMotion'; row.dataset.pref = 'techniqueMotion'; }
  return row;
}

function drawsFlat(key) { const t = tierOf(key); return t === 'live' || t === 'restart'; }

const TIER_GROUPS = Object.freeze([
  ['stored', () => t('menu.settings.storedTitle', 'Saved for later'), () => t('menu.settings.storedBlurb', 'Saved in your settings file, but not used by the game yet.')],
  ['unavailable', () => t('menu.settings.unavailableTitle', 'Not available here'), () => t('menu.settings.unavailableBlurb', 'Locked by the browser or the game. Each row shows what is used instead.')],
]);

function tierGroup(catId, tier, title, blurb, keys) {
  const open = isOpen(catId, tier);
  const g = el('section', `group${open ? ' open' : ''}`);
  const headBtn = el('button', 'group-head');
  headBtn.setAttribute('aria-expanded', String(open));
  headBtn.append(el('span', 'group-title', title), el('span', 'count', String(keys.length)), el('span', 'group-chev', open ? '\u2212' : '+'));
  headBtn.onclick = () => { setOpen(catId, tier, !open); render(); };
  g.append(headBtn);
  if (open) {
    const body = el('div', 'group-body');
    body.append(el('p', 'note', blurb));
    for (const key of keys) put(body, settingRow(key));
    g.append(body);
  }
  return g;
}


export const MW_CARD_LINE = 'Uses your Morrowind.bsa and Morrowind.esm files to render your character in 3D. These files stay in your browser.';
export const mwCardLine = () => t('menu.mw.line', MW_CARD_LINE);
export function morrowindArmsLine(armState) {
  if (armState?.active) return t('menu.toggle.on', 'On');
  const reason = armState?.reason ?? 'not built';
  return reason === 'not built' || reason === 'unloaded' ? t('menu.mw.buildsLater', 'Builds when you play') : reason;
}
export function morrowindTroubleLines(armState) {
  const out = [];
  if (armState?.notes?.length) out.push(t('menu.mw.notInArms', 'Missing from first-person arms: {notes}', { notes: armState.notes.join('; ') }));
  if (armState?.third && !armState.third.ok) out.push(t('menu.mw.thirdRefused', 'Third person failed at {stage}: {error}', { stage: armState.third.stage, error: armState.third.error }));
  const e = armState?.esm;
  if (e && !e.raceIsThere) {
    out.push(e.racesFound.length ? t('menu.mw.noBody', 'Your files have no "{race}" body (found: {found}).', { race: e.raceWanted, found: e.racesFound.join(', ') })
      : t('menu.mw.noBodyNone', 'Your files have no "{race}" body.', { race: e.raceWanted }));
  }
  return out;
}
export function morrowindCard({ count = morrowindDataCount(), armState = fpArm.status() } = {}) {
  const mw = el('div', 'card');
  mw.append(el('h3', null, t('menu.mw.title', 'Morrowind assets')));
  mw.append(el('p', 'meta', mwCardLine()));
  mw.append(stats([
    [t('menu.mw.data', 'Data'), t('menu.mw.archives', '{n, plural, =0 {none attached} one {# archive attached} other {# archives attached}}', { n: count || 0 })],
    ...(count ? [[t('menu.mw.arms', 'Arms'), morrowindArmsLine(armState)]] : []),
  ]));
  const attach = async () => {
    const ds = await import('../scenes/dataSource.js');
    const n = await ds.pickMorrowindFiles();
    if (n > 0 && playerEntity?.chargenDone) {
      const { buildArmsFor } = await import('../combat/weaponRig.js');
      await buildArmsFor(playerEntity);
    }
    render();
  };
  const actions = [{ label: t('menu.mw.attach', 'Attach data'), primary: !count, onClick: attach }];
  if (count) {
    actions.push({ label: t('menu.mw.remove', 'Remove data'), onClick: () => ask(
      t('menu.mw.removeTitle', 'Remove Morrowind data'),
      t('menu.mw.removeBody', 'Removes the stored Morrowind files from this browser and unloads the 3D arm models. You can attach them again later.'),
      t('menu.packs.removeYes', 'Remove'),
      async () => {
        fpArm.unload();
        const ds = await import('../scenes/dataSource.js');
        await ds.clearStoredMorrowind();
        render();
      },
    ) });
  }
  mw.append(acts(actions));
  for (const line of morrowindTroubleLines(armState)) mw.append(el('p', 'meta', line));
  return mw;
}

function paperdollGraphicsCard() {
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.paperdoll.display', 'Character display')));
  c.append(el('p', 'meta', t('menu.paperdoll.blurb', 'How characters are drawn in third person.')));
  c.append(choiceRow('Graphics.PlayerBody', t('menu.paperdoll.player', 'Your character'),
    t('menu.paperdoll.playerNote', 'Choose whether third-person view shows your front-and-back paperdoll or an eight-direction animated sprite.'),
    [[0, t('mods.eyeOfTheBeholder.option.playerPaperdoll', 'Paperdoll for player')], [1, t('mods.eyeOfTheBeholder.option.playerSprite', '8 directional animated sprite')]],
    { home: true, read: () => modSetting('eye-of-the-beholder', 'Graphics.PlayerBody') ?? 0, write: (v) => setModSetting('eye-of-the-beholder', 'Graphics.PlayerBody', v) }));
  c.append(prefRow('graphics.paperdollback', t('menu.paperdoll.backs', 'Paperdoll backs for other players'), t('menu.paperdoll.backsNote', 'Show the generated rear view when another player turns away from you.'), { home: true }));
  c.append(prefRow('graphics.customskins', t('menu.paperdoll.skins', 'Custom paperdolls of other players'), t('menu.paperdoll.skinsNote', 'Show custom paperdolls worn by other players instead of their default appearance. You can also hide individual players from the Social tab.'), { home: true }));
  return c;
}

function peerSpritesCard() {
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.peers.title', 'Other players')));
  c.append(el('p', 'meta', t('menu.peers.blurb', 'Players without a Morrowind body appear as their chosen sprite or class sprite.')));
  c.append(prefRow('peerClassSprites', t('menu.peers.sprite', 'Animated sprite'), t('menu.peers.spriteNote', 'Show other players as their chosen or class sprite instead of a paperdoll.'), { home: true }));
  c.append(prefRow('peerAttackSounds', t('menu.peers.attack', 'Attack sounds'), t('menu.peers.attackNote', 'Hear other players’ weapon swings and gathering tools.'), { home: true }));
  c.append(prefRow('peerFootsteps', t('menu.peers.footsteps', 'Footstep sounds'), t('menu.peers.footstepsNote', 'Hear other players\u2019 footsteps.'), { home: true }));
  c.append(choiceRow('peerRange', t('menu.peers.range', 'Draw distance'),
    t('menu.peers.rangeNote', 'How far away other players are drawn, though your party and duel opponent always appear. Shorter distances improve performance, but at 150 m you might miss an archer.'),
    PEER_RANGE_TIERS.map((m) => [m, m ? t('menu.peers.metres', '{m} m', { m }) : t('menu.peers.everyone', 'Everyone')]), { home: true, read: () => peerRangeOf(getPref('peerRange')) }));
  c.append(choiceRow('yardRange', t('menu.peers.yards', 'Yard decorations'),
    t('menu.peers.yardsNote', 'How far away other players’ yard decorations are drawn, though your own yard always appears. Shorter distances improve performance in busy towns.'),
    YARD_RANGE_TIERS.map((m) => [m, m ? t('menu.peers.metres', '{m} m', { m }) : t('menu.toggle.off', 'Off')]), { home: true, read: () => yardRangeOf(getPref('yardRange')) }));
  c.append(choiceRow('gateCrowd', t('menu.peers.crowd', 'Players shown at once'),
    t('menu.peers.crowdNote', 'Caps how many other players appear (nearest first), though party members, duel opponents, and anyone you trade, ride, or sail with always show. Unlimited in PvP zones, sieges, the Royal Tourney, and the Arena, except the Burning Court.'),
    GATE_CROWD_TIERS.map((n) => [n, n ? t('menu.peers.nearest', 'Nearest {n}', { n }) : t('menu.peers.everyone', 'Everyone')]), { home: true }));
  c.append(prefRow('acceptStrangerSpells', t('menu.peers.spells', 'Spells from strangers'),
    t('menu.peers.spellsNote', 'Let players outside your party cast healing and protective spells on you.'), { home: true }));
  c.append(prefRow('restWithParty', t('menu.peers.rest', 'Rest with my party'),
    t('menu.peers.restNote', 'When you and a party member within 15 m both take a long rest, you share one night and one ambush roll.'), { home: true }));
  c.append(prefRow('showToTravellers', t('menu.peers.show', 'Show me to travelers in my region'),
    t('menu.peers.showNote', 'When outdoors, players in your region can see you in the world and on the map. Your indoor location is only shared with your party, and this setting is saved on this device.'), { home: true }));
  c.append(el('h3', null, t('menu.chat.title', 'Chat')));
  c.append(choiceRow('chatLang', t('menu.chat.lang', 'Language channel'),
    t('menu.chat.langNote', 'A chat tab for players who speak your language, wherever they are. You can also pick it with /lang.'),
    [['', t('menu.toggle.off', 'Off')], ...Object.entries(CHAT_LANGS).map(([code, name]) => [code, name])], { home: true }));
  c.append(prefRow('chatTrade', t('menu.chat.trade', 'Trade channel'),
    t('menu.chat.tradeNote', 'A chat tab for buying, selling, and trading with players anywhere. You can also join it with /join trade.'), { home: true }));
  c.append(prefRow('chatLfg', t('menu.chat.lfg', 'LFG channel'),
    t('menu.chat.lfgNote', 'A chat tab for finding a group, or filling yours. You can also join it with /join lfg.'), { home: true }));
  c.append(prefRow('chatChannelColours', t('menu.chat.colours', 'Chat colors by channel'),
    t('menu.chat.coloursNote', 'World white, Region green, Company purple, Local gray, Party teal, Language rose, Trade gold, LFG blue.'), { home: true }));
  c.append(choiceRow('chatFont', t('menu.chat.font', 'Chat font'),
    t('menu.chat.fontNote', 'The font the chat is written in. The rest of the game keeps its own text font.'),
    [[CHAT_FONT_SAME, t('menu.chat.fontSame', 'Same as game text')], ...Object.entries(TEXT_FONTS)], { home: true, read: chatFont }));
  if (chatFont() === 'system') c.append(systemFontRow(render));
  c.append(choiceRow('chatTextSize', t('menu.chat.size', 'Chat text size'),
    t('menu.chat.sizeNote', 'Sets the chat text size. You can also change it with the A- and A+ buttons at the top of the chat.'),
    CHAT_TEXT_SIZES.map((n) => [n, t('menu.chat.sizePercent', '{n}%', { n })]), { home: true, read: chatTextSize }));
  c.append(...chatBoxRows(isTouchDevice()));
  c.append(prefRow('chatPingSound', t('menu.chat.ping', 'Chime when someone @mentions you'),
    t('menu.chat.pingNote', 'Lines with @YourName are always marked in gold. This adds a sound.'), { home: true }));
  c.append(prefRow('chatChimeSound', t('menu.chat.chime', 'Chime for new chat messages'),
    t('menu.chat.chimeNote', 'A soft sound when another player says something, so you do not miss it.'), { home: true }));
  return c;
}

function chatBoxRows(touch) {
  const now = chatBoxPreset();
  const tiers = [['small', t('menu.chat.boxSmall', 'Small')], ['medium', t('menu.chat.boxMedium', 'Medium')], ['large', t('menu.chat.boxLarge', 'Large')]];
  if (now === CHAT_BOX_CUSTOM) tiers.push([CHAT_BOX_CUSTOM, t('menu.chat.boxCustom', 'Custom')]);
  const size = touch ? null : choiceRow('chatBox', t('menu.chat.box', 'Chat box size'),
    t('menu.chat.boxNote', 'Dragging an edge or the corner of the chat changes this to Custom.'),
    tiers, { home: true, read: () => now, write: (id) => setChatBoxPreset(id) });
  const row = el('div', 'row');
  row.dataset.opt = 'chatBoxReset';
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', t('menu.chat.reset', 'Reset chat size')),
    el('div', 'row-note', t('menu.chat.resetNote', 'Resets the chat to its usual size and place.')));
  row.append(main);
  const ctl = el('div', 'ctl');
  const b = el('button', 'act rowact', t('menu.hud.resetGo', 'Reset'));
  b.onclick = () => { resetChatBox(); render(); };
  ctl.append(b, el('span', 'tier live'));
  row.append(ctl);
  return touch ? [row] : [size, row];
}

let _storeWait = null;
function waitForTextureStore() {
  if (textureStoreSettled() || _storeWait) return;
  _storeWait = textureStoreRegistered().catch(() => 0).finally(() => { _storeWait = null; render(); });
}

function packsCard() {
  // Attached mods must register before they are listed, and a host may not have registered yet.
  waitForTextureStore();
  installVanillaEnhancedPack();
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.packs.title', 'Replacement packs')));
  c.append(el('p', 'meta', t('menu.packs.blurb', 'Use your own music, sound, and texture packs (.dfmod), stored locally in this browser.')));
  let mods = attachedDfmods();
  const attached = mods.filter((m) => !m.shipped);
  const builtIn = mods.length - attached.length;
  c.append(el('p', 'meta', t('menu.packs.supplied', 'Music files supplied: {music} \u00b7 Texture files supplied: {textures} \u00b7 Sound files supplied: {sounds}', { music: replacementCount(), textures: textureReplacementCount(), sounds: soundReplacementCount() })));
  c.append(stats([
    [t('menu.packs.textureMods', 'Texture mods'), attached.length || builtIn
      ? (builtIn
        ? t('menu.packs.textureModsBuiltIn', '{n} attached \u00b7 {builtIn} built in \u00b7 {inUse} textures in use', { n: attached.length, builtIn, inUse: bundleTextureCount() })
        : t('menu.packs.textureModsAttached', '{n} attached \u00b7 {inUse} textures in use', { n: attached.length, inUse: bundleTextureCount() }))
      : t('menu.packs.none', 'none')],
  ]));
  const remove = (label, title, body, run) => ({ label, onClick: () => ask(title, body, t('menu.packs.removeYes', 'Remove'), async () => {
    try { await run(await import('../scenes/dataSource.js')); } catch (err) { console.warn(`[packs] ${title.toLowerCase()} failed: ${err?.message ?? err}`); }
    render();
  }) });
  c.append(acts([
    { label: t('menu.packs.attachMusic', 'Attach music pack'), onClick: async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickMusicFolder(); render(); } },
    ...(replacementCount() > 0 ? [remove(t('menu.packs.removeMusic', 'Remove music pack'), t('menu.packs.removeMusic', 'Remove music pack'), t('menu.packs.removeMusicBody', 'Removes your custom music files from this browser and restores the original music. Your sound pack is not affected.'), (d) => d.clearStoredMusic())] : []),
    { label: t('menu.packs.attachSound', 'Attach sound pack'), onClick: async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickSoundFolder(); render(); } },
    ...(soundReplacementCount() > 0 ? [remove(t('menu.packs.removeSound', 'Remove sound pack'), t('menu.packs.removeSound', 'Remove sound pack'), t('menu.packs.removeSoundBody', 'Removes your custom sound files from this browser and restores the original sounds. Your music pack is not affected.'), (d) => d.clearStoredSounds())] : []),
    { label: t('menu.packs.attachTexture', 'Attach texture pack'), onClick: async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickTextureFolder(); render(); } },
    ...(textureReplacementCount() > 0 ? [remove(t('menu.packs.removeTexture', 'Remove texture pack'), t('menu.packs.removeTexture', 'Remove texture pack'), t('menu.packs.removeTextureBody', 'Removes your custom texture folder from this browser while keeping attached .dfmod mods. Takes full effect the next time an area loads.'), (d) => d.clearStoredTexturePack())] : []),
  ]));
  const lighting = mods.filter(isIilMod);
  mods = mods.filter((m) => !isIilMod(m));
  c.append(el('h3', null, t('menu.packs.lighting', 'Lighting mod')));
  c.append(el('p', 'meta', t('menu.packs.lightingBlurb', 'Improved Interior Lighting adds warm lighting to buildings and dungeons. Attach its .dfmod file, then turn it on in {path}.', { path: optionPath('feat:modded-lighting') })));
  for (const m of lighting) {
    const row = el('div', 'card');
    row.append(el('p', null, `${m.title}${m.version ? ` ${m.version}` : ''}${m.author ? ` \u00b7 ${m.author}` : ''}`));
    row.append(el('p', 'meta', m.error ? t('menu.packs.notWorking', 'Not working: {error}.', { error: m.error }) : t('menu.packs.attached', 'Attached.')));
    row.append(acts([remove(t('menu.packs.removeYes', 'Remove'), t('menu.packs.removeMod', 'Remove {mod}', { mod: m.title }), t('menu.packs.removeLightingBody', 'Removes {mod} from this browser and restores your previous lighting.', { mod: m.title }), (d) => d.removeStoredDfmod(m.key))]));
    c.append(row);
  }
  if (!lighting.length) c.append(acts([{ label: t('menu.packs.attachLighting', 'Attach lighting mod'), primary: true, onClick: async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickLightingModFiles(); render(); } }]));
  mods = modPackSections(c, mods, remove);
  c.append(el('h3', null, t('menu.packs.dfmods', 'Texture mods (.dfmod)')));
  const sameTitle = (t) => String(t ?? '').replace(/\b90s\b/i, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const seen = new Map();
  for (const m of mods) { const k = sameTitle(m.title); seen.set(k, (seen.get(k) ?? 0) + 1); }
  if ([...seen.values()].some((n) => n > 1)) c.append(el('p', 'meta', t('menu.packs.twoVersions', 'Two versions of the same mod are attached (such as DREAM and DREAM 90s). Only one is used per texture, but both consume memory, so remove one.')));
  c.append(el('p', 'meta', t('menu.packs.dfmodsBlurb', 'Attach one or more Daggerfall Unity .dfmod texture mods such as DREAM (mod scripts do not run). Vanilla Enhanced is built in, and attaching your own copy overrides it.')));
  if (mods.length > 1) c.append(el('p', 'meta', t('menu.packs.loadOrder', 'Load order: when two mods replace the same texture, the later one takes priority. Mods always load after any mods they depend on.')));
  if (!textureStoreSettled()) c.append(el('p', 'meta', t('menu.packs.reading', 'Loading attached texture mods...')));
  for (const m of mods) {
    const row = el('div', 'card');
    row.append(el('p', null, `${m.title}${m.version ? ` ${m.version}` : ''}${m.author ? ` \u00b7 ${m.author}` : ''}`));
    row.append(el('p', 'meta', m.shipped
      ? (m.enabled ? t('menu.packs.shipped', 'Ships with the game \u00b7 {n} textures', { n: m.textures }) : t('menu.packs.shippedOff', 'Ships with the game \u00b7 {n} textures \u00b7 switched off', { n: m.textures }))
      : (m.enabled ? t('menu.packs.inBundle', '{n} textures in the bundle', { n: m.textures }) : t('menu.packs.inBundleOff', '{n} textures in the bundle \u00b7 switched off', { n: m.textures }))));
    if (m.error) row.append(el('p', 'meta', t('menu.packs.notWorking', 'Not working: {error}.', { error: m.error })));
    row.append(acts([
      { label: m.enabled ? t('menu.packs.switchOff', 'Switch off') : t('menu.packs.switchOn', 'Switch on'), onClick: () => { setDfmodEnabled(m.key, !m.enabled); render(); } },
      ...(m.shipped ? [] : [remove(t('menu.packs.removeYes', 'Remove'), t('menu.packs.removeMod', 'Remove {mod}', { mod: m.title }), t('menu.packs.removeModBody', 'Removes {mod} from this browser. Takes full effect the next time an area loads.', { mod: m.title }), (d) => d.removeStoredDfmod(m.key))]),
    ]));
    c.append(row);
  }
  for (const u of unregisteredDfmods()) {
    const row = el('div', 'card');
    row.append(el('p', null, u.fileName));
    row.append(el('p', 'meta', u.state === 'indexing' ? t('menu.packs.indexing', 'Reading mod file. It will be added to the load order when finished.')
      : u.state === 'nomods' ? t('menu.packs.nomods', 'Not loaded: this page was opened with ?nomods.') : t('menu.packs.notWorking', 'Not working: {error}.', { error: u.error })));
    row.append(acts([remove(t('menu.packs.removeYes', 'Remove'), t('menu.packs.removeMod', 'Remove {mod}', { mod: u.fileName }), t('menu.packs.removeModBody', 'Removes {mod} from this browser. Takes full effect the next time an area loads.', { mod: u.fileName }), (d) => d.removeStoredDfmod(u.key))]));
    c.append(row);
  }
  const cap = dfmodMaxSize();
  const detailLabel = Number.isFinite(cap) ? t('menu.packs.detailPx', '{px} px', { px: cap }) : t('menu.packs.detailFull', 'full');
  const nextDetail = () => { const i = DFMOD_DETAIL.indexOf(Number.isFinite(cap) ? cap : 0); return DFMOD_DETAIL[(i + 1) % DFMOD_DETAIL.length]; };
  c.append(el('p', 'meta', t('menu.packs.detailNote', 'Texture detail ({detail}): higher settings look sharper but use more memory and load slower, and "full" can run out of memory with HD packs. Changes apply to newly loaded areas.', { detail: detailLabel })));
  c.append(acts([
    { label: t('menu.packs.detail', 'Texture detail: {detail}', { detail: detailLabel }), onClick: () => { setPref('dfmodTextureDetail', nextDetail()); render(); } },
    { label: t('menu.packs.addDfmods', 'Add texture mods'), primary: !mods.some((m) => !m.shipped), onClick: async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickDfmodFiles(); render(); } },
    ...(mods.filter((m) => !m.shipped).length + unregisteredDfmods().length > 1 ? [remove(t('menu.packs.removeAllDfmods', 'Remove all texture mods'), t('menu.packs.removeAllDfmods', 'Remove all texture mods'), t('menu.packs.removeAllDfmodsBody', 'Removes all attached .dfmod texture mods from this browser while keeping built-in ones. Takes full effect the next time an area loads.'), (d) => d.clearStoredDfmods())] : []),
  ]));
  return c;
}

function modPackSections(c, mods, remove) {
  const pdeGuid = MOD_PACKS.pde.guid;
  const owned = (id) => new Set(modPackManifest(id)?.dfmods ?? []);
  const pdeKeys = owned('pde'), weebKeys = owned('weeberfall');
  const pdeMods = mods.filter((m) => !m.shipped && (pdeKeys.has(m.key) || m.guid === pdeGuid));
  const weebMods = mods.filter((m) => !m.shipped && weebKeys.has(m.key));
  const pick = (id) => async () => { const ds = await import('../scenes/dataSource.js'); await ds.pickModPack(id); render(); };
  const modLine = (m) => `${m.title}${m.version ? ` ${m.version}` : ''} \u00b7 ${m.enabled ? t('menu.packs.inBundle', '{n} textures in the bundle', { n: m.textures }) : t('menu.packs.inBundleOff', '{n} textures in the bundle \u00b7 switched off', { n: m.textures })}`;
  c.append(el('h3', null, t('menu.packs.pde', 'Paperdoll Enhanced')));
  c.append(el('p', 'meta', t('menu.packs.pdeBlurb', 'Adds hand-drawn female paperdolls for heads, bodies, clothing, and armor, while male characters keep the classic art. Select the downloaded mod archive (.7z, .zip, or .dfmod).')));
  if (pdeMods.length) {
    const row = el('div', 'card');
    for (const m of pdeMods) row.append(el('p', null, modLine(m)));
    if (pdeMods.some((m) => m.error)) row.append(el('p', 'meta', t('menu.packs.notWorking', 'Not working: {error}.', { error: pdeMods.find((m) => m.error).error })));
    row.append(prefRow('pdeFillGaps', t('menu.packs.pdeFill', 'Fill in missing pieces'), t('menu.packs.pdeFillNote', 'Some helmets, shields, and chain greaves lack art in some metals, and two Formal Brassiere styles have none. When enabled, the mod’s art is recolored to fill them (brassieres borrow a neighboring style) instead of using classic art.'), { home: true }));
    row.append(acts([remove(t('menu.packs.removeYes', 'Remove'), t('menu.packs.removeMod', 'Remove {mod}', { mod: MOD_PACKS.pde.title }), t('menu.packs.removeModBody', 'Removes {mod} from this browser. Takes full effect the next time an area loads.', { mod: MOD_PACKS.pde.title }), (d) => d.removeModPack('pde'))]));
    c.append(row);
  } else c.append(acts([{ label: t('menu.packs.attachPde', 'Attach Paperdoll Enhanced'), primary: true, onClick: pick('pde') }]));
  const weeb = modPackManifest('weeberfall');
  const counts = flatReplacerCounts();
  c.append(el('h3', null, t('menu.packs.weeb', 'Weeberfall')));
  c.append(el('p', 'meta', t('menu.packs.weebBlurb', 'Replaces textures and townsfolk with Weeberfall art, taking priority over Paperdoll Enhanced when both cover the same item. Select the downloaded archive (.zip, .7z, or .dfmod), plus the Flat Replacements download if separate.')));
  if (weeb) {
    const row = el('div', 'card');
    for (const m of weebMods) row.append(el('p', null, modLine(m)));
    if (weeb.loose?.length) row.append(el('p', 'meta', t('menu.packs.weebLoose', '{n} loose textures', { n: weeb.loose.length })));
    row.append(el('p', 'meta', counts.base
      ? t('menu.packs.weebFlats', '{n} townsfolk replacements', { n: counts.base })
      : t('menu.packs.weebNoFlats', 'No townsfolk replacements attached yet. Add the Flat Replacements files from the main archive or a separate download.')));
    if (!weebMods.length && !weeb.loose?.length) row.append(el('p', 'meta', t('menu.packs.weebNoArt', 'Main texture art is not attached yet. Add the download containing the .dfmod file.')));
    if (weeb.addon?.length) {
      row.append(prefRow(DIBELLAN_PREF, t('menu.packs.dibellan', 'Dibellan Degeneracy'), t('menu.packs.dibellanNote', 'Applies {n} adult townsfolk replacements from the add-on using Weeberfall art (one add-on entry is omitted). Changes take effect the next time you enter a building.', { n: counts.addon }), { home: true, onChange: (on) => setDibellanOn(on) }));
    } else row.append(el('p', 'meta', t('menu.packs.dibellanMissing', 'The Dibellan Degeneracy add-on is not attached. Attach its .zip archive to enable its switch here.')));
    row.append(acts([
      { label: t('menu.packs.weebAdd', 'Add Weeberfall files'), onClick: pick('weeberfall') },
      remove(t('menu.packs.removeYes', 'Remove'), t('menu.packs.removeMod', 'Remove {mod}', { mod: MOD_PACKS.weeberfall.title }), t('menu.packs.removeModBody', 'Removes {mod} from this browser. Takes full effect the next time an area loads.', { mod: MOD_PACKS.weeberfall.title }), (d) => d.removeModPack('weeberfall')),
    ]));
    c.append(row);
  } else c.append(acts([{ label: t('menu.packs.attachWeeb', 'Attach Weeberfall'), primary: true, onClick: pick('weeberfall') }]));
  return mods.filter((m) => !pdeMods.includes(m) && !weebMods.includes(m));
}

function nightSoundsCard() {
  const c = el('div', 'card');
  c.append(el('h3', null, t('menu.night.title', 'Night sounds')));
  c.append(prefRow('nightCrickets', t('menu.night.crickets', 'Crickets'), t('menu.night.cricketsNote', 'Outdoors on clear nights.'), { home: true }));
  c.append(prefRow('distantHowl', t('menu.night.howl', 'Distant howl'), t('menu.night.howlNote', 'Near graveyards.'), { home: true }));
  return c;
}

function modRow(vendor, key, def, { name = null, note = null, home = false } = {}) {
  if (!home) { const moved = featureForControl('mods', key, vendor); if (moved) return movedRow(moved); }
  const row = el('div', 'row');
  const main = el('div', 'row-main');
  main.append(el('div', 'row-name', name ?? key.replace(/([a-z])([A-Z])/g, '$1 $2')));
  main.append(el('div', 'meta', note ?? def.description));
  row.append(main);
  const ctl = el('div', 'ctl');
  if (isChoiceKey(def)) {
    const val = el('span', 'val', def.options[modSetting(vendor, key)]);
    const step = (delta, label) => {
      const b = el('button', 'step', label);
      b.onclick = () => { const n = def.options.length; val.textContent = def.options[setModSetting(vendor, key, (modSetting(vendor, key) + delta + n) % n)]; };
      return b;
    };
    ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
  } else if (isTextKey(def)) {
    const b = el('button', 'act rowact', modSetting(vendor, key));
    b.onclick = () => {
      b.textContent = t('mods.pane.pressKey', 'press a key');
      if (textKeyCapture) removeEventListener('keydown', textKeyCapture, true);
      const onKey = (e) => {
        e.preventDefault(); e.stopPropagation();
        removeEventListener('keydown', onKey, true);
        textKeyCapture = null;
        const name = e.code === 'Escape' ? null : keyCodeForDomCode(e.code);
        b.textContent = name ? setModSetting(vendor, key, name) : modSetting(vendor, key);
      };
      textKeyCapture = onKey;
      addEventListener('keydown', onKey, true);
    };
    const clear = el('button', 'act ctl-clear', '\u2715');
    clear.setAttribute('type', 'button');
    clear.title = t('mods.pane.clearKey', 'Clear this key');
    clear.onclick = () => { b.textContent = setModSetting(vendor, key, KEYCODE_NONE); };
    ctl.append(b, clear);
  } else if (isTupleKey(def)) {
    const pair = () => modSetting(vendor, key);
    const stepOf = def.tuple === 'int' ? 1 : (def.step ?? 0.1);
    for (const i of [0, 1]) {
      const val = el('span', 'val', String(pair()[i]));
      const step = (delta, label) => {
        const b = el('button', 'step', label);
        b.onclick = () => { const cur = [...pair()]; cur[i] += delta * stepOf; val.textContent = String(setModSetting(vendor, key, cur)[i]); };
        return b;
      };
      ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
    }
  } else if (isFloatKey(def)) {
    const val = el('span', 'val', String(modSetting(vendor, key)));
    const step = (delta, label) => {
      const b = el('button', 'step', label);
      b.onclick = () => { val.textContent = String(setModSetting(vendor, key, modSetting(vendor, key) + delta * (def.step ?? 0.1))); };
      return b;
    };
    ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
  } else if (isIntKey(def)) {
    const val = el('span', 'val', String(modSetting(vendor, key)));
    const step = (delta, label) => {
      const b = el('button', 'step', label);
      b.onclick = () => { val.textContent = String(setModSetting(vendor, key, modSetting(vendor, key) + delta)); };
      return b;
    };
    ctl.append(step(-1, '\u2039'), val, step(1, '\u203a'));
  } else {
    const on = modSetting(vendor, key);
    const b = el('button', 'act rowact', on ? t('menu.toggle.on', 'On') : t('menu.toggle.off', 'Off'));
    b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', String(!!on));
    b.onclick = () => { setModSetting(vendor, key, !modSetting(vendor, key)); render(); };
    const ground = onlineModSetting(vendor, key);
    if (ground !== undefined) lockOnline(b, null, { note: modLockNote(vendor, key), value: ground });
    ctl.append(b);
  }
  if ((isChoiceKey(def) || isTextKey(def) || isTupleKey(def) || isFloatKey(def) || isIntKey(def)) && onlineModSetting(vendor, key) !== undefined) lockDial(ctl, modLockNote(vendor, key));
  row.append(ctl);
  return row;
}

export function tileStates(f) {
  const c = resolveControl(f);
  if (c.store === 'prefs') {
    const locked = onlineForcedPref(c.key) !== undefined;
    if (c.tiers) {
      const cur = String(c.read ? c.read() : getPref(c.key));
      const fallback = Math.max(0, c.tiers.findIndex(([v]) => String(v) === String(c.default ?? c.initial)));
      const found = c.tiers.findIndex(([v]) => String(v) === cur);
      const at = found >= 0 ? found : fallback;
      return { labels: c.tiers.map(([, l]) => l), at, locked,
        set: (i) => { (c.write ?? ((v) => setPref(c.key, v)))(c.tiers[i][0]); TILE_AFTER[c.key]?.(); } };
    }
    return { labels: ['Off', 'On'], shown: toggleWords(), at: getPref(c.key) ? 1 : 0, locked,
      set: (i) => { setPref(c.key, i === 1); TILE_AFTER[c.key]?.(); } };
  }
  if (c.store === 'settings') {
    const [sec, k] = c.key.split('/');
    const raw = effective()[sec]?.[k];
    const w = widgetFor(c.key);
    if (w === 'switch') {
      return { labels: ['Off', 'On'], shown: toggleWords(), at: raw === 'True' ? 1 : 0, locked: false,
        set: (i) => write(c.key, i === 1 ? 'True' : 'False') };
    }
    if (w === 'enum' && ENUM_LAW[c.key]?.encode === 'index') {
      const vals = ENUM_LAW[c.key].values;
      const i = parseInt(raw, 10);
      return { labels: vals, shown: enumWords(c.key), at: Number.isInteger(i) && i >= 0 && i < vals.length ? i : 0, locked: false,
        set: (n) => write(c.key, String(n)) };
    }
    return null;
  }
  const on = modSetting(c.vendor, c.key) === true || modSetting(c.vendor, c.key) === 'True';
  return { labels: ['Off', 'On'], shown: toggleWords(), at: on ? 1 : 0,
    locked: onlineForcedModSetting(c.vendor, c.key) !== undefined,
    set: (i) => setModSetting(c.vendor, c.key, i === 1) };
}
const toggleWords = () => [t('menu.toggle.off', 'Off'), t('menu.toggle.on', 'On')];

export const OFF_LABEL = 'Off';

export function classicSegment(f, st) {
  const c = resolveControl(f);
  if (c?.classic !== undefined) {
    const i = c.store === 'settings' ? c.classic : (c.tiers ?? []).findIndex(([v]) => String(v) === String(c.classic));
    return i >= 0 && i < st.labels.length ? i : -1;
  }
  return st.labels.indexOf(OFF_LABEL);
}

const rebuildMorrowindBody = async () => {
  if (!morrowindDataCount() || !playerEntity?.chargenDone) return;
  const { buildArmsFor } = await import('../combat/weaponRig.js');
  await buildArmsFor(playerEntity);
  render();
};
const TILE_AFTER = Object.freeze({
  mwSheathing: rebuildMorrowindBody,
  mwSteelHelm: rebuildMorrowindBody,
  mwBeastFeet: rebuildMorrowindBody,
  mwBeastHelm: rebuildMorrowindBody,
});

/**
 * @param {{labels: string[], at: number}} st
 * @returns {{off: number, switch: boolean, on: boolean}}
 */
export function barReading(st) {
  const off = st.labels.indexOf(OFF_LABEL);
  return { off, switch: off >= 0, on: off < 0 || st.at !== off };
}

// What a row's name says when its bar refuses a press: online for an online lock, else the row's own reason it has no
// effect now (its `inactive()`), or null when the bar takes a press.
const lockWords = (st, f) => (st?.locked ? t('menu.features.onlineLock', 'online') : (f.inactive?.() ?? null));

// With `lockText` (lockWords) the bar is drawn but refuses a press.
function segBar(st, label, lockText = null) {
  const r = barReading(st);
  const seg = el('div', `ft-seg${r.switch ? ' ft-seg-switch' : ''}${st.locked || lockText ? ' locked' : ''}`);
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', label);
  st.labels.forEach((L, i) => {
    const b = el('button', `ft-segb${i === r.off ? ' off' : ''}`, st.shown?.[i] ?? L);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === st.at));
    if (st.locked || lockText) {
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
      b.title = st.locked ? noteText(ONLINE_LOCK_NOTE) : lockText;
    } else {
      b.onclick = (e) => { e.stopPropagation(); st.set(i); render(); };
    }
    seg.append(b);
  });
  return seg;
}

let featureOpen = null;

export function featureTile(f) {
  const c = resolveControl(f);
  const st = tileStates(f);
  const lockText = lockWords(st, f);
  const tile = el('div', `ft-tile${pickedFeature === f.id ? ' sel' : ''}`);
  tile.id = `opt-${f.id}`;
  tile.dataset.fid = f.id;
  tile.dataset.on = st && barReading(st).on ? '1' : '0';
  if (st?.locked) tile.dataset.locked = '1';

  const main = el('button', 'ft-tile-main');
  main.type = 'button';
  main.append(el('div', 'ft-tile-name', f.title));
  const meta = el('div', 'ft-tile-meta');
  for (const k of KIND_ORDER) if (f.kinds.includes(k)) meta.append(el('span', `kind ${k}`, KINDS[k].label));
  if (lockText) meta.append(el('span', 'ft-tile-lock', lockText));
  main.append(meta);
  main.onclick = () => { pickedFeature = f.id; pickedKey = null; sheetOpen = true; render(); };
  tile.append(main);

  const ctl = el('div', 'ft-tile-ctl');
  if (st) ctl.append(segBar(st, f.title, lockText));
  else ctl.append(featureRow(f));
  tile.append(ctl);

  const vendor = c.store === 'mods' ? c.vendor
    : (Array.isArray(c.also) ? c.also.find((a) => a.store === 'mods')?.vendor : null) ?? null;
  if (vendor) {
    const mods = modModules(vendor);
    const dials = modDials(vendor);
    const keys = modKeyRows(vendor, bindings());
    if (mods.length || dials.length || keys.length) {
      const open = featureOpen === f.id;
      const b = el('button', 'ft-tile-more');
      b.type = 'button';
      b.setAttribute('aria-expanded', String(open));
      b.append(el('span', `ft-tile-car${open ? ' open' : ''}`, '\u203a'), document.createTextNode(' '
        + [mods.length ? t('menu.features.modules', '{n, plural, one {# module} other {# modules}}', { n: mods.length }) : '', dials.length ? t('menu.features.dials', '{n, plural, one {# dial} other {# dials}}', { n: dials.length }) : '',
          keys.length ? t('menu.features.keys', '{n, plural, one {# key} other {# keys}}', { n: keys.length }) : '']
          .filter(Boolean).join(' \u00b7 ')));
      b.onclick = (e) => { e.stopPropagation(); featureOpen = open ? null : f.id; render(); };
      tile.append(b);
      if (open) tile.append(featureDrawer(vendor, mods, dials, keys));
    }
  }
  const parts = c.store === 'prefs' && Array.isArray(c.parts) ? c.parts : [];
  if (parts.length) {
    const open = featureOpen === f.id;
    const b = el('button', 'ft-tile-more');
    b.type = 'button';
    b.setAttribute('aria-expanded', String(open));
    b.append(el('span', `ft-tile-car${open ? ' open' : ''}`, '\u203a'), document.createTextNode(` ${parts.map((pt) => pt.label).join(' \u00b7 ')}`));
    b.onclick = (e) => { e.stopPropagation(); featureOpen = open ? null : f.id; render(); };
    tile.append(b);
    if (open) tile.append(featurePartsDrawer(parts));
  }
  return st && featureOpen !== f.id ? unitOf(tile, `${f.id}|${st.at}|${st.locked}`) : tile;
}

export const FEATURE_KEYS_NOTE = 'Keys are changed in Settings \u203a Controls.';
export const featureKeysNote = () => t('menu.features.keysNote', FEATURE_KEYS_NOTE);
function openControls() {
  category = 'controls';
  optQuery = ''; optFilter = 'all';
  optScrollTo = 'sec-controls-bindings';
  go('settings');
}

function featurePartsDrawer(parts) {
  const d = el('div', 'ft-tile-drawer');
  d.onclick = (e) => e.stopPropagation();
  const chips = parts.filter((pt) => !pt.tiers);
  if (chips.length) {
    const box = el('div', 'ft-chipset');
    for (const pt of chips) {
      const on = getPref(pt.key) !== false;
      const b = el('button', 'ft-mchip', pt.label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      if (onlineForcedPref(pt.key) !== undefined) { b.disabled = true; b.title = noteText(ONLINE_LOCK_NOTE); }
      else b.onclick = () => { setPref(pt.key, !on); render(); };
      box.append(b);
    }
    d.append(box);
  }
  for (const pt of parts.filter((x) => x.tiers)) {
    d.append(el('div', 'ft-drawer-label', pt.label));
    const cur = String(getPref(pt.key));
    d.append(segBar({ labels: pt.tiers.map(([, l]) => l), at: Math.max(0, pt.tiers.findIndex(([v]) => String(v) === cur)),
      locked: onlineForcedPref(pt.key) !== undefined, set: (i) => setPref(pt.key, pt.tiers[i][0]) }, pt.label));
  }
  return d;
}

export const FEATURES_RESTORE_PREF = 'featuresRestore';
export const ALL_OFF_ASK = 'Turns off every mod and enhancement. Use Restore to bring back your previous settings.';
export const allOffAsk = () => t('menu.features.allOffAsk', ALL_OFF_ASK);
export function allOffPlan(list = FEATURES) {
  const plan = [];
  for (const f of list) {
    const st = tileStates(f);
    if (!st || st.locked) continue;
    const to = classicSegment(f, st);
    if (to >= 0 && to !== st.at) plan.push({ f, st, to });
  }
  return plan;
}
export function featuresAllOff(list = FEATURES) {
  const plan = allOffPlan(list);
  const saved = getPref(FEATURES_RESTORE_PREF);
  const keep = saved && typeof saved === 'object' ? { ...saved } : {};
  for (const { f, st } of plan) if (!Object.hasOwn(keep, f.id)) keep[f.id] = st.labels[st.at];
  for (const { st, to } of plan) st.set(to);
  if (Object.keys(keep).length) setPref(FEATURES_RESTORE_PREF, keep);
  return plan.length;
}
export function featuresRestore(list = FEATURES) {
  const keep = getPref(FEATURES_RESTORE_PREF);
  let n = 0;
  if (keep && typeof keep === 'object') {
    for (const f of list) {
      if (!Object.hasOwn(keep, f.id)) continue;
      const st = tileStates(f);
      if (!st || st.locked) continue;
      const i = st.labels.indexOf(keep[f.id]);
      if (i >= 0 && i !== st.at) { st.set(i); n++; }
    }
  }
  setPref(FEATURES_RESTORE_PREF, null);
  return n;
}

export function defaultSegment(f, st) {
  const c = resolveControl(f);
  let i = -1;
  if (c.store === 'prefs') {
    const d = c.default ?? c.initial ?? PREF_DEFAULTS[c.key];
    i = c.tiers ? c.tiers.findIndex(([v]) => String(v) === String(d)) : (d ? 1 : 0);
  } else if (c.store === 'settings') {
    const [sec, k] = c.key.split('/');
    const d = defaultOf(sec, k);
    i = widgetFor(c.key) === 'switch' ? (d === 'True' ? 1 : 0) : parseInt(d, 10);
  } else {
    const d = MOD_SETTINGS[c.vendor]?.keys?.[c.key]?.default;
    i = d === true || d === 'True' ? 1 : 0;
  }
  return Number.isInteger(i) && i >= 0 && i < st.labels.length ? i : -1;
}
export function featuresDefaults(list = FEATURES, { spendKeep = true } = {}) {
  let n = 0;
  for (const f of list) {
    const st = tileStates(f);
    if (st && !st.locked) {
      const to = defaultSegment(f, st);
      if (to >= 0 && to !== st.at) { st.set(to); n++; }
    }
    const c = resolveControl(f);
    for (const pt of c?.parts ?? []) {
      if (onlineForcedPref(pt.key) !== undefined || !Object.hasOwn(PREF_DEFAULTS, pt.key)) continue;
      if (String(getPref(pt.key)) !== String(PREF_DEFAULTS[pt.key])) { setPref(pt.key, PREF_DEFAULTS[pt.key]); n++; }
    }
    const vendor = c?.store === 'mods' ? c.vendor : (Array.isArray(c?.also) ? c.also.find((a) => a.store === 'mods')?.vendor : null) ?? null;
    for (const key of vendor ? [...modModules(vendor), ...modDials(vendor)] : []) {
      const def = MOD_SETTINGS[vendor].keys[key];
      if (onlineModSetting(vendor, key) !== undefined || JSON.stringify(modSetting(vendor, key)) === JSON.stringify(def.default)) continue;
      setModSetting(vendor, key, def.default); n++;
    }
  }
  if (spendKeep) setPref(FEATURES_RESTORE_PREF, null);
  return n;
}

function featureDrawer(vendor, mods, dials, keys = []) {
  const d = el('div', 'ft-tile-drawer');
  d.onclick = (e) => e.stopPropagation();
  if (keys.length) {
    d.append(el('div', 'ft-drawer-label', t('menu.features.keysLabel', 'Keys')));
    for (const k of keys) {
      const row = el('div', 'row ft-keyrow');
      const main = el('div', 'row-main');
      main.append(el('div', 'row-name', k.label));
      row.append(main);
      const ctl = el('div', 'ctl');
      ctl.append(el('span', 'val ft-key', k.key));
      row.append(ctl);
      d.append(row);
    }
    const to = el('button', 'act ft-keys-to', t('menu.features.toControls', 'Change in Controls'));
    to.type = 'button';
    to.title = featureKeysNote();
    to.onclick = () => openControls();
    d.append(to);
  }
  if (mods.length) {
    d.append(el('div', 'ft-drawer-label', t('menu.features.modulesLabel', 'Modules')));
    const box = el('div', 'ft-chipset');
    for (const key of mods) {
      const on = modSetting(vendor, key) === true;
      const b = el('button', 'ft-mchip', key.slice('Modules.'.length).replace(/([a-z])([A-Z])/g, '$1 $2'));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.onclick = () => { setModSetting(vendor, key, !on); render(); };
      box.append(b);
    }
    d.append(box);
  }
  if (dials.length) {
    d.append(el('div', 'ft-drawer-label', t('menu.features.dialsLabel', 'Dials')));
    for (const key of dials) d.append(modRow(vendor, key, MOD_SETTINGS[vendor].keys[key], { home: true }));
  }
  return d;
}

const ovhAt = {};
function overhaulPicture(p, o, inUse) {
  const pic = el('div', 'look-pic');
  pic.dataset.look = o.id;
  const grim = p.id === 'ui' && o.theme?.family === 'parchment' && !o.theme.canvasPack;
  const pack = p.id === 'ui' && o.theme?.family === 'parchment' ? UI_PACKS.grimoire : null;
  if (pack) {
    const img = el('img');
    img.alt = grim ? t('menu.ovh.packAltDesk', '{look} desk screen', { look: o.name }) : t('menu.ovh.packAlt', '{look} inventory screen', { look: o.name });
    img.loading = 'lazy';
    img.src = packUrl(pack, grim ? 'Img/BIOG00I0.IMG.png' : 'Img/INVE00I0.IMG.png');
    pic.append(img);
  } else {
    const em = el('div', 'look-emblem', o.name);
    em.append(el('small', null, p.title.replace(/ Overhaul$/, '')));
    pic.append(em);
  }
  if (inUse) pic.append(el('span', 'look-badge', t('menu.ovh.inUse', 'In use')));
  return pic;
}
let fontFamiliesSeen = null;
const fontsPickBelow = (n) => t('menu.font.pickBelow', '{n, plural, one {# font (pick below)} other {# fonts (pick one below)}}', { n });
// True while a pick repaints, because the focus handed back to the field must not reopen the list.
let fontPickShut = false;
function systemFontRow(redraw) {
  const row = el('div', 'look-colours look-fontrow');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', t('menu.font.group', 'Your font'));
  row.append(el('span', 'look-colours-label', t('menu.font.name', 'Font name')));
  const input = document.createElement('input');
  input.className = 'look-fontname';
  input.type = 'text';
  input.spellcheck = false;
  input.placeholder = t('menu.font.example', 'e.g. Verdana');
  input.value = textFontSystem();
  input.setAttribute('aria-label', t('menu.font.installedName', 'Installed font name'));
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  const pick = el('div', 'look-fontpick');
  pick.id = 'look-fontpick';
  pick.setAttribute('role', 'listbox');
  pick.setAttribute('aria-label', t('menu.font.installed', 'Installed fonts'));
  pick.hidden = true;
  input.setAttribute('aria-controls', pick.id);
  pick.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  const look = () => { const f = cleanFamily(input.value); if (f) input.style.setProperty('font-family', `'${f}', sans-serif`, 'important'); else input.style.removeProperty('font-family'); };
  look();
  const keep = () => { if (cleanFamily(input.value) !== textFontSystem()) { setTextFontSystem(input.value); redraw(); } };
  let hi = -1;
  /** @type {string[]} */
  let shown = [];
  const close = () => { pick.hidden = true; input.setAttribute('aria-expanded', 'false'); hi = -1; };
  const settle = () => { fontPickShut = true; try { keep(); } finally { fontPickShut = false; } };
  const choose = (f) => { input.value = f; look(); close(); settle(); };
  const paint = () => {
    if (!fontFamiliesSeen?.length) { close(); return; }
    shown = fontMatches(fontFamiliesSeen, input.value);
    hi = Math.min(hi, shown.length - 1);
    const all = fontFamiliesSeen.length;
    pick.replaceChildren(el('div', 'look-fontcount', shown.length === all ? `${all} fonts` : `${shown.length} of ${all} fonts`));
    shown.forEach((f, i) => {
      const o = el('button', 'look-fontopt', f);
      o.type = 'button';
      o.setAttribute('role', 'option');
      o.setAttribute('aria-selected', String(i === hi));
      o.style.fontFamily = `'${f}', sans-serif`;
      // Keeps focus on the field so its blur does not close the list under the click.
      o.onmousedown = (e) => e.preventDefault();
      o.onclick = (e) => { e.stopPropagation(); choose(f); };
      pick.append(o);
    });
    pick.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };
  const move = (d) => {
    if (pick.hidden) { paint(); if (pick.hidden) return; }
    if (!shown.length) return;
    hi = hi < 0 ? (d > 0 ? 0 : shown.length - 1) : (hi + d + shown.length) % shown.length;
    const opts = pick.querySelectorAll('.look-fontopt');
    opts.forEach((o, i) => o.setAttribute('aria-selected', String(i === hi)));
    opts[hi]?.scrollIntoView?.({ block: 'nearest' });
  };
  input.oninput = () => { look(); hi = -1; if (fontFamiliesSeen?.length) { paint(); pick.scrollTop = 0; } };
  input.onfocus = () => { if (fontFamiliesSeen?.length && !fontPickShut) paint(); };
  input.onblur = () => close();
  input.onchange = keep;
  input.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!pick.hidden && hi >= 0 && shown[hi]) choose(shown[hi]); else { close(); settle(); } }
    else if (e.key === 'Escape' && !pick.hidden) { e.preventDefault(); close(); }
  };
  input.onkeyup = (e) => e.stopPropagation();
  input.onclick = (e) => { e.stopPropagation(); if (pick.hidden && fontFamiliesSeen?.length) paint(); };
  row.append(input);
  if (canListFonts()) {
    const b = el('button', 'look-colour', fontFamiliesSeen?.length ? fontsPickBelow(fontFamiliesSeen.length) : t('menu.font.list', 'List my fonts'));
    b.type = 'button';
    b.onclick = async (e) => {
      e.stopPropagation();
      if (!fontFamiliesSeen?.length) fontFamiliesSeen = await installedFamilies();
      b.textContent = fontFamiliesSeen.length ? fontsPickBelow(fontFamiliesSeen.length) : t('menu.font.noList', 'No font list. Type the name');
      input.focus();
      paint();
    };
    row.append(b);
  }
  row.append(pick);
  return row;
}
// What the worn theme lets the player change: the Grimoire's own choices, Enhanced Plus's colour, and the cursor,
// hover, font and controller rows every theme shares.
function themeCustomRows(card, o) {
    const choiceRow = (label, options, now, wear) => {
      const row = el('div', 'look-colours');
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', label);
      row.append(el('span', 'look-colours-label', label));
      for (const [id, name] of Object.entries(options)) {
        const b = el('button', 'look-colour', name);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(id === now));
        b.onclick = (e) => { e.stopPropagation(); wear(id); render(); };
        row.append(b);
      }
      return row;
    };
    if (o.id === 'bunnyfall-grimoire') {
      card.append(choiceRow('Pages', GRIMOIRE_PAGES, grimoirePages(), (id) => setGrimoirePages(id)));
      card.append(choiceRow('Backdrop', GRIMOIRE_BACKDROPS, grimoireBackdrop(), (id) => setGrimoireBackdrop(id)));
      card.append(choiceRow('Vitals', GRIMOIRE_VITALS, grimoireVitals(), (id) => setGrimoireVitals(id)));
      card.append(choiceRow('Spellbook', GRIMOIRE_SPELLBOOKS, grimoireSpellbook(), (id) => setGrimoireSpellbook(id)));
      card.append(choiceRow('Tab dial', GRIMOIRE_DIALS, grimoireDial(), (id) => setGrimoireDial(id)));
      card.append(choiceRow('Text', GRIMOIRE_TEXTS, grimoireText(), (id) => setGrimoireText(id)));
      card.append(choiceRow('Compass', GRIMOIRE_COMPASSES, grimoireCompass(), (id) => setGrimoireCompass(id)));
    } else if (o.id === 'enhanced') {
    const row = el('div', 'look-colours');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', t('menu.ovh.plusColour', 'Enhanced Plus color'));
    row.append(el('span', 'look-colours-label', t('menu.ovh.uiColour', 'UI color')));
    const now = plusTheme();
    for (const [id, th] of Object.entries(PLUS_THEMES)) {
      const b = el('button', 'look-colour');
      b.type = 'button';
      b.title = th.name;
      b.setAttribute('aria-pressed', String(id === now));
      const chip = el('i', 'look-colour-chip');
      chip.style.background = th.swatch;
      b.append(chip, el('span', null, th.name));
      b.onclick = (e) => { e.stopPropagation(); setPlusTheme(id); render(); };
      row.append(b);
    }
    card.append(row);
    }
    const crow = el('div', 'look-colours');
    crow.setAttribute('role', 'group');
    crow.setAttribute('aria-label', t('menu.ovh.plusCursor', 'Enhanced Plus cursor'));
    crow.append(el('span', 'look-colours-label', t('menu.ovh.cursor', 'Cursor')));
    for (const [on, label] of [[true, t('menu.ovh.cursorGauntlet', 'Gauntlet')], [false, t('menu.ovh.cursorSystem', 'System')]]) {
      const b = el('button', 'look-colour', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(plusCursorOn() === on));
      b.onclick = (e) => { e.stopPropagation(); setPlusCursor(on); render(); };
      crow.append(b);
    }
    card.append(crow);
    const hrow = el('div', 'look-colours');
    hrow.setAttribute('role', 'group');
    hrow.setAttribute('aria-label', t('menu.ovh.itemHover', 'Item info on hover'));
    hrow.append(el('span', 'look-colours-label', t('menu.ovh.itemHover', 'Item info on hover')));
    for (const [on, label] of [[true, t('menu.toggle.on', 'On')], [false, t('menu.toggle.off', 'Off')]]) {
      const b = el('button', 'look-colour', label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String((getPref('plusItemHover') !== false) === on));
      b.onclick = (e) => { e.stopPropagation(); setPref('plusItemHover', on); render(); };
      hrow.append(b);
    }
    card.append(hrow);
    card.append(choiceRow('Text font', TEXT_FONTS, textFontChoice(), (id) => setTextFont(id)));
    if (textFont() === 'system') card.append(systemFontRow(render));
    card.append(plusControllerRows());
}
function themePanel(p) {
  const cur = currentOption(p);
  const card = el('section', 'look-panel theme-panel');
  card.dataset.panel = p.id;
  card.dataset.state = 'on';
  card.setAttribute('aria-label', p.title);
  card.append(el('h2', 'look-title', p.title));
  card.append(el('p', 'look-blurb', t('menu.theme.lead', 'One interface, four looks. Pick one and every window wears it at once: nothing reloads and nothing you have open is lost.')));
  card.append(themePicker({ onPick: () => { render(); toast(t('menu.theme.now', 'Now wearing {name}.', { name: activeTheme().name }), { kind: 'ok' }); noteFirstUse('interface'); } }));
  card.append(packLayoutRow());
  if (cur) {
    const custom = el('div', 'theme-custom');
    custom.append(el('h3', 'look-title', t('menu.theme.custom', '{name}: make it yours', { name: cur.name })));
    themeCustomRows(custom, cur);
    card.append(custom);
  }
  card.append(el('p', 'look-note', p.effect));
  const state = [activeThemeId(), packLayout(), plusTheme(), grimoirePages(), grimoireBackdrop(), grimoireVitals(), grimoireSpellbook(), grimoireDial(), grimoireText(),
    grimoireCompass(), plusCursorOn(), getPref('plusItemHover'), textFontChoice(), textFontSystem(), getPref('plusCrossbar'), getPref('plusToggleRun')].join('|');
  return unitOf(card, `ui|${state}`);
}
// Where the inventory's pieces stand is the player's choice, the same in every theme (ui/packLayout.js).
function packLayoutRow() {
  const label = t('menu.pack.layout', 'Inventory layout');
  const names = { centered: t('menu.pack.centered', 'Centered'), side: t('menu.pack.side', 'Side by side') };
  const row = el('div', 'look-colours');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  row.title = t('menu.pack.layoutTip', 'Centered puts your character in the middle. Side by side puts your character on the left and your goods on the right.');
  row.append(el('span', 'look-colours-label', label));
  for (const id of PACK_LAYOUTS) {
    const b = el('button', 'look-colour', names[id]);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(id === packLayout()));
    b.onclick = (e) => { e.stopPropagation(); setPackLayout(id); render(); };
    row.append(b);
  }
  return row;
}
function overhaulPanel(p) {
  if (p.id === 'ui') return themePanel(p);
  if (!p.options.length) {
    const card = el('section', 'look-panel look-empty');
    card.dataset.panel = p.id;
    card.dataset.state = 'empty';
    card.setAttribute('aria-label', p.title);
    const pic = el('div', 'look-pic');
    pic.append(el('div', 'look-emptyline', p.empty));
    card.append(el('h2', 'look-title', p.title), pic);
    return unitOf(card, p.id);
  }
  const cur = currentOption(p);
  const n = p.options.length;
  const at = ((ovhAt[p.id] ?? Math.max(0, p.options.indexOf(cur))) % n + n) % n;
  const o = p.options[at];
  const card = el('section', 'look-panel');
  card.dataset.panel = p.id;
  card.dataset.state = !cur ? 'custom' : o === cur ? 'on' : 'browse';
  card.setAttribute('aria-label', p.title);
  card.tabIndex = 0;
  const go = (d) => { ovhAt[p.id] = (at + d + n) % n; render(); document.querySelector(`.look-panel[data-panel="${p.id}"]`)?.focus(); };
  card.onkeydown = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  };
  card.append(el('h2', 'look-title', p.title), overhaulPicture(p, o, o === cur));
  const nav = el('div', 'look-nav');
  const arrow = (d, glyph, word) => {
    const b = el('button', 'look-arrow', glyph);
    b.type = 'button';
    b.setAttribute('aria-label', word(p.title.toLowerCase()));
    b.disabled = n < 2;
    b.onclick = (e) => { e.stopPropagation(); go(d); };
    return b;
  };
  const mid = el('div');
  mid.setAttribute('aria-live', 'polite');
  mid.append(el('div', 'look-name', o.name), el('div', 'look-by', o.by));
  const dots = el('div', 'look-dots');
  p.options.forEach((x, i) => dots.append(el('span', `look-dot${i === at ? ' at' : ''}${x === cur ? ' on' : ''}`)));
  mid.append(dots);
  nav.append(arrow(-1, '‹', (panel) => t('menu.ovh.previous', 'Previous {panel} look', { panel })), mid, arrow(1, '›', (panel) => t('menu.ovh.next', 'Next {panel} look', { panel })));
  card.append(nav, el('p', 'look-blurb', o.blurb));
  const addons = o === cur ? o.addons?.() ?? [] : [];
  for (const m of addons) {
    const label = /^Vanilla Enhanced - /.test(m.title) ? String(m.title).replace(/^Vanilla Enhanced - /, '') : m.author ? t('menu.ovh.addonBy', '{title} by {author}', { title: m.title, author: m.author }) : m.title;
    const row = el('div', 'look-colours');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label);
    row.append(el('span', 'look-colours-label', label));
    for (const [on, word] of [[true, t('menu.toggle.on', 'On')], [false, t('menu.toggle.off', 'Off')]]) {
      const b = el('button', 'look-colour', word);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(m.enabled === on));
      b.onclick = (e) => { e.stopPropagation(); setVeAddon(m.key, on); render(); };
      row.append(b);
    }
    card.append(row);
  }
  const reading = p.id === 'texture' && !textureStoreSettled();
  const blocked = o.blocked?.() ?? null;
  const use = el('button', 'act primary look-use', o === cur ? t('menu.ovh.inUse', 'In use') : t('menu.ovh.use', 'Use {look}', { look: o.name }));
  use.type = 'button';
  use.disabled = o === cur || reading || !!blocked;
  use.onclick = () => {
    const r = o.apply();
    if (r?.reload) { location.replace(r.url); return; }
    render();
  };
  card.append(use);
  if (reading) card.append(el('p', 'look-note', t('menu.ovh.reading', 'Loading texture mods...')));
  else if (blocked && o !== cur) card.append(el('p', 'look-note', blocked));
  if (!cur) card.append(el('p', 'look-note', p.custom ?? t('menu.ovh.custom', 'Custom: your own mix from Settings. Picking a look sets every switch it covers.')));
  const forced = isOnlinePage() && p.online ? p.online : null;
  card.append(el('p', 'look-note', forced ? `${p.effect} ${forced}` : p.effect));
  return unitOf(card, `${p.id}|${at}|${n}|${p.options.indexOf(cur)}`);
}
function plusControllerRows() {
  const wrap = el('div', 'look-padplus');
  const row = (label, opts, now, set) => {
    const r = el('div', 'look-colours');
    r.setAttribute('role', 'group');
    r.setAttribute('aria-label', label);
    r.append(el('span', 'look-colours-label', label));
    for (const [v, word] of opts) {
      const b = el('button', 'look-colour', word);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(now === v));
      b.onclick = (e) => { e.stopPropagation(); set(v); render(); };
      r.append(b);
    }
    return r;
  };
  const xb = ['on', 'off'].includes(getPref('plusCrossbar')) ? getPref('plusCrossbar') : 'auto';
  wrap.append(row(t('menu.pad.crossbar', 'Controller crossbar'), [['auto', t('menu.pad.auto', 'Auto')], ['on', t('menu.toggle.on', 'On')], ['off', t('menu.toggle.off', 'Off')]], xb, (v) => setPref('plusCrossbar', v)));
  wrap.append(row(t('menu.pad.stickRun', 'Left stick run'), [[true, t('menu.pad.toggle', 'Toggle')], [false, t('menu.pad.hold', 'Hold')]], getPref('plusToggleRun') !== false, (v) => setPref('plusToggleRun', v)));
  const fam = livePadFamily() ?? 'xbox';
  const legend = el('div', 'look-padlegend');
  legend.setAttribute('aria-label', t('menu.pad.layout', 'Controller layout'));
  for (const [codes, word] of plusPadLegend(liveBindings())) {
    const it = el('div', 'look-paditem');
    for (const c of codes) { const im = el('img'); im.src = hdGlyphSvg(fam, c, { size: 40 }) ?? ''; im.alt = hdGlyphName(fam, c); it.append(im); }
    it.append(el('span', null, word));
    legend.append(it);
  }
  wrap.append(legend);
  const binds = el('button', 'act primary look-padbinds', t('menu.pad.bindings', 'Controller bindings\u2026'));
  binds.type = 'button';
  binds.onclick = (e) => {
    e.stopPropagation();
    openPlusPadBinds();
    globalThis.addEventListener?.('plus-padbinds-closed', () => render(), { once: true });
  };
  wrap.append(binds);
  const reset = el('button', 'act look-padreset', t('menu.pad.reset', 'Reset controller layout'));
  reset.type = 'button';
  reset.onclick = (e) => { e.stopPropagation(); resetPlusPadLayout(liveBindings()); resetPlusDpad(); render(); };
  wrap.append(reset);
  if (!document.getElementById('look-padplus-style')) {
    const st = document.createElement('style');
    st.id = 'look-padplus-style';
    st.textContent = `.look-padlegend { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 12px; margin: 8px 0; font-size: 12px; }
.look-paditem { display: flex; align-items: center; gap: 6px; min-width: 0; }
.look-paditem img { width: 20px; height: 20px; flex: 0 0 auto; }
.look-paditem span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.look-padreset { margin: 2px 0 6px; }
.look-padbinds { margin: 2px 8px 6px 0; }`;
    document.head.append(st);
  }
  return wrap;
}

function paneOverhauls(body) {
  waitForTextureStore();
  body.classList.add('wide');
  const grid = el('div', 'look-grid');
  // The theme comes first and takes the full width: it is the choice most players come here for.
  for (const p of [...OVERHAUL_PANELS].sort((a, b) => (b.id === 'ui') - (a.id === 'ui'))) grid.append(overhaulPanel(p));
  body.append(grid);
}

function kindTags(kinds) {
  const w = el('div', 'kinds');
  for (const k of KIND_ORDER) if (kinds.includes(k)) w.append(el('span', `kind ${k}`, KINDS[k].label));
  return w;
}

function featureRow(f) {
  const c = resolveControl(f);
  let row;
  if (c.store === 'prefs') {
    row = c.tiers ? choiceRow(c.key, f.title, f.note, c.tiers, { home: true, read: c.read, write: c.write }) : prefRow(c.key, f.title, f.note, { home: true });
  } else if (c.store === 'settings') {
    row = settingRow(c.key, { compact: true, home: true });
    const main = row.querySelector('.row-main');
    main.querySelector('.row-name').textContent = f.title;
    if (f.note) main.append(el('div', 'row-note', f.note));
    if (widgetFor(c.key) === 'switch') {
      const [sec, k] = c.key.split('/');
      main.onclick = () => write(c.key, stepValue(c.key, effective()[sec]?.[k], 1));
    }
  } else {
    row = modRow(c.vendor, c.key, MOD_SETTINGS[c.vendor].keys[c.key], { name: f.title, note: f.note, home: true });
  }
  row.classList.add('feature');
  const main = row.querySelector('.row-main');
  main.prepend(kindTags(f.kinds));
  if (f.effect) main.append(el('div', 'row-sub', f.effect));
  return row;
}

function paneAbout(body) {
  const c = el('div', 'card');
  c.append(el('h3', null, 'Bunnyfall'));
  c.append(el('p', 'meta', t('menu.about.tagline', 'An open-source reimplementation of a classic 1996 RPG.')));
  c.append(stats([
    [t('menu.about.update', 'Update'), UPDATE ?? t('menu.about.devBuild', 'a development build')],
    [t('menu.about.build', 'Build'), BUILD_TAG],
    [t('menu.about.interface', 'Interface'), activeTheme().name],
    [t('menu.about.settings', 'Settings'), t('menu.about.keys', '{n, plural, other {# keys}}', { n: Object.values(DEFAULTS).reduce((n, s2) => n + Object.keys(s2).length, 0) })],
  ]));
  body.append(c);
  body.append(creditsCard());
  body.append(empty(t('menu.about.exit', 'Exit'), t('menu.about.exitNote', 'A browser tab cannot close itself, so close the tab to exit. Your quicksave stays.')));
}

function creditsCard() {
  const c = el('div', 'card credits');
  c.append(el('h3', null, t('menu.credits.title', 'Credits')));
  c.append(el('p', 'meta', t('menu.credits.blurb', 'What this game is built on, and the mods included with their authors\' permission.')));
  const group = (heading, rows) => {
    c.append(el('h4', 'credits-head', heading));
    for (const r of rows) {
      const row = el('div', 'credit');
      const title = el('div', 'credit-title');
      title.append(el('span', 'credit-name', r.version ? `${r.title} ${r.version}` : r.title));
      title.append(el('span', 'credit-by', t('menu.credits.by', 'by {author}', { author: r.author })));
      row.append(title);
      row.append(el('p', 'credit-what', r.what));
      const foot = [];
      if (r.terms) foot.push(r.terms);
      if (r.contact) foot.push(t('menu.credits.contact', 'Contact: {contact}.', { contact: r.contact }));
      if (foot.length) row.append(el('p', 'credit-terms', foot.join(' ')));
      if (r.link) {
        const a = el('a', 'credit-link', r.link.replace(/^https?:\/\//, ''));
        a.href = r.link; a.target = '_blank'; a.rel = 'noopener';
        row.append(a);
      }
      c.append(row);
    }
  };
  group(t('menu.credits.builtOn', 'Built on'), CREDITS.builtOn);
  group(t('menu.credits.mods', 'Mods'), CREDITS.mods);
  const languages = translationCredits();
  if (languages.length) group(t('menu.credits.translations', 'Translations'), languages);
  return c;
}

function go(id) {
  if (id === 'features') id = 'settings';
  // Only a real section change discards staged binds, so pressing the current rail row keeps them.
  if (id !== section) discardControlsStaging();
  if (id === 'home' && mode === 'boot') {
    if (offlineSection(section)) homeLevel = 'offline';
    else if (section === 'online') homeLevel = 'top';
  }
  pickedFeature = null;
  section = id; pickedKey = null; sheetOpen = false; confirming = null; cloudArm = null; render();
}

function renderHome() {
  const paused = mode === 'pause';
  if (!paused && twoQuestionDoor()) { renderTavernHome(); return; }
  const title = onTitle();
  const home = el('div', `px-home${paused ? ' px-over' : ''}${title ? ' px-title' : ''}`);
  if (!paused && !title) {
    const ground = document.createElement('canvas');
    ground.className = 'px-ground';
    const vw = () => globalThis.innerWidth ?? 1280;
    const vh = () => globalThis.innerHeight ?? 720;
    drawPixelGround(ground, vw(), vh(), 0);
    const still = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      const t0 = Date.now();
      groundTimer = setInterval(() => drawPixelGround(ground, vw(), vh(), (Date.now() - t0) / 1000), 125);
    }
    home.append(ground);
  }
  if (!title) home.append(el('div', 'px-vignette'));

  if (paused) {
    const stage = el('div', 'px-stage');
    stage.append(pauseWindow());
    home.append(stage);
    home.append(profileMark());
    let mark = null;
    if (hooks.timers?.()) {
      mark = timersMark(document, { open: timersOpen, onOpen: () => { timersOpen = true; timersFocusIn = true; render(); } });
      home.append(mark);
      timersAnchor = anchorBeside(mark, home.querySelector?.('.px-profile'), home);
      if (timersFocusBack && !timersOpen) { timersFocusBack = false; globalThis.requestAnimationFrame?.(() => mark.focus?.()); }
    }
    const envelope = postEnvelope(home, mark);
    const laurel = seasonLaurel(home, [mark, envelope]);
    if (timersOpen && !mark) timersOpen = false;
    if (postOpen && !envelope) { postOpen = false; postKeep = {}; }
    if (seasonOpen && !laurel) seasonOpen = false;
    if (accountOpen) {
      const acct = el('div', 'px-stage px-acctstage');
      acct.append(accountWindow());
      home.append(acct);
      closeOnOutsideTap(home, '.px-acctwin', closeAccount);
      for (const n of [stage, mark, envelope, laurel]) n?.setAttribute?.('inert', '');
    }
    else if (timersOpen && hooks.timers?.()) {
      const tstage = el('div', 'px-stage px-timersstage');
      timersView = timersWindow(document, { read: () => hooks.timers?.({ ask: true }) ?? null, onClose: () => { timersOpen = false; timersFocusBack = true; render(); }, door: timersDoor, focus: timersFocusIn });
      timersFocusIn = false;
      tstage.append(timersView.root);
      home.append(tstage);
      // Swallow keeps the tap's release from landing on the face drawn under the window.
      closeOnOutsideTap(home, '.px-timerswin', () => { timersOpen = false; timersFocusBack = true; render(); }, { swallow: true });
      for (const n of [stage, home.querySelector?.('.px-profile'), mark]) n?.setAttribute?.('inert', '');
      envelope?.setAttribute?.('inert', '');
      laurel?.setAttribute?.('inert', '');
    }
    else if (postOpen && hooks.post?.()) {
      const pstage = el('div', 'px-stage px-timersstage px-poststage');
      postView = postWindow(document, { box: () => hooks.post?.() ?? null, keep: postKeep, onClose: () => { postOpen = false; postKeep = {}; postFocusBack = true; render(); } });
      pstage.append(postView.root);
      home.append(pstage);
      closeOnOutsideTap(home, '.px-postwin', () => { postOpen = false; postKeep = {}; postFocusBack = true; render(); }, { swallow: true });
      for (const n of [stage, home.querySelector?.('.px-profile'), mark, envelope, laurel]) n?.setAttribute?.('inert', '');
    }
    else if (seasonOpen && laurel) {
      const sstage = el('div', 'px-stage px-timersstage px-seasonstage');
      seasonView = seasonWindow(document, { read: (opening) => seasonSource(hooks, { opening }), onClose: closeSeason, door: seasonDoor, focus: seasonFocusIn });
      seasonFocusIn = false;
      sstage.append(seasonView.root);
      home.append(sstage);
      closeOnOutsideTap(home, '.px-seasonwin', closeSeason, { swallow: true });
      for (const n of [stage, home.querySelector?.('.px-profile'), mark, envelope, laurel]) n?.setAttribute?.('inert', '');
    }
    else closeOnOutsideTap(home, '.px-win, .px-clock, .px-foot, .px-profile, .px-timersmark, .px-postmark, .px-seasonmark', () => { if (pauseTab === 'craft' && craftWorkshopBusy()) { setDownCraftWorkshop(); render(); return; } if (pauseTab === 'growth' && growthAsks()) return; onAction('resume'); });
    const d = dateFromClassicMinutes(Math.floor(skyMinutes()));
    const clock = el('div', 'px-clock');
    clock.append(el('span', null, dateString(d)), el('span', 'px-clocktime', formatText('{0:00}:{1:00}:{2:00}', d.hour, d.minute, d.second)));
    home.append(clock);
    app.append(home);
    return;
  }

  const stage = el('div', 'px-stage');
  if (!title) {
    const mark = el('h1', 'px-wordmark');
    mark.append(brandMark());
    stage.append(mark);
    const rule = el('div', 'px-rule');
    rule.append(el('span', 'px-gem'));
    stage.append(rule);
  }

  const menu = el('nav', 'px-menu');
  menu.setAttribute('aria-label', t('menu.home.aria', 'Main menu'));
  if (twoQuestionDoor()) drawDoors(menu);
  else {
    for (const label of sections) {
      if (label === 'About' || label === 'Screenshots') continue;
      if (label === 'Tutorials') continue;
      const id = idOf(label);
      menu.append(doorBtn(id, railLabel(label), '', RAIL_ACTS[id] ? () => onAction(RAIL_ACTS[id]) : () => go(id)));
    }
  }
  stage.append(menu);
  home.append(stage);

  home.append(profileMark());
  home.append(supportMarks());
  home.append(ownerUpdateMark({ storage: appStorage() }));
  home.append(skinMark({ storage: appStorage() }));
  const offer = languageOffer();
  if (offer) home.append(offer);

  if (!offer && !accountOpen && !accountOffered && !signedIn()) { accountOffered = true; accountOpen = true; }
  if (accountOpen) {
    const acct = el('div', 'px-stage px-acctstage');
    acct.append(accountWindow());
    home.append(acct);
    closeOnOutsideTap(home, '.px-win', closeAccount);
  }

  appendPxFoot(home);
  app.append(home);
}

function renderTavernHome() {
  const door = (label, sub, onClick) => ({ id: idOf(label), label: railLabel(label), sub, onClick });
  const levelTo = (to) => () => {
    const focused = app?.contains?.(document.activeElement);
    homeLevel = to;
    render();
    if (focused) focusDoor(to === 'offline' ? idOf(HOME_OFFLINE[0]) : 'offline');
  };
  const plain = (label, onClick) => ({ id: idOf(label), label: railLabel(label), onClick });
  const minor = [];
  if (homeLevel === 'top') minor.push({ id: 'offline', label: t('menu.tavern.playOffline', 'Play Offline'), onClick: levelTo('offline') });
  if (sections.includes('Screenshots')) minor.push(plain('Screenshots', () => go('screenshots')));
  minor.push(plain('About', () => go('about')));
  const marks = [supportMarks(), ownerUpdateMark({ storage: appStorage() }), profileMark()];
  const home = buildTavernHome(document, {
    level: homeLevel === 'offline' ? 'offline' : 'top',
    online: door('Online', t('menu.tavern.onlineSub', 'Join the shared world of the Iliac Bay'), () => go('online')),
    main: [
      door('Settings', t('menu.tavern.settingsSub', 'Controls, graphics, sound and features'), () => go('settings')),
      door('Overhauls', t('menu.tavern.overhaulsSub', 'Change how the game looks and plays'), () => go('overhauls')),
      ...(sections.includes('Tutorials') ? [door('Tutorials', t('menu.tavern.tutorialsSub', 'Learn the ways of the Bay'), () => go('tutorials'))] : []),
    ],
    offline: {
      head: t('menu.home.offline', 'Offline'),
      note: t('menu.home.offlineSub', 'Your own game, saved on this device'),
      doors: HOME_OFFLINE.map((l) => plain(l, () => go(idOf(l)))),
      back: { id: 'back', label: t('menu.home.back', 'Back'), onClick: levelTo('top') },
    },
    minor,
    marks,
    paperdoll: tavernPaperdoll({ storage: appStorage() }),
    build: `${t('menu.foot.build', 'build')} ${BUILD_TAG}`,
  });
  const offer = languageOffer();
  if (offer) home.append(offer);
  if (!offer && !accountOpen && !accountOffered && !signedIn()) { accountOffered = true; accountOpen = true; }
  if (accountOpen) {
    const acct = el('div', 'px-stage px-acctstage');
    acct.append(accountWindow());
    home.append(acct);
    closeOnOutsideTap(home, '.px-win', closeAccount);
  }
  app.append(home);
}

const twoQuestionDoor = () => mode === 'boot' && sections === SECTIONS_BOOT;
const onTitle = () => mode === 'boot' && section === 'home' && titleHeld();

function doorBtn(id, label, sub, onClick) {
  const b = el('button', `doorbtn door-${id}`);
  const dia = () => { const d = el('span', 'px-c', '\u25c6'); d.setAttribute('aria-hidden', 'true'); return d; };
  const word = el('span', 'door-word');
  word.append(el('span', 'door-name', label));
  if (sub) word.append(el('span', 'door-sub', sub));
  b.append(dia(), word, dia());
  // A double click's second click is ignored because the first may have drawn another door under the pointer.
  b.onclick = (e) => { if (e?.detail > 1) return; onClick(e); };
  return b;
}

function drawDoors(menu) {
  menu.dataset.level = homeLevel;
  const page = (cls, head) => {
    const p = el('section', `px-page ${cls}`);
    if (head) p.append(el('h2', 'px-pagehead', head));
    menu.append(p);
    return p;
  };
  const level = (to) => () => {
    const focused = menu.contains?.(document.activeElement);
    homeLevel = to;
    render();
    if (focused) globalThis.requestAnimationFrame?.(() => app?.querySelector?.('.px-menu .doorbtn')?.focus?.());
  };
  if (homeLevel === 'offline') {
    const games = page('px-page-games', t('menu.home.offline', 'Offline'));
    games.append(el('p', 'px-pagenote', t('menu.home.offlineSub', 'Your own game, saved on this device')));
    for (const label of HOME_OFFLINE.slice(0, 3)) games.append(doorBtn(idOf(label), railLabel(label), '', () => go(idOf(label))));
    const more = page('px-page-more', t('menu.home.elsewhere', 'Elsewhere'));
    for (const label of HOME_OFFLINE.slice(3)) more.append(doorBtn(idOf(label), railLabel(label), '', () => go(idOf(label))));
    more.append(doorBtn('back', t('menu.home.back', 'Back'), '', level('top')));
    return;
  }
  page('px-page-online', t('menu.home.realmHead', 'The Realm'))
    .append(doorBtn('online', railLabel('Online'), t('menu.home.onlineSub', 'Play with others in the shared world'), () => go('online')));
  page('px-page-offline', t('menu.home.ownHead', 'On Your Own'))
    .append(doorBtn('offline', t('menu.home.offline', 'Offline'), t('menu.home.offlineSub', 'Your own game, saved on this device'), level('offline')));
}

function appendPxFoot(home) {
  const foot = el('div', 'px-foot');
  const build = el('span', 'px-build');
  build.append(document.createTextNode(`${t('menu.foot.build', 'build')} `), el('span', null, BUILD_TAG));
  const about = el('button', 'px-about', RAIL_TEXT.about());
  about.onclick = () => go('about');
  foot.append(build, about);
  if (mode !== 'pause' && sections.includes('Tutorials')) {
    const tuts = el('button', 'px-about px-tuts door-tutorials', RAIL_TEXT.tutorials());
    tuts.onclick = () => go('tutorials');
    const left = el('div', 'px-footleft');
    build.remove();
    left.append(tuts, build);
    foot.prepend(left);
  }
  if (mode !== 'pause' && sections.includes('Screenshots')) {
    const shots = el('button', 'px-about px-shots', RAIL_TEXT.screenshots());
    shots.onclick = () => go('screenshots');
    const right = el('div', 'px-footright');
    about.remove();
    if (twoQuestionDoor()) {
      for (const label of HOME_LINKS) {
        const b = el('button', `px-about px-homelink door-${idOf(label)}`, railLabel(label));
        b.onclick = () => go(idOf(label));
        right.append(b);
      }
    }
    right.append(shots, about);
    foot.append(right);
  }
  home.append(foot);
  footObs?.disconnect?.();
  const reserve = () => { const h = Math.ceil(foot.getBoundingClientRect?.().height ?? 0); if (h > 0) home.style?.setProperty?.('--px-foot-h', `${h}px`); };
  reserve();
  try { footObs = new globalThis.ResizeObserver(reserve); footObs.observe(foot); } catch { footObs = null; }
}
let footObs = /** @type {ResizeObserver|null} */ (null);

const PAUSE_TABS = Object.freeze([['quests', 'Quests'], ['stats', 'Stats'], ['growth', 'Growth'], ['craft', 'Crafting'], ['holdings', 'Holdings'], ['family', 'Family'], ['roleplay', 'Roleplay'], ['tutorials', 'Tutorials'], ['system', 'System']]);
export const PAUSE_TAB_IDS = Object.freeze(PAUSE_TABS.map(([id]) => id));
const pauseTabShown = (id) => (id !== 'family' || familyTabShown()) && (id !== 'craft' || craftTabShown());
const PAUSE_TEXT = Object.freeze({
  quests: () => t('pause.tab.quests', 'Quests'),
  stats: () => t('pause.tab.stats', 'Stats'),
  growth: () => t('pause.tab.growth', 'Growth'),
  craft: () => t('pause.tab.craft', 'Crafting'),
  holdings: () => t('pause.tab.holdings', 'Holdings'),
  family: () => t('pause.tab.family', 'Family'),
  roleplay: () => t('pause.tab.roleplay', 'Roleplay'),
  tutorials: () => t('pause.tab.tutorials', 'Tutorials'),
  system: () => t('pause.tab.system', 'System'),
  character: () => t('pause.stats.character', 'Character'),
  attributes: () => localizedText('helpAttributes', 'Attributes'),
  skills: () => localizedText('helpSkills', 'Skills'),
  specials: () => t('pause.stats.advantages', 'Advantages'),
  standing: () => t('pause.stats.standing', 'Standing'),
  effects: () => t('pause.stats.effects', 'Effects'),
});
const pauseLabel = (id, label) => PAUSE_TEXT[id]?.() ?? label;

function pauseWindow() {
  const win = el('div', 'px-win px-win-pause-wide');
  if (!pauseTabsLoaded) {
    ensurePauseTabs().then(() => { if (app?.isConnected) render(); }, () => {});
    return win;
  }
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));

  const tabs = el('div', 'px-tabs');
  if (!pauseTabShown(pauseTab)) pauseTab = 'system';
  for (const [id, label] of PAUSE_TABS.filter(([id]) => pauseTabShown(id))) {
    const b = el('button', id === pauseTab ? 'on' : null);
    b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(pauseLabel(id, label)), el('span', 'px-c', '\u25c6'));
    b.onclick = () => { if (pauseTab === 'craft' && craftWorkshopBusy()) return; if (pauseTab === 'growth' && id !== 'growth' && growthAsks()) return; if (id !== 'system') discardControlsStaging(); disarmFamilyPages(); disarmCollectionsPage(); if (id !== 'growth') releaseGrowthTab(); pauseTab = id; render(); };
    tabs.append(b);
  }
  win.append(tabs);

  const body = el('div', 'px-body');
  ({ quests: pauseQuests, stats: pauseStats, growth: pauseGrowth, craft: pauseCraft, holdings: pauseHoldings, family: pauseFamily, roleplay: pauseRoleplay, tutorials: drawTutorialsPane, system: pauseSystem })[pauseTab](body);
  if (pauseTab === 'growth' || pauseTab === 'craft') win.classList.add('px-win-growth');
  win.append(body);
  return win;
}

function pauseGrowth(body) {
  drawGrowthTab(body, {
    el, divider: pxDivider, skillMeter, askCard, entity: playerEntity, render, hooks, captain: holdingsProvider()?.captain ?? null,
    openMaster: () => { releaseGrowthTab(); pauseTab = 'stats'; statsSec = 'master'; _masterNote = null; render(); },
  });
}

function pauseCraft(body) {
  drawCraftTab(body, { el, divider: pxDivider, meter: pxMeter, keyName: (/** @type {string} */ a) => boundKeyName(a), render });
}

function pauseHoldings(body) {
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  const secs = holdingsSections();
  if (!secs.some(([id]) => id === holdSec)) holdSec = secs[0]?.[0] ?? 'stable';
  for (const [id, label] of secs) {
    const b = el('button', `px-qrow${id === holdSec ? ' on' : ''}`);
    b.append(el('span', 'px-c', '◆'), document.createTextNode(label));
    b.onclick = () => { holdSec = id; disarmCollectionsPage(); render(); };
    rail.append(b);
  }
  wrap.append(rail);
  const detail = el('div', 'px-qdetail px-sys');
  const kit = { el, divider: pxDivider, meter: pxMeter };
  const draw = {
    stable: (d) => drawStablePage(d, render, kit),
    fleet: (d) => drawFleetPage(d, render, { ...kit, door: (fn) => { handoff(fn); } }),
    captain: (d) => drawCaptainPage(d, render, { ...kit, door: (fn) => { handoff(fn); }, growth: () => { setGrowthSection('captain'); pauseTab = 'growth'; render(); } }),
    camps: (d) => drawCampsPage(d, render, kit),
    companions: (d) => drawCompanionsPage(d, render, { ...kit, kindName: enemyDisplayName, here: swornBodyOf, stars: typeof hooks.openRevenantStars === 'function' ? hooks.openRevenantStars : null }),
    revenants: (d) => drawRevenantsPage(d, render, { ...kit, player: playerEntity, kindName: enemyDisplayName }),
    collections: (d) => drawCollectionsPage(d, render, { ...kit, player: playerEntity, account: newAccountFlow }),
  }[holdSec];
  draw?.(detail);
  wrap.append(detail);
  body.append(wrap);
}

// BUNNYFALL RP tab: every social and roleplay feature in one place (ui/rp/roleplayPane.js).
const pauseRoleplay = (body) => drawRoleplayPane(body, render, { el, divider: pxDivider, door: (fn) => handoff(fn, (r) => r !== false) });

function pauseFamily(body) {
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  if (!FAMILY_PAGE_SECTIONS.some(([id]) => id === famSec)) famSec = 'tree';
  for (const [id, label] of FAMILY_PAGE_SECTIONS) {
    const b = el('button', `px-qrow${id === famSec ? ' on' : ''}`);
    b.append(el('span', 'px-c', '◆'), document.createTextNode(label));
    b.onclick = () => { famSec = id; disarmFamilyPages(); render(); };
    rail.append(b);
  }
  wrap.append(rail);
  const detail = el('div', 'px-qdetail px-sys');
  const kit = { el, divider: pxDivider, door: (fn) => handoff(fn, (r) => !!r?.ok),
    goto: (id) => { famSec = id; disarmFamilyPages(); render(); } };
  ({ tree: drawTreePage, house: drawHousePage, hall: drawHallPage, guide: drawGuidePage })[famSec](detail, render, kit);
  wrap.append(detail);
  body.append(wrap);
}

export const SYSTEM_PANES = Object.freeze([
  ['resume', 'Resume'], ['save', 'Save Game'], ['load', 'Load Game'],
  ['settings', 'Settings'],
  ['overhauls', 'Overhauls'],
  ['screenshots', 'Screenshots'],
  ['about', 'About'], ['exit', 'Exit'],
]);

function pauseSystem(body) {
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  for (const [id, label] of SYSTEM_PANES) {
    const b = el('button', `px-qrow${id === sysSec && !RAIL_ACTS[id] ? ' on' : ''}`);
    b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(railLabel(label)));
    b.onclick = RAIL_ACTS[id] ? () => onAction(RAIL_ACTS[id])
      : () => {
        if (id !== 'settings') discardControlsStaging();
        sysSec = id; confirming = null; sheetOpen = false; pickedKey = null; cloudArm = null; render();
      };
    rail.append(b);
  }
  wrap.append(rail);
  const detail = el('div', `px-qdetail px-sys${sysSec === 'settings' ? ' px-setwrap' : ''}`);
  if (sysSec === 'settings') {
    paneSettings(detail, { pause: true });
  } else if (confirming) {
    detail.append(confirmCard());
  } else {
    ({
      save: paneSave, load: paneLoad,
      overhauls: paneOverhauls,
      screenshots: drawShotsPane,
      about: paneAbout, exit: paneExit,
    })[sysSec](detail);
  }
  wrap.append(detail);
  body.append(wrap);
}

const STATS_SECTIONS = Object.freeze([
  ['character', 'Character'], ['attributes', 'Attributes'],
  ['skills', 'Skills'], ['specials', 'Advantages'], ['standing', 'Standing'],
  ['effects', 'Effects'],
]);
const SOCIAL_GROUP_NAMES = Object.freeze(['Commoners', 'Merchants', 'Scholars', 'Nobility', 'Underworld']);
const socialGroupNames = () => [localizedText('commoners', 'Commoners'), localizedText('merchants', 'Merchants'),
  localizedText('scholars', 'Scholars'), localizedText('nobility', 'Nobility'), localizedText('underworld', 'Underworld')];

function pxMeter(now, max, tone) {
  const wrap = el('div', 'px-meter');
  const fill = el('div', `px-fill${tone ? ` ${tone}` : ''}`);
  const pct = max > 0 ? Math.max(0, Math.min(100, (now / max) * 100)) : 0;
  fill.style.width = `${pct}%`;
  wrap.append(fill);
  return wrap;
}

// The trained skill fills the bar; what gear, folds or a racial override add runs on in silver (px-boost), and what a
// penalty takes is the trained bar's end in dim red (px-drain).
function skillMeter(trained, mastered = false, total = trained) {
  const lo = Math.min(trained, total), hi = Math.max(trained, total);
  const pct = (n) => Math.max(0, Math.min(100, n));
  const mod = (meter, from, to) => {
    if (!(pct(to) > pct(from))) return;
    const s = el('div', `px-fill px-skillmod ${total > trained ? 'px-boost' : 'px-drain'}`);
    s.style.left = `${pct(from)}%`;
    s.style.width = `${pct(to) - pct(from)}%`;
    meter.append(s);
  };
  const wrap = pxMeter(Math.min(lo, 100), 100, 'thin');
  wrap.classList.add('px-skillbar');
  mod(wrap, lo, hi);
  if (!mastered) return wrap;
  const box = el('div', 'px-skillmeter');
  const over = el('div', 'px-meter px-over');
  const fill = el('div', 'px-fill px-overfill');
  fill.style.width = `${pct(lo - 100)}%`;
  over.append(fill);
  mod(over, lo - 100, hi - 100);
  for (const at of [25, 50, 75]) { const t = el('div', 'px-tick'); t.style.left = `${at}%`; over.append(t); }
  box.append(wrap, over);
  return box;
}

function meterRow(label, now, max, tone) {
  const r = el('div', 'px-mrow');
  const top = el('div', 'px-mtop');
  top.append(el('span', 'k', label), el('span', 'v', `${now} / ${max}`));
  r.append(top, pxMeter(now, max, tone));
  return r;
}

function profGo(at) {
  if (craftPageAt(at)) { pauseTab = 'craft'; setCraftSection(at); }
  render();
}
const statsSections = () => [...STATS_SECTIONS, ...(vendorPageShown() ? VENDOR_PAGE_SECTIONS : [])];
const holdingsSections = () => [...(stablePageShown() ? STABLE_PAGE_SECTIONS : []), ...(fleetPageShown() ? FLEET_PAGE_SECTIONS : []), ...(captainPageShown() ? CAPTAIN_PAGE_SECTIONS : []), ...(campsPageShown() ? CAMPS_PAGE_SECTIONS : []), ...(companionPageShown() ? COMPANION_PAGE_SECTIONS : []), ...(revenantPageShown(playerEntity) ? REVENANT_PAGE_SECTIONS : []), ...(collectionsPageShown(playerEntity) ? COLLECTION_PAGE_SECTIONS : [])];

function pauseStats(body) {
  const m = sheetModel(playerEntity);
  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  const offRail = statsSec === 'master' && !!m.master;
  if (!offRail && !statsSections().some(([id]) => id === statsSec)) statsSec = 'character';
  for (const [id, label] of statsSections()) {
    const b = el('button', `px-qrow${id === statsSec ? ' on' : ''}`);
    b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(pauseLabel(id, label)));
    b.onclick = () => { statsSec = id; render(); };
    rail.append(b);
  }
  wrap.append(rail);
  const detail = el('div', 'px-qdetail px-sys');
  const profKit = { el, divider: pxDivider, meter: pxMeter, go: profGo, keyName: (/** @type {string} */ a) => boundKeyName(a) };
  ({
    character: statsCharacter, attributes: statsAttributes, skills: statsSkills, specials: statsSpecials, standing: statsStanding, effects: statsEffects, master: statsMaster,
    vendor: (d) => drawVendorPage(d, render, profKit),
  })[statsSec](detail, m);
  const doors = statsSec === 'master' ? [] : [
    [t('pause.door.pack', 'Pack'), hooks.openPack], [t('pause.door.spellbook', 'Spellbook'), hooks.openSpellbook], [t('pause.door.chronicle', 'Chronicle'), hooks.openChronicle],
    [t('pause.door.arena', 'Arena'), hooks.arenaJoined?.() ? hooks.openArena : undefined],
  ].filter(([, fn]) => typeof fn === 'function');
  if (doors.length) {
    const row = el('div', 'px-sheetdoors');
    for (const [label, fn] of doors) {
      const b = el('button', 'act', label);
      b.onclick = () => { handoff(fn); };
      row.append(b);
    }
    detail.append(row);
  }
  const masterDoor = m.master ? (() => {
    const n = m.master.candidates?.length ?? 0;
    const b = el('button', n ? 'act primary' : 'act', n ? t('pause.door.masterCount', 'Master Skills ({n})', { n }) : t('pause.master.title', 'Master Skills'));
    b.onclick = () => { statsSec = 'master'; _masterNote = null; render(); };
    return b;
  })() : null;
  if (statsSec !== 'master') {
    const row = el('div', 'px-sheetdoors');
    const n = Object.values(growthDue({ entity: playerEntity, captain: holdingsProvider()?.captain ?? null })).reduce((a, b) => a + b, 0);
    const g = el('button', n ? 'act primary' : 'act', n ? t('pause.door.growthCount', 'Growth ({n})', { n }) : t('pause.door.growth', 'Growth'));
    g.onclick = () => { pauseTab = 'growth'; render(); };
    row.append(g);
    if (masterDoor) row.append(masterDoor);
    detail.append(row);
  }
  wrap.append(detail);
  body.append(wrap);
}

function statsCharacter(detail, m) {
  const head2 = el('div', 'px-qname');
  head2.append(el('span', 'px-qwing'), el('h3', null, m.name || t('pause.stats.adventurer', 'Adventurer')), el('span', 'px-qwing px-flip'));
  detail.append(head2);
  const meta = el('div', 'px-qmeta');
  meta.append(el('span', 'px-qkind', m.career ? t('pause.stats.kindCareer', '{race} {career} \u00b7 Level {level}', { race: m.race, career: m.career, level: m.level })
    : t('pause.stats.kind', '{race} \u00b7 Level {level}', { race: m.race, level: m.level })));
  detail.append(meta);
  detail.append(meterRow(localizedText('health', 'Health'), m.health.now, m.health.max, 'blood'));
  detail.append(meterRow(localizedText('fatigue', 'Fatigue'), m.fatigue.now, m.fatigue.max, ''));
  detail.append(meterRow(localizedText('magicka', 'Magicka'), m.magicka.now, m.magicka.max, 'verdigris'));
  detail.append(pxDivider(t('pause.stats.burden', 'Burden')));
  const g = el('div', 'px-statgrid');
  for (const [label, v] of [[t('menu.save.gold', 'Gold'), String(m.gold)], [t('pause.stats.encumbrance', 'Encumbrance'), `${m.encumbrance.now} / ${m.encumbrance.max}`]]) {
    const r = el('div', 'px-stat');
    r.append(el('span', 'k', label), el('span', 'v', v));
    g.append(r);
  }
  detail.append(g);
  const house = sheetHouse();
  if (house) {
    detail.append(pxDivider(house.title));
    const h = el('div', 'px-statgrid');
    for (const [label, v] of house.rows) { const r = el('div', 'px-stat'); r.append(el('span', 'k', label), el('span', 'v', v)); h.append(r); }
    detail.append(h);
    if (house.word) detail.append(el('p', 'px-note', house.word));
  }
  if (m.arena) {
    detail.append(pxDivider(t('menu.px.arena', 'The Arena')));
    const a = el('div', 'px-statgrid');
    for (const [label, v] of [['Title', m.arena.title ?? t('menu.px.noTitle', 'None yet')], ['Record', m.arena.record], ...(m.arena.banner ? [['Banner', m.arena.banner]] : [])]) {
      const r = el('div', 'px-stat');
      r.append(el('span', 'k', label), el('span', 'v', v));
      a.append(r);
    }
    detail.append(a);
  }
}

function statsEffects(detail) {
  detail.append(pxDivider(t('pause.effects.title', 'Active spells')));
  const bundles = liveBundles(playerEntity).filter((b) => b.showIcon);
  if (!bundles.length) {
    detail.append(el('p', 'px-note', t('pause.effects.none', 'No active spells.')));
    return;
  }
  for (const b of bundles) {
    const r = el('div', 'px-stat px-effect');
    const held = b.bundleType === 'HeldMagicItem';
    const rounds = maxRoundsRemaining(b);
    r.append(el('span', 'k', String(b.name ?? '').replace(/^!+/, '') || t('pause.effects.aSpell', 'A spell')),
      el('span', 'v px-src', held ? t('pause.effects.whileHeld', 'While held') : t('pause.effects.rounds', '{n, plural, one {# round} other {# rounds}}', { n: rounds })));
    if (canEndBundle(b)) {
      const end = el('button', 'act', t('pause.effects.end', 'End'));
      end.type = 'button';
      end.title = t('pause.effects.endTip', 'End this spell now');
      end.onclick = () => { endBundle(playerEntity, b.bundleId); render(); };
      r.append(end);
    }
    detail.append(r);
  }
}

function statsAttributes(detail, m) {
  detail.append(pxDivider(localizedText('helpAttributes', 'Attributes')));
  for (const a of m.attributes) {
    detail.append(meterRow(localizedText(a.key, a.key[0].toUpperCase() + a.key.slice(1)), a.value, 100, ''));
  }
  const boons = boonStatRows(playerEntity);
  if (!boons.length) return;
  detail.append(pxDivider('Boons'));
  for (const [k, v] of boons) {
    const r = el('div', 'px-stat');
    r.append(el('span', 'k', k), el('span', 'v', v));
    detail.append(r);
  }
}

let _masterNote = null;

function statsMaster(detail, m) {
  const ms = m.master;
  if (!ms) return;
  const back = acts([{ label: `\u2039 ${localizedText('helpSkills', 'Skills')}`, onClick: () => { statsSec = 'skills'; _masterNote = null; render(); } }]);
  back.classList.add('px-master-back');
  detail.append(back, pxDivider(t('pause.master.title', 'Master Skills')));
  const lead = !ms.on
    ? (ms.switchable ? t('pause.master.offClassic', 'Off. Your skills stop at 100, as in the original game.') : t('pause.master.off', 'Off.'))
    : t('pause.master.on', 'Pick the skills that can climb past 100, up to 200. Your picks are permanent.');
  detail.append(el('div', 'px-master-lead', lead));
  if (_masterNote) detail.append(el('div', 'px-master-note', _masterNote));
  if (ms.on && (ms.paths?.open || ms.paths?.held)) {
    const card = el('section', 'px-mgroup px-spec');
    card.append(el('div', 'px-master-about', ms.paths.open ? t('pause.master.specMoved', 'Master two schools of magic or two weapon skills to unlock a specialization. The Growth tab shows every path and what it needs.')
      : t('pause.master.specHeld', '{n, plural, one {Your specialization is on the Growth tab.} other {Your specializations are on the Growth tab.}}', { n: ms.paths.held })));
    const go = acts([{ label: t('pause.master.specGo', 'Specializations'), onClick: () => { setGrowthSection('specs'); pauseTab = 'growth'; render(); } }]);
    card.append(go);
    detail.append(card);
  }
  for (const g of ms.groups) {
    const card = el('section', 'px-mgroup');
    const head = el('div', 'px-mhead');
    const pips = el('span', 'px-pips');
    for (let k = 0; k < g.max; k++) pips.append(el('span', k < g.used ? 'px-pip on' : 'px-pip', k < g.used ? '\u25c6' : '\u25c7'));
    head.append(el('span', 'px-mname', g.label), pips, el('span', 'px-mcount', t('pause.master.chosen', '{used} of {max} chosen', { used: g.used, max: g.max })));
    card.append(head);
    for (const sk of g.skills) {
      const row = el('div', sk.mastered ? 'px-mrow2 is-mastered' : sk.candidate ? 'px-mrow2 is-ready' : 'px-mrow2');
      const top = el('div', 'px-mtop');
      top.append(el('span', 'k', `${sk.mastered ? '\u25c6 ' : ''}${sk.name}`), el('span', 'v', String(sk.value)));
      const side = el('div', 'px-mside');
      if (sk.mastered) side.append(el('span', 'px-mtag gold', sk.value >= 200 ? t('pause.master.masteredFull', 'Mastered \u00b7 200') : t('pause.master.mastered', 'Mastered')));
      else if (sk.candidate) {
        const b = el('button', 'act primary px-mbtn', t('pause.master.master', 'Master'));
        b.onclick = () => askCard(sk.rows, () => { _masterNote = ms.master(sk.id).text; render(); });
        side.append(b);
      } else side.append(el('span', 'px-mtag', sk.why));
      const body = el('div', 'px-mbody');
      body.append(top, skillMeter(sk.value, sk.mastered));
      row.append(body, side);
      card.append(row);
    }
    detail.append(card);
  }
  if (ms.switchable) {
    const flip = () => { _masterNote = ms.toggle().text; render(); };
    const foot = acts([{
      label: ms.on ? t('pause.master.turnOff', 'Turn off Master Skills') : t('pause.master.activate', 'Activate Master Skills'), primary: !ms.on,
      onClick: () => {
        if (ms.blocked) { _masterNote = ms.blocked; render(); return; }
        if (ms.on) { flip(); return; }
        askCard([t('pause.master.askTitle', 'Activate Master Skills?'), '', ...t('pause.master.askBody', 'Dangerous dungeons spawn stronger enemies, and skill points past 100 are slow to earn. You can turn this off here at any time.').split('\n')], flip);
      },
    }]);
    foot.classList.add('px-master-foot');
    detail.append(foot);
  }
}

let askUp = /** @type {null | (() => void)} */ (null);
let askSeq = 0;
function askCard(lines, onYes) {
  askUp?.();
  const back = el('div', 'px-master-ask');
  const card = el('div', 'inputbox yesnobox');
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-modal', 'true');
  const rows = el('div', 'inputbox-rows');
  rows.id = `px-ask-${++askSeq}`;
  card.setAttribute('aria-labelledby', rows.id);
  for (const t of lines) rows.append(el('div', 'notice-row center', t));
  const opener = globalThis.document?.activeElement ?? null;
  const under = app && !app.hasAttribute?.('inert') ? app : null;
  let answered = false;
  const answer = (yes) => { if (answered) return; answered = true; close(); if (yes) onYes(); };
  const onKey = (e) => {
    const k = e.code;
    if (k !== 'KeyY' && k !== 'KeyN' && k !== 'Enter' && k !== 'NumpadEnter' && k !== 'Escape') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    answer(k === 'KeyY');
  };
  const close = () => {
    removeEventListener('keydown', onKey, true); back.remove(); under?.removeAttribute?.('inert');
    if (askUp === close) askUp = null;
    if (opener?.isConnected) opener.focus?.({ preventScroll: true });
  };
  addEventListener('keydown', onKey, true);
  askUp = close;
  const bar = acts([
    { label: t('pause.ask.yes', 'Yes'), onClick: () => answer(true) },
    { label: t('pause.ask.no', 'No'), primary: true, onClick: () => answer(false) },
  ]);
  bar.classList.add('yesnobox-acts');
  const hint = el('div', 'notice-hint', t('pause.ask.hint', 'Y yes · N or Enter no'));
  card.append(rows, bar, hint);
  back.append(card);
  document.body.append(back);
  under?.setAttribute?.('inert', '');
  [...(bar.querySelectorAll?.('button') ?? [])].pop()?.focus?.({ preventScroll: true });
}

export function skillTickText(p) {
  if (!p) return '';
  if (p.held === 'cap') return t('pause.skills.tickCap', 'At its limit. Uses aren’t counted');
  if (p.held === 'master') return t('pause.skills.tickMaster', 'At 100. Master it to go higher');
  if (p.held === 'lock') return t('pause.skills.tickLock', 'On hold while a primary skill is at 100. Uses aren’t counted');
  if (p.ready && p.wait > 0) return t('pause.skills.tickReadyLater', 'Ready. Rest or travel to raise it once {hours, plural, one {# more hour has} other {# more hours have}} passed', { hours: Math.ceil(p.wait / 60) });
  if (p.ready) return t('pause.skills.tickReady', 'Ready. Rest or travel to raise it');
  return t('pause.skills.tick', '{have} / {need} uses to the next point', { have: p.have, need: p.need });
}
function statsSkills(detail, m) {
  for (const group of m.groups) {
    if (!group.career && !statsAllSkills) continue;
    if (!group.ids.length) continue;
    detail.append(pxDivider(group.name));
    const grid = el('div', 'px-skillgrid');
    for (const id of group.ids) {
      const r = el('div', 'px-skill');
      const top = el('div', 'px-mtop');
      const mastered = !!m.master?.isMastered?.(id);
      top.append(el('span', mastered ? 'k px-mastered' : 'k', `${mastered ? '\u25c6 ' : ''}${SKILL_NAMES[id] ?? t('pause.skills.unknown', 'Skill {id}', { id })}`), el('span', 'v', m.skillText ? m.skillText(id) : String(m.skill(id))));
      r.append(top, skillMeter(m.skillBase ? m.skillBase(id) : m.skill(id), mastered, m.skill(id)));
      const tick = m.progress ? skillTickText(m.progress(id, ownMinutes())) : '';
      if (tick) r.append(el('div', 'px-skilltick', tick));
      grid.append(r);
    }
    detail.append(grid);
    // DFU appends the hand-to-hand damage line to whichever group contains Hand-to-Hand.
    if (group.ids.includes(SKILLS.HandToHand)) {
      const hth = el('div', 'px-qrow');
      hth.append(document.createTextNode(
        formatText(localizedText('hthDamageFormatString', '{0} dmg: {1}-{2}'), SKILL_NAMES[SKILLS.HandToHand], m.handToHandDamage.min, m.handToHandDamage.max)));
      detail.append(hth);
    }
  }
  const more = el('button', 'px-qrow px-disclose');
  const miscCount = m.groups[3]?.ids.length ?? 0;
  more.append(el('span', 'px-c', '\u25c6'),
    document.createTextNode(statsAllSkills ? t('pause.skills.hideMisc', 'Hide miscellaneous') : t('pause.skills.showMisc', 'Show {n} miscellaneous skills', { n: miscCount })));
  more.onclick = () => { statsAllSkills = !statsAllSkills; render(); };
  detail.append(more);
}

function statsSpecials(detail, m) {
  const rows = m.specials ?? [];
  if (!rows.length) {
    detail.append(pxDivider(t('pause.stats.advantages', 'Advantages')));
    detail.append(el('p', 'px-note', t('pause.specials.none', 'No special advantages or disadvantages.')));
    return;
  }
  for (const [kind, title] of [['advantage', t('pause.stats.advantages', 'Advantages')], ['disadvantage', t('pause.specials.disadvantages', 'Disadvantages')]]) {
    const list = rows.filter((r) => r.kind === kind);
    if (!list.length) continue;
    detail.append(pxDivider(title));
    for (const r of list) {
      const row = el('div', 'px-stat');
      row.append(el('span', 'k', r.label));
      row.append(el('span', 'v px-src', r.source === 'race' ? (m.race || t('pause.specials.race', 'Race')) : (m.career || t('pause.specials.class', 'Class'))));
      detail.append(row);
    }
  }
}

const signedRep = (v) => el('span', `v${v > 0 ? ' won' : v < 0 ? ' bad' : ''}`, v > 0 ? `+${v}` : String(v));

function statsStanding(detail) {
  detail.append(pxDivider(t('pause.standing.reputation', 'Reputation')));
  const reps = playerEntity.sGroupReputations ?? [];
  const groupNames = socialGroupNames();
  for (let i = 0; i < SOCIAL_GROUP_NAMES.length; i++) {
    const r = el('div', 'px-stat');
    r.append(el('span', 'k', groupNames[i]), signedRep(reps[i] ?? 0));
    detail.append(r);
  }
  statsDress(detail, playerEntity);
  statsLaw(detail, playerEntity);
  statsGuilds(detail, playerEntity);
  if (getPref('standingAll')) statsEveryStanding(detail, playerEntity);
  statsHunt(detail, { el, divider: pxDivider, meter: pxMeter });
}

export function statsEveryStanding(detail, entity) {
  for (const g of standingGroups(entity)) {
    detail.append(pxDivider(g.title));
    for (const r of g.rows) {
      const row = el('div', 'px-stat px-org');
      row.append(el('span', 'k', r.name), signedRep(r.rep));
      detail.append(row);
      const way = wayBackQuestLine(guildOfFaction(r.factionId, resolveVariantGuild(entity.factionRep?.dict)), activeMemberships(entity), entity.factionRep);
      if (way) detail.append(el('p', 'px-note', way));
    }
  }
}

export function dressLine(entity) {
  const d = dressStanding(entity);
  const parts = [];
  const groupNames = socialGroupNames();
  for (let i = 0; i < SOCIAL_GROUP_NAMES.length; i++) if (d.groups[i]) parts.push(`${groupNames[i]} ${d.groups[i] > 0 ? '+' : ''}${d.groups[i]}`);
  if (d.temple) parts.push(t('pause.standing.temples', 'Temples {mod}', { mod: `${d.temple > 0 ? '+' : ''}${d.temple}` }));
  return parts.join(', ');
}
export function statsDress(detail, entity) {
  const line = dressLine(entity);
  if (!line) return;
  const r = el('div', 'px-stat px-dress');
  r.append(el('span', 'k', t('pause.standing.dress', 'Dress')), el('span', 'v', line));
  detail.append(r);
}

export function statsLaw(detail, entity, { worldNow = trustedWorldMinutes() } = {}) {
  const rows = lawRows(entity, worldNow);
  if (!rows.length) return;
  detail.append(pxDivider(t('pause.law.title', 'The law')));
  for (const w of rows) {
    const r = el('div', 'px-stat px-law');
    r.append(el('span', 'k', w.region), el('span', 'v px-rank', w.note ? t('pause.law.wordNote', '{word} ({note})', { word: w.word, note: w.note }) : w.word), signedRep(w.rep));
    detail.append(r);
  }
}
export function lawRows(entity, worldNow) {
  const out = [];
  const regions = new Set([...Object.keys(entity?.legalRep ?? {}).map(Number),
    ...(entity?.regionConditions ?? []).map((r, i) => ((r?.severePunishmentFlags ?? 0) & 1 ? i : -1)).filter((i) => i >= 0)]);
  for (const i of regions) {
    if (!Number.isInteger(i) || i < 0) continue;
    const rep = legalRepOf(entity, i);
    const left = banishmentLeft(entity, i, worldNow);
    if (rep === 0 && left === 0) continue;
    const days = banishmentDaysLeft(entity, i, worldNow);
    const real = Number.isFinite(left) ? worldSpanRealWords(left) : null;
    const note = left !== 0 ? (Number.isFinite(left)
      ? (real
        ? t('pause.law.banishedDaysReal', 'banished, {days, plural, one {# day} other {# days}} left, {real} (pardon: {gold} gold)', { days, real, gold: pardonPrice(entity, i) })
        : t('pause.law.banishedDays', 'banished, {days, plural, one {# day} other {# days}} left (pardon: {gold} gold)', { days, gold: pardonPrice(entity, i) }))
      : t('pause.law.banished', 'banished (pardon: {gold} gold)', { gold: pardonPrice(entity, i) }))
      : rep < KNOWN_CRIMINAL_BELOW ? t('pause.law.known', 'known to the watch (fine: {gold} gold)', { gold: challengeFine(entity, i, { worldNow }) }) : '';
    out.push({ region: REGION_NAMES[i] ?? t('pause.law.region', 'Region {i}', { i }), rep, word: legalStandingWord(rep), note });
  }
  return out.sort((a, b) => a.rep - b.rep);
}

export function statsGuilds(detail, entity) {
  // Called Memberships so it is not a second "Guilds" over the every-faction list below (statsEveryStanding).
  detail.append(pxDivider(t('pause.guilds.memberships', 'Memberships')));
  const book = affiliations(entity, { now: dateFromClassicMinutes(Math.floor(ownMinutes())), online: isOnlinePage() });
  if (!book.length) {
    detail.append(el('p', 'px-note', t('pause.guilds.noneYet', 'You have not joined a guild, temple or order yet.')));
    return;
  }
  for (const a of book) {
    const r = el('div', 'px-stat px-guild');
    r.append(el('span', 'k', a.affiliation), el('span', 'v px-rank', a.probation ? t('pause.guilds.probation', '{title} (on probation)', { title: a.title }) : a.title), signedRep(a.rep));
    detail.append(r);
    for (const w of a.warnings) detail.append(el('p', 'px-note', w));
    if (a.owed > 0) detail.append(el('p', 'px-note', t('pause.guilds.owed', '{owed} more standing pending, up to {max} per real day (resets at midnight UTC).', { owed: a.owed, max: ROLL_GAIN_DAY_MAX })));
  }
}

export function questTimerWords(log, key) {
  const r = questRail(log ?? { active: [], finished: [] });
  const q = [...r.active, ...r.hidden].find((row) => row.key === key);
  if (!q || q.clockSeconds == null) return null;
  return { text: t('pause.journal.timeRemains', 'Time left: {left}', { left: remainWords(q.clockSeconds) }), urgent: q.clockSeconds < QUEST_URGENT_SECONDS };
}

function armQuestTimer(span, key) {
  if (questTimer) { clearInterval(questTimer); questTimer = null; }
  questTimer = setInterval(() => {
    const w = questTimerWords(hooks.questLog?.(), key);
    if (!w) { render(); return; }
    span.textContent = w.text;
    span.className = `px-qtimer${w.urgent ? ' urgent' : ''}`;
  }, 1000);
}

function pxDivider(word) {
  const d = el('div', 'px-divider');
  d.append(el('span', 'px-gem'), el('span', 'px-divword', word), el('span', 'px-gem'));
  return d;
}

function questWhere(message, cls, { wayOnly = false, skip = null } = {}) {
  const said = targetWords(entryTarget(message, { canFindPlace: hooks.canFindPlace, currentLocationName: hooks.currentLocationName }));
  const door = typeof hooks.showQuestPlace === 'function' ? hooks.showQuestPlace : null;
  if (!said || (wayOnly && !(said.find && door)) || (skip && said.find?.locationName === skip.locationName && said.find?.regionName === skip.regionName)) return null;
  const box = el('div', cls);
  box.append(el('span', `${cls}-place`, said.where));
  if (said.find && door) {
    const go = el('button', 'act', WHERE_TEXT.show);
    go.type = 'button';
    go.title = WHERE_TEXT.showLabel(said.where);
    go.setAttribute('aria-label', WHERE_TEXT.showLabel(said.where));
    const find = said.find;
    go.onclick = () => { handoff(() => door(find)); };
    box.append(go);
  }
  if (said.note) box.append(el('span', `${cls}-note`, said.note));
  return box;
}
function latestPlace(sel) {
  const t = entryTarget(sel.written?.at(-1)?.message, { canFindPlace: hooks.canFindPlace, currentLocationName: hooks.currentLocationName });
  return t?.find ?? null;
}

function pauseQuests(body) {
  if (!hooks.questLog) {
    body.append(el('p', 'px-note', t('pause.journal.notWired', 'The journal isn\u2019t available here yet.')));
    return;
  }
  const log = hooks.questLog() ?? { active: [], finished: [] };
  const rail0 = questRail(log);
  const { finished, hidden } = rail0;
  const active = [...rail0.active, ...unloggedRail(log)];
  const shelved = shelvedRail(log);
  const clean = hooks.journalClean?.() ?? null;
  const offers = (clean?.offers?.() ?? []).map((o) => ({ key: `r:${o.id}`, name: offerRowWords(o), offer: o }));
  const LINE_ORDER = { running: 0, retry: 1, shelved: 1, waiting: 1, offered: 2, done: 3 };
  const lines = (log.lines ?? []).map((l) => ({ key: `l:${l.id}`, name: l.title, line: l }))
    .sort((a, b) => (LINE_ORDER[a.line.state] ?? 9) - (LINE_ORDER[b.line.state] ?? 9));
  const ladderRows = (log.ladders ?? []).map((g) => ({ key: `g:${g.key}`, name: g.name, ladder: g }));
  lines.push(...ladderRows);
  const story = (clean?.storyAgain?.() ?? []).map((s) => ({ key: `st:${s.questName}`, name: s.title, story: s }));
  if (!active.length && !finished.length && !hidden.length && !shelved.length && !offers.length && !lines.length && !story.length) {
    body.append(el('p', 'px-note', t('pause.journal.none', 'No active quests.')));
    if (questShelfSaid) { body.append(el('p', 'px-note', questShelfSaid)); questShelfSaid = null; }
    return;
  }
  const shown = questShowHidden ? hidden : [];
  const rows = [...offers, ...active, ...story, ...shown, ...shelved, ...finished, ...lines];
  if (questShelfSaid && !rows.some((r) => r.key === questSel)) { body.append(el('p', 'px-note', questShelfSaid)); questShelfSaid = null; }
  if (!rows.some((r) => r.key === questSel)) {
    const onHud = followOn() ? questTracker.tracked()?.id : null;
    questSel = (onHud != null ? rows.find((r) => r.id === onHud)?.key : null) ?? rows[0]?.key ?? null;
  }
  const sel = rows.find((r) => r.key === questSel);

  const wrap = el('div', 'px-journal');
  const rail = el('div', 'px-qrail');
  const railList = (items, cls) => {
    for (const q of items) {
      const b = el('button', `px-qrow${cls}${q.key === questSel ? ' on' : ''}`);
      b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(questTitleOf(q.name)));
      if (q.clockSeconds != null) b.append(el('span', 'px-qtimed', '\u25c6'));
      b.onclick = () => { questSel = q.key; questReveal = true; render(); };
      rail.append(b);
    }
  };
  const mains = active.filter((q) => q.main);
  const drawnLines = new Set(lines.filter((r) => r.line).map((r) => r.line.id));
  const lineOfStep = (q) => { const at = lineStepOf(q.questName); return at && drawnLines.has(at.line.id) ? at.line.id : null; };
  const sides = active.filter((q) => !q.main && !lineOfStep(q));
  const section = (label, items, cls, first = false) => {
    rail.append(el('div', `px-qarch${first ? ' px-qfirst' : ''}`, label));
    if (items.length) railList(items, cls);
    else rail.append(el('div', 'px-qnone', '\u2014'));
  };
  if (offers.length) { rail.append(el('div', 'px-qarch px-qfirst', t('ql.journal.rewards', 'Rewards waiting'))); railList(offers, ' px-qreward'); }
  section(t('pause.journal.main', 'Main Quests'), [...mains, ...story], '', !offers.length);
  section(t('pause.journal.side', 'Side Quests'), sides, '');
  if (lines.length) {
    rail.append(el('div', 'px-qarch', t('ql.journal.lines', 'Questlines')));
    for (const q of lines) {
      const state = q.line?.state ?? 'running';
      const cls = ['px-qrow', 'px-qlinerow'];
      if (state === 'done') cls.push('done');
      if (q.key === questSel) cls.push('on');
      const b = el('button', cls.join(' '));
      b.append(el('span', 'px-c', '\u25c6'), document.createTextNode(questTitleOf(q.name)));
      b.title = q.ladder ? t('ql.journal.ladderRow', 'Your guild\u2019s quests, rank by rank') : lineStateWords(state);
      b.onclick = () => { questSel = q.key; questReveal = true; render(); };
      rail.append(b);
      if (q.line) railList(active.filter((s) => lineOfStep(s) === q.line.id), ' px-qstep');
    }
  }
  if (questShowHidden && hidden.length) section(t('pause.journal.hidden', 'Hidden'), hidden, ' done');
  if (shelved.length) section(t('pause.journal.abandoned', 'Abandoned'), shelved, ' done');
  section(t('pause.journal.archived', 'Archived'), finished, ' done');
  const railAct = (label, onclick) => {
    const b = el('button', 'px-qrow done', label);
    b.style.cssText = 'font-size:12px;margin-top:6px';
    b.onclick = onclick;
    rail.append(b);
  };
  if (clean && finished.length) {
    const armed = journalCleanArmed === 'clear';
    railAct(armed ? t('pause.journal.clearArmed', 'Click again to clear archive') : t('pause.journal.clear', 'Clear archive ({n})', { n: finished.length }), () => {
      if (journalCleanArmed !== 'clear') { journalCleanArmed = 'clear'; render(); return; }
      journalCleanArmed = null;
      clean.clearFinished?.();
      if (String(questSel).startsWith('f:')) questSel = null;
      render();
    });
  }
  if (hidden.length) {
    railAct(questShowHidden ? t('pause.journal.hideHidden', 'Hide hidden ({n})', { n: hidden.length }) : t('pause.journal.showHidden', 'Show hidden ({n})', { n: hidden.length }), () => {
      questShowHidden = !questShowHidden;
      if (!questShowHidden && hidden.some((q) => q.key === questSel)) questSel = null;
      render();
    });
  }
  wrap.append(rail);

  const detail = el('div', 'px-qdetail');
  if (sel?.offer) {
    const head2 = el('div', 'px-qname');
    head2.append(el('span', 'px-qwing'), el('h3', null, questTitleOf(sel.offer.title)), el('span', 'px-qwing px-flip'));
    const takeKey = (i) => `take:${sel.offer.id}:${i}`;
    const armedTake = sel.offer.pieces.findIndex((_, i) => journalCleanArmed === takeKey(i));
    detail.append(head2, qlOfferDetail(document, sel.offer, (i) => {
      if (journalCleanArmed !== takeKey(i)) { journalCleanArmed = takeKey(i); render(); return; }
      journalCleanArmed = null;
      clean?.takeOffer?.(sel.offer.id, i); questSel = null; render();
    }, { armed: armedTake }));
  } else if (sel?.line) {
    const head2 = el('div', 'px-qname');
    head2.append(el('span', 'px-qwing'), el('h3', null, questTitleOf(sel.line.title)), el('span', 'px-qwing px-flip'));
    detail.append(head2, qlLineDetail(document, sel.line, { titleText: (k) => TITLE_TEXT[k] ?? k }));
    if (sel.line.state === 'offered' && clean?.takeLine) {
      const acts = el('div', 'px-qacts');
      acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin:6px 0 8px';
      const armed = journalCleanArmed === sel.key;
      const go = el('button', 'act', armed ? t('ql.journal.takeUpArmed', 'Click again to take it up') : t('ql.journal.takeUp', 'Take it up'));
      go.title = t('ql.journal.takeUpTitle', 'Begin this questline: its first step starts now');
      go.onclick = () => {
        if (journalCleanArmed !== sel.key) { journalCleanArmed = sel.key; render(); return; }
        journalCleanArmed = null;
        questShelfSaid = clean.takeLine(sel.line.id)?.text ?? null;
        render();
      };
      acts.append(go);
      detail.append(acts);
    }
  } else if (sel?.story) {
    const head2 = el('div', 'px-qname');
    head2.append(el('span', 'px-qwing'), el('h3', null, questTitleOf(sel.name)), el('span', 'px-qwing px-flip'));
    detail.append(head2, el('p', 'px-note', t('quest.story.stalled', 'This step of the main story ended before the story could go on.')));
    const acts = el('div', 'px-qacts');
    acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin:6px 0 8px';
    const armed = journalCleanArmed === sel.key;
    const go = el('button', 'act', armed ? t('quest.story.againArmed', 'Click again to take it up') : t('quest.story.again', 'Take it up again'));
    go.title = t('quest.story.againTitle', 'Start this step of the main story again from the beginning, so the story can go on');
    go.onclick = () => {
      if (journalCleanArmed !== sel.key) { journalCleanArmed = sel.key; render(); return; }
      journalCleanArmed = null;
      const out = clean.startStoryAgain(sel.story.questName);
      questShelfSaid = out?.text ?? null;
      if (out?.ok) questSel = `a:${out.uid}`;
      render();
    };
    acts.append(go);
    detail.append(acts);
  } else if (sel?.ladder) {
    const head2 = el('div', 'px-qname');
    head2.append(el('span', 'px-qwing'), el('h3', null, questTitleOf(sel.ladder.name)), el('span', 'px-qwing px-flip'));
    detail.append(head2, qlLadderDetail(document, sel.ladder));
  } else if (sel) {
    const head2 = el('div', 'px-qname');
    head2.append(el('span', 'px-qwing'), el('h3', null, questTitleOf(sel.name)), el('span', 'px-qwing px-flip'));
    detail.append(head2);
    const isShelvedRow = String(sel.key).startsWith('s:');
    if (sel.entries?.length && !isShelvedRow) {
      const meta = el('div', 'px-qmeta');
      if (sel.clockSeconds != null) {
        const urgent = sel.clockSeconds < QUEST_URGENT_SECONDS;
        const timer = el('span', `px-qtimer${urgent ? ' urgent' : ''}`, t('pause.journal.timeRemains', 'Time left: {left}', { left: remainWords(sel.clockSeconds) }));
        meta.append(timer);
        armQuestTimer(timer, sel.key);
      }
      if (followOn() && sel.id != null) meta.append(trackButton(document, sel.id, questTitleOf(sel.name)));
      if (meta.childNodes.length) detail.append(meta);
      const where = questWhere(sel.written?.at(-1)?.message, 'px-qwhere');
      if (where) detail.append(where);
    }
    { const block = qlObjectivesBlock(document, sel.ql); if (block) detail.append(block); }
    if (sel.entries && isBountyQuestId(sel.id)) {
      const acts = el('div', 'px-qacts');
      acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin:6px 0 8px';
      if (bountyQuestShareable(sel.id)) {
        const sh = el('button', 'act', t('pause.journal.share', 'Share with party'));
        sh.onclick = () => { shareBountyQuest(sel.id); render(); };
        acts.append(sh);
      }
      const armed = bountyAbandonArmed === sel.id;
      const ab = el('button', 'act', armed ? t('pause.journal.abandonArmed', 'Click again to abandon') : t('pause.journal.abandon', 'Abandon bounty'));
      ab.onclick = () => {
        if (bountyAbandonArmed !== sel.id) { bountyAbandonArmed = sel.id; render(); return; }
        bountyAbandonArmed = null;
        abandonBountyQuest(sel.id);
        questSel = null;
        render();
      };
      acts.append(ab);
      detail.append(acts);
    }
    if (sel.entries && isHuntQuestId(sel.id)) {
      const acts = el('div', 'px-qacts');
      acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin:6px 0 8px';
      const armed = bountyAbandonArmed === sel.id;
      const ab = el('button', 'act', armed ? t('pause.journal.abandonArmed', 'Click again to abandon') : t('pause.journal.abandonHunt', 'Abandon hunt'));
      ab.onclick = () => {
        if (bountyAbandonArmed !== sel.id) { bountyAbandonArmed = sel.id; render(); return; }
        bountyAbandonArmed = null;
        abandonHuntQuest(sel.id);
        questSel = null;
        render();
      };
      acts.append(ab);
      detail.append(acts);
    }
    if (clean) {
      const acts = el('div', 'px-qacts');
      acts.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin:6px 0 8px';
      if (isShelvedRow && sel.id != null && clean.reclaim) {
        const rc = el('button', 'act', t('pause.journal.reclaim', 'Reclaim quest'));
        rc.onclick = () => { const out = clean.reclaim(sel.id); questShelfSaid = out?.text ?? null; if (out?.ok) questSel = `a:${sel.id}`; render(); };
        acts.append(rc);
      } else if (sel.entries && sel.id != null && clean.abandon && clean.canAbandon?.(sel.id)) {
        const armed = journalCleanArmed === `ab:${sel.id}`;
        const ab = el('button', 'act', armed ? t('pause.journal.abandonArmed', 'Click again to abandon') : t('pause.journal.abandonQuest', 'Abandon quest'));
        ab.onclick = () => {
          if (journalCleanArmed !== `ab:${sel.id}`) { journalCleanArmed = `ab:${sel.id}`; render(); return; }
          journalCleanArmed = null;
          const out = clean.abandon(sel.id);
          questShelfSaid = out?.text ?? null;
          if (out?.ok) questSel = `s:${sel.id}`;
          render();
        };
        acts.append(ab);
      }
      if (!isShelvedRow && sel.entries && sel.id != null && clean.restart && clean.canRestart?.(sel.id)) {
        const armed = journalCleanArmed === `rs:${sel.id}`;
        const rs = el('button', 'act', armed ? t('pause.journal.restartArmed', 'Click again to restart') : t('pause.journal.restart', 'Restart quest'));
        rs.title = t('pause.journal.restartTitle', 'Restart this quest from the beginning. Anything it spawned or gave you is removed.');
        rs.onclick = () => {
          if (journalCleanArmed !== `rs:${sel.id}`) { journalCleanArmed = `rs:${sel.id}`; render(); return; }
          journalCleanArmed = null;
          const out = clean.restart(sel.id);
          questShelfSaid = out?.text ?? null;
          if (out?.ok) questSel = `a:${out.uid}`;
          render();
        };
        acts.append(rs);
      }
      if (sel.entries?.length && sel.id != null && !isShelvedRow) {
        const isHidden = hidden.some((q) => q.key === sel.key);
        const hb = el('button', 'act', isHidden ? t('pause.journal.unhide', 'Unhide') : t('pause.journal.hide', 'Hide from journal'));
        hb.onclick = () => {
          if (isHidden) clean.unhide?.(sel.id);
          else { clean.hide?.(sel.id); questSel = null; }
          render();
        };
        acts.append(hb);
      } else if (!sel.entries) {
        const index = Number(String(sel.key).slice(2));
        const armed = journalCleanArmed === sel.key;
        const rb = el('button', 'act', armed ? t('pause.journal.removeArmed', 'Click again to remove') : t('pause.journal.remove', 'Remove'));
        rb.onclick = () => {
          if (journalCleanArmed !== sel.key) { journalCleanArmed = sel.key; render(); return; }
          journalCleanArmed = null;
          clean.removeFinished?.(index);
          questSel = null;
          render();
        };
        acts.append(rb);
      }
      if (acts.childNodes.length) detail.append(acts);
      if (questShelfSaid) { detail.append(el('p', 'px-note', questShelfSaid)); questShelfSaid = null; }
    }
    if (sel.entries) {
      const latest = sel.entries[sel.entries.length - 1];
      const desc = el('div', 'px-qdesc');
      for (const line of latest ?? []) desc.append(el('p', null, line));
      if (latest) detail.append(desc);
      else if (!sel.ql?.objectives?.length) detail.append(el('p', 'px-note', t('pause.journal.unwritten', 'Nothing is written in your journal for this quest yet.')));
      if (sel.entries.length > 1) {
        detail.append(pxDivider(t('pause.journal.title', 'Journal')));
        const offered = latestPlace(sel);
        for (let i = sel.entries.length - 2; i >= 0; i--) {
          const e = el('div', 'px-qentry');
          const mark = el('span', 'px-qmark', '\u25c7');
          const text = el('div');
          for (const line of sel.entries[i]) text.append(el('p', null, line));
          const was = questWhere(sel.written?.[i]?.message, 'px-qentry-where', { wayOnly: true, skip: offered });
          if (was) text.append(was);
          e.append(mark, text);
          detail.append(e);
        }
      }
    } else {
      const verdict = sel.success == null ? null
        : sel.when ? (sel.success ? t('pause.journal.completedAt', 'Completed at {when}', { when: sel.when }) : t('pause.journal.endedAt', 'Ended at {when}', { when: sel.when }))
          : (sel.success ? t('pause.journal.completed', 'Completed') : t('pause.journal.ended', 'Ended'));
      if (verdict) detail.append(el('p', `px-qverdict${sel.success ? ' won' : ''}`, verdict));
      const desc = el('div', 'px-qdesc');
      for (const line of sel.lines) {
        if (line === '') { desc.append(el('div', 'px-qgap')); continue; }
        desc.append(el('p', null, line));
      }
      const outcome = filedOutcome(log.finished?.[Number(String(sel.key).slice(2))]);
      if (outcome) desc.append(el('p', 'px-qoutcome', t('quest.outcome.filed', 'Outcome: {text}', { text: outcome })));
      detail.append(desc);
    }
  }
  if (questShelfSaid) { detail.append(el('p', 'px-note', questShelfSaid)); questShelfSaid = null; }
  wrap.append(detail);
  body.append(wrap);
  if (questReveal) {
    questReveal = false;
    if (globalThis.matchMedia?.('(max-width: 480px)')?.matches) Promise.resolve().then(() => { if (detail.isConnected !== false) detail.scrollIntoView?.({ block: 'start' }); });
  }
}

function render() {
  if (!app) return;
  repaintKeepingScroll(app, () => { const fresh = repaintInPlace(); if (fresh !== true) renderInto(fresh); }, { focus: true });
}

const PATCH_LISTS = '.subrail, .opt-filters, .opt-body, .detail, .look-grid';
const wholeMenu = () => `${currentLocale()}|${getPref('dfmodTextureDetail')}|${getPref('hudScale')}|${getPref('mapScale')}|${getPref('textScale')}`;
let paintedWhole = '';
/** @type {ResizeObserver | null} */
let toolsObserver = null;
/** @returns {true | HTMLElement | null} */
function repaintInPlace() {
  if (section !== 'settings' && section !== 'overhauls') return null;
  const live = [...app.children].find((n) => n.classList?.contains('shell'));
  if (!live || wholeMenu() !== paintedWhole) return null;
  toolsObserver = null;
  const fresh = buildShell();
  // The key bindings hold their armed key and prompt by node, so they always repaint in full.
  if (live.querySelector('.opt-bindings') || fresh.querySelector('.opt-bindings')) return fresh;
  if (!patchInPlace(live, fresh, PATCH_LISTS, { skip: isDressMark, drop: [NAV_MARK] })) return fresh;
  // The toolbar built for the patch never reaches the page, so its observer stops here.
  toolsObserver?.disconnect();
  toolsObserver = null;
  return true;
}

function renderInto(built = null) {
  paintedWhole = wholeMenu();
  if (groundTimer) { clearInterval(groundTimer); groundTimer = null; }
  if (questTimer) { clearInterval(questTimer); questTimer = null; }
  stopTimers();
  stopPost();
  stopSeason();
  app.innerHTML = '';
  if (app.dataset) { if (onTitle()) app.dataset.overTitle = ''; else delete app.dataset.overTitle; }
  if (section === 'home') { renderHome(); return; }
  if (mode === 'boot') {
    const ground = document.createElement('canvas');
    ground.className = 'px-ground';
    const vw = () => globalThis.innerWidth ?? 1280;
    const vh = () => globalThis.innerHeight ?? 720;
    drawPixelGround(ground, vw(), vh(), 0);
    const still = typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      const t0 = Date.now();
      groundTimer = setInterval(() => drawPixelGround(ground, vw(), vh(), (Date.now() - t0) / 1000), 125);
    }
    app.append(ground, el('div', 'px-vignette'));
  }
  app.append(built ?? buildShell());
}

function buildShell() {
  const shell = el('div', 'shell');

  const side = el('aside', 'side');
  const brand = el('div', 'brand');
  const h1 = el('h1');
  const homeMark = el('button', 'brand-home');
  homeMark.type = 'button';
  homeMark.setAttribute('aria-label', t('menu.home.homeAria', 'Bunnyfall: main menu'));
  homeMark.append(brandMark());
  homeMark.onclick = () => go('home');
  h1.append(homeMark);
  brand.append(h1);
  side.append(brand);

  const rail = el('nav', 'rail');
  const homeRow = el('button', 'railbtn railhome');
  homeRow.append(el('span', 'rk', mode === 'pause' ? t('menu.home.back', 'Back') : t('menu.home.aria', 'Main menu')));
  homeRow.onclick = () => go('home');
  rail.append(homeRow);
  for (const label of sections) {
    const id = idOf(label);
    if (sections === SECTIONS_BOOT && label === HOME_OFFLINE[0]) rail.append(el('span', 'railgroup', t('menu.home.offline', 'Offline')));
    const b = el('button', `railbtn${id === section ? ' on' : ''}`);
    b.append(el('span', 'rk', railLabel(label)));
    b.onclick = RAIL_ACTS[id] ? () => onAction(RAIL_ACTS[id]) : () => go(id);
    rail.append(b);
  }
  side.append(rail);

  const foot = el('div', 'foot');
  foot.append(document.createTextNode(`${t('menu.foot.build', 'build')} `));
  foot.append(el('span', null, BUILD_TAG));
  side.append(foot);

  const pane = el('main', 'pane');
  if (section === 'settings') {
    pane.style.overflow = 'hidden';
    paneSettings(pane);
  } else {
    pane.append(head(railLabel(sections.find((l) => idOf(l) === section))));
    const body = el('div', 'body');
    if (confirming) body.append(confirmCard());
    else {
      ({
        continue: paneContinue, new: paneNew, load: paneLoad, online: paneOnline,
        test: paneTest,
        save: paneSave, exit: paneExit,
        overhauls: paneOverhauls,
        screenshots: drawShotsPane,
        tutorials: drawTutorialsPane,
        about: paneAbout, begin: paneBegin,
      })[section](body);
    }
    pane.append(body);
  }

  shell.append(side, pane);
  return shell;
}

let backArmed = null;
function onKey(e) {
  const release = e.type === 'keyup';
  if (release) {
    if (e.code !== backArmed) return;
    backArmed = null;
  }
  if (e.metaKey) return;
  // This handler is in capture and reaches a key before any modal it opened, so the asset picker keeps its Escape.
  if (assetPickerOpen()) return;
  if (askUp) return;
  // DFU reserves no key, Escape included, so an armed rebind takes it and this handler stands down.
  if (captureArmed()) return;
  // The mod key capture registers after this handler, so stand down or its key walks the back stack first.
  if (textKeyCapture) return;
  if (peerBindBusy()) return;
  if (plusBindsOpen()) return;
  if (workstationOpen()) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && !(e.key === 'Escape' && t.closest?.('.px-postwin'))) return;
  const pauseKey = mode === 'pause' && eventMeans(e, 'Escape');
  // A pause action bound to a Ctrl or Alt combo must still close the screen, so only other chords are refused.
  if (!pauseKey && (e.ctrlKey || e.altKey)) return;
  if (overlayAction(e) !== 'back' && !pauseKey) return;
  const back = accountOpen ? () => closeAccount()
    : timersOpen && timersView ? () => { timersOpen = false; timersFocusBack = true; render(); }
    : postOpen && postView ? () => { postOpen = false; postKeep = {}; postFocusBack = true; render(); }
    : seasonOpen && seasonView ? () => closeSeason()
    : mode === 'pause' && pauseTab === 'craft' && craftWorkshopBusy() ? () => { setDownCraftWorkshop(); render(); }
    : profActUnderWay() ? () => { setDownProfAct(); render(); }
    : confirming ? () => { answered(); render(); }
    : sheetOpen ? () => { sheetOpen = false; render(); }
      : controlsPromptOpen() ? () => dismissControlsPrompt()
      : section !== 'home' ? () => { const from = section; go('home'); if (mode !== 'pause') focusDoor(from); }
        : mode === 'pause' && pauseTab === 'growth' && stageLive() ? () => { if (!growthBack()) onAction('resume'); }
        : mode === 'pause' ? () => onAction('resume')
          : homeLevel !== 'top' && twoQuestionDoor() ? () => { const from = homeLevel; homeLevel = 'top'; render(); focusDoor(from); }
            : null;
  if (!back) return;
  e.preventDefault();
  e.stopPropagation();
  if (mode === 'pause' && !release) {
    // The pause face closes on the key release, as DFU does, so the press only arms and repeats do nothing.
    if (!e.repeat) backArmed = e.code;
    return;
  }
  back();
}

// A locked pointer sends every mouse event to the locked element, so overlays get no clicks until it is dropped.
function releaseLock() {
  try {
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  } catch { }
}

export function mountEnhancedMenu(host, {
  onAction: handler = () => {}, mode: m = 'boot', hooks: h = {},
  at = null,
} = {}) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  app = host;
  onAction = handler;
  mode = m === 'pause' ? 'pause' : 'boot';
  hooks = h ?? {};
  questRepairSaid = null;
  accountOpen = false;
  acctFlow = null; acctPaint = null;
  timersOpen = false;
  timersFocusBack = false;
  postOpen = false;
  postFocusBack = false;
  postKeep = {};
  if (!morrowindDataCounted()) {
    countMorrowindArchives().then(() => { if (app === host && host.isConnected) render(); }).catch(() => {});
  }
  cloudAsked = false;
  faceKeep.clear();
  cloudArm = null;
  cloudWhy = null;
  realmAsked = false; realmRows = null; realmBusy = false; realmLinesAsked = false; realmLineIds = null;
  realmWords = [takeRealmNotice(globalThis.sessionStorage)].filter(Boolean);
  sections = mode === 'pause' ? SECTIONS_PAUSE : SECTIONS_BOOT;
  section = 'home';
  homeLevel = 'top';
  pauseTab = 'system';
  if (PAUSE_TAB_IDS.includes(at)) pauseTab = at;
  else if (at && sections.some((l) => idOf(l) === at)) section = at;
  questSel = null;
  bountyAbandonArmed = null;
  journalCleanArmed = null;
  questShowHidden = false;
  questReveal = false;
  statsSec = 'character';
  resetProfPages();
  resetCompanionRoster();
  holdSec = 'stable';
  famSec = 'tree';
  resetFamilyPages();
  resetHoldingsPages(); resetFleetPage(); resetCollectionsPage();
  resetCraftTab(at);
  resetGrowthTab(at);
  statsAllSkills = false;
  sysSec = 'save';
  category = CATEGORIES[0].id;
  pickedKey = null;
  sheetOpen = false;
  confirming = null;
  optQuery = '';
  optFilter = 'all';
  pickedFeature = null;
  discardControlsStaging();
  seasonOpen = false;
  seasonFocusBack = false;
  if (craftPageAt(at)) { pauseTab = 'craft'; }
  else if (FAMILY_PAGE_SECTIONS.some(([id]) => id === at)) { pauseTab = 'family'; famSec = at; }
  else if (growthPageAt(at)) pauseTab = 'growth';
  else if (at === 'mailbox') postOpen = true;
  else if (at === 'report') { postOpen = true; postKeep = { view: 'report' }; }
  else if (at === 'season') { seasonOpen = true; seasonFocusIn = true; }
  else if (at === 'collections' || COLLECTION_PARTS.some(([id]) => id === at)) { pauseTab = 'holdings'; holdSec = 'collections'; if (at !== 'collections') setCollectionsPart(at); }
  else if (at === 'companions') { pauseTab = 'holdings'; holdSec = 'companions'; }
  _eff = null;
  render();
  keyHandler = onKey;
  backArmed = null;
  globalThis.addEventListener('keydown', keyHandler, { capture: true });
  globalThis.addEventListener('keyup', keyHandler, { capture: true });
  resizeHandler = () => { if (mode === 'boot' && section === 'home') render(); };
  globalThis.addEventListener('resize', resizeHandler);
  lockHandler = releaseLock;
  releaseLock();
  if (typeof document !== 'undefined') document.addEventListener('pointerlockchange', lockHandler);
  globalThis.__menu = () => JSON.stringify({
    mode, section, category, pickedKey,
    sections: sections.map(idOf),
    rows: [...host.querySelectorAll('.row')].length,
  });
  return {
    asksFirst: () => mode === 'pause' && pauseTab === 'growth' && growthAsks(),
    unmount() {
      if (keyHandler) globalThis.removeEventListener('keydown', keyHandler, { capture: true });
      if (keyHandler) globalThis.removeEventListener('keyup', keyHandler, { capture: true });
      if (lockHandler && typeof document !== 'undefined') document.removeEventListener('pointerlockchange', lockHandler);
      if (resizeHandler) globalThis.removeEventListener('resize', resizeHandler);
      if (groundTimer) { clearInterval(groundTimer); groundTimer = null; }
      if (textKeyCapture) { globalThis.removeEventListener('keydown', textKeyCapture, true); textKeyCapture = null; }
      if (questTimer) { clearInterval(questTimer); questTimer = null; }
      stopTimers();
      releaseShotsPane();
      stopPost();
      releaseTutorialsPane();
      stopSeason();
      releaseGrowthTab();
      askUp?.();
      discardControlsStaging();
      footObs?.disconnect?.(); footObs = null;
      acctPaint = null; acctOff?.(); acctOff = null;
      keyHandler = null;
      lockHandler = null;
      resizeHandler = null;
      host.innerHTML = '';
      app = null;
      onAction = () => {};
      hooks = {};
      delete globalThis.__menu;
    },
  };
}

export function runEnhancedMenu(doc = document) {
  const host = doc.createElement('div');
  host.id = 'enhanced-menu';
  host.style.cssText = 'position:fixed;inset:0;z-index:12;background:#0e1013;overflow:hidden';
  doc.body.append(host);
  return new Promise((resolve) => {
    const menu = mountEnhancedMenu(host, {
      onAction: (action) => {
        if (action === 'delete') return;
        menu.unmount();
        host.remove();
        resolve(action);
      },
    });
  });
}
