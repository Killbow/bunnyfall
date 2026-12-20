import { EDITOR_MODS } from '../mods/editorMods.js';

export const CATEGORIES = Object.freeze([
  tab("graphics", "Graphics", [
    sec("quality", "Quality", [
      "preset:graphics"]),
    sec("character", "Character display", [
      "card:paperdoll", "port:spellVisualsFirstPerson", "port:spellVisualsThirdPerson",
      "port:aurasFirstPerson", "port:aurasThirdPerson"]),
    sec("display", "Display", [
      "Video/FieldOfView", "feat:render-scale", "Video/TargetFrameRate", "Video/VSync", "port:showFps", "Video/Fullscreen",
      "Video/ExclusiveFullscreen", "Video/ResolutionWidth", "Video/ResolutionHeight", "Video/QualityLevel", "Video/RunInBackground"]),
    sec("distance", "View distance & detail", [
      "feat:land-view-distance", "Experimental/TerrainDistance", "feat:ground-sharpness", "feat:cloud-quality", "feat:real-windows",
      "Experimental/TerrainHeightmapPixelError", "Experimental/AssetCacheThreshold"]),
    sec("light", "Lighting & brightness", [
      "feat:enhanced-lighting", "feat:modded-lighting", "feat:first-person-lighting", "Enhancements/DungeonAmbientLightScale",
      "Enhancements/NightAmbientLightScale", "Enhancements/PlayerTorchLightScale", "Spells/EnableSpellLighting", "Spells/EnableSpellShadows",
      "Video/AmbientLitInteriors"]),
    sec("sky", "Sky, water & weather", [
      "feat:enhanced-environments", "feat:enhanced-water", "feat:water-quality", "feat:mod-heat-haze", "feat:mod-snowfall"]),
    sec("plants", "Plants, trees & wind", [
      "feat:grass", "feat:wind", "feat:mod-windfall", "feat:mod-low-poly-trees", "feat:mod-seasons-iliac-bay"]),
    sec("looks", "Textures & looks", [
      "link:overhauls", "feat:dungeon-wall-style", "feat:close-interior-gaps", "Video/RandomDungeonTextures", "Video/MainFilterMode", "GUI/GUIFilterMode", "GUI/VideoFilterMode",
      "Video/EnableTextureArrays", "GUI/AccelerateUICopyTexture"]),
    sec("retro", "Retro look", [
      "Video/RetroRenderingMode", "Video/PostProcessingInRetroMode", "Video/UseMipMapsInRetroMode", "feat:retro-mip-bias", "Video/RetroModeAspectCorrection",
      "Video/PalettizationLUTShift"]),
    sec("shadows", "Daggerfall Unity's shadows", [
      "Video/DungeonLightShadows", "Video/InteriorLightShadows", "Video/ExteriorLightShadows", "Video/MobileNPCShadows",
      "Video/GeneralBillboardShadows", "Video/NatureBillboardShadows", "Video/DungeonShadowDistance", "Video/InteriorShadowDistance",
      "Video/ExteriorShadowDistance", "Video/ShadowResolutionMode"]),
    sec("effects", "Post effects", [
      "Effects/AntialiasingMethod", "Effects/AntialiasingFXAAFastMode", "Effects/AntialiasingSMAAQuality", "Effects/AntialiasingTAASharpness",
      "Effects/AmbientOcclusionEnable", "Effects/AmbientOcclusionMethod", "Effects/AmbientOcclusionIntensity", "Effects/AmbientOcclusionThickness",
      "Effects/AmbientOcclusionRadius", "Effects/AmbientOcclusionQuality", "Effects/BloomEnable", "Effects/BloomIntensity", "Effects/BloomThreshold",
      "Effects/BloomDiffusion", "Effects/BloomFastMode", "Effects/DepthOfFieldEnable", "Effects/DepthOfFieldFocusDistance", "Effects/DepthOfFieldAperture",
      "Effects/DepthOfFieldFocalLength", "Effects/DepthOfFieldMaxBlurSize", "Effects/DitherEnable", "Effects/ColorBoostEnable", "Effects/ColorBoostRadius",
      "Effects/ColorBoostIntensity", "Effects/ColorBoostDungeonScale", "Effects/ColorBoostExteriorScale", "Effects/ColorBoostInteriorScale",
      "Effects/ColorBoostDungeonFalloff"]),
  ]),
  tab("gameplay", "Gameplay", [
    sec("general", "General", [
      "Enhancements/LoiterLimitInHours", "Controls/InstantRepairs", "Controls/AllowMagicRepairs", "ChildGuard/PlayerNudity"]),
    sec("quests", "Quests", [
      "port:questRepair", "feat:questlines", "feat:nearby-quests", "feat:choose-guild-jobs", "Enhancements/GuildQuestListBox", "GUI/CanDropQuestItems",
      "GUI/QuestRumorWeight", "GUI/EnableQuestDebugger"]),
    sec("dungeons", "Dungeons", [
      "feat:smaller-dungeons", "Experimental/SmallerDungeons", "feat:medium-dungeons", "feat:world-dungeon-sizes", "feat:varied-dungeon-monsters",
      "Enhancements/AlternateRandomEnemySelection", "feat:mod-aquatic-sprites", "feat:mod-bunnyfall-dungeons",
      ...EDITOR_MODS.map((mod) => `feat:mod-${mod.vendor}`)]),
    sec("loot", "Loot & items", [
      "feat:quick-loot", "feat:lockpick-minigame", "feat:loot-rarity", "feat:mod-unleveledloot", "feat:mod-roleplay-realism-items", "feat:mod-physical-items"]),
    sec("light", "Your light", [
      "feat:torches-from-items", "Enhancements/PlayerTorchFromItems", "feat:mod-handheld-torches"]),
    sec("character", "Character & survival", [
      "feat:mod-oblivion-remaster-leveling", "feat:mod-project-legacy", "feat:mod-climates-calories", "feat:mod-roleplay-realism"]),
    sec("moving", "Climbing & gathering", [
      "feat:enhanced-climbing", "Enhancements/AdvancedClimbing", "feat:resource-highlights", "feat:mod-foraging"]),
    sec("start", "Starting a new game", [
      "Startup/StartInDungeon", "Startup/StartCellX", "Startup/StartCellY"]),
    sec("camera", "Camera", [
      "feat:mw-shoulder-camera", "feat:mod-eye-of-the-beholder"]),
    sec("others", "Other players", [
      "card:peerSprites", "feat:rp-talk-bubbles", "feat:rp-talk-dots"]),
    sec("advanced", "Advanced", [
      "Enhancements/LypyL_GameConsole"]),
  ]),
  tab("combat", "Combat", [
    sec("enemies", "Enemies", [
      "feat:enhanced-ai", "Enhancements/EnhancedCombatAI", "feat:mod-meanermonsters", "feat:mod-daggerfall-enemy-expansion", "feat:enemy-infighting", "Enhancements/EnemyInfighting"]),
    sec("rules", "Rules & armour", [
      "feat:mod-pcaao", "MeleeAttacks/MeleeAttackFriendlyProtection", "MeleeAttacks/MeleeAttackDetection"]),
    sec("weapons", "Weapons in hand", [
      "feat:weapon-glow", "feat:mod-weapon-widget", "feat:mod-shield-widget", "feat:mod-readied-spellcasting-hands", "feat:mod-diverse-weapons", "feat:bows-left-hand", "Enhancements/BowLeftHandWithSwitching"]),
    sec("morrowind", "With Morrowind data", [
      "feat:mod-weapon-sheathing", "feat:steel-helm", "feat:beast-footwear", "feat:beast-helmets", "feat:mw-spell-effects", "feat:mw-body-motion", "feat:mw-npc-bodies", "feat:mw-billboard-look", "feat:mw-model-detail", "feat:npc-marks"]),
    sec("aftermath", "Seeing & bleeding", [
      "feat:combat-impact", "feat:enhanced-combat-visuals", "feat:ability-pixel-look", "feat:blood"]),
    sec("sea", "At sea", [
      "feat:naval-combat"]),
  ]),
  tab("world", "World", [
    sec("land", "Land", [
      "feat:tamriel-land", "feat:landforms", "feat:rivers", "feat:real-forests", "feat:wild-forests", "feat:landmarks", "feat:bantha-jungle", "feat:climate-blend", "feat:rock-paint", "feat:road-verges", "feat:mod-roads-hazelnut"]),
    sec("weather", "Weather & ambience", [
      "feat:weather-events", "feat:air-life", "feat:mod-better-ambience"]),
    sec("towns", "Towns & people", [
      "feat:living-world", "feat:mod-beautiful-villages", "feat:mod-beautiful-cities", "feat:mod-windmills-kamer", "feat:mod-kings-gambit", "feat:town-watch"]),
    sec("cities", "Grand cities", [
      "feat:city-towers", "feat:city-storeys", "feat:city-terraces", "feat:city-infill", "feat:city-props", "feat:city-yards", "feat:city-steps", "feat:city-crowds", "feat:city-paving", "feat:city-roofs", "feat:city-roof-dressing"]),
    sec("encounters", "Wilderness & encounters", [
      "feat:mod-world-of-daggerfall", "feat:wilderness-camps", "feat:road-encounters", "feat:mod-world-events-raiding-parties"]),
    sec("travel", "Travel", [
      "feat:mod-travel-options", "feat:mod-immersive-travel", "feat:mod-horse-cart-and-cargo", "feat:horse-care", "feat:wagon-upkeep"]),
    sec("sea", "The sea & ships", [
      "feat:mod-come-sail-away", "feat:mod-detailed-ships", "feat:mod-warm-ashes-ships", "feat:mod-iliac-puddle-no-more", "feat:mod-ocean-holes"]),
  ]),
  tab("interface", "Interface", [
    sec("language", "Language", ["port:language"]),
    sec("hud", "HUD", [
      "port:windowScale", "port:hudScale", "port:hudLock", "port:hudBars", "port:hudReset", "feat:calm-hud", "feat:vital-rates", "feat:shield-bar", "port:foeBarStyle", "port:hitText", "port:foeIcons", "feat:quick-slots", "feat:hotbar-modifiers", "feat:hotbar-rows", "GUI/Crosshair",
      "GUI/InteractionModeIcon", "GUI/EnableArrowCounter", "feat:near-death-warning", "Enhancements/NearDeathWarning",
      // Retired with the canvas HUD: listed so the section's "Not available here" group says why.
      "GUI/EnableVitalsIndicators", "GUI/IconsPositioningScheme", "GUI/SwapHealthAndFatigueColors", "GUI/LargeHUD", "GUI/LargeHUDDocked",
      "GUI/LargeHUDUndockedScale", "GUI/LargeHUDUndockedAlignment", "GUI/LargeHUDUndockedOffsetWeapon", "GUI/LargeHUDOffsetHorse"]),
    sec("messages", "Messages & prompts", [
      "feat:event-board", "feat:mod-world-tooltips", "feat:mod-ambient-text", "GUI/ShowQuestJournalClocksAsCountdown", "GUI/DungeonExitWagonPrompt",
      "GUI/IllegalRestWarning", "GUI/DisableEnemyDeathAlert"]),
    sec("quests", "Quest help", [
      "feat:quest-herald", "feat:quest-tracker", "feat:quest-marks", "feat:quest-guidance", "feat:quest-objective-line"]),
    sec("dungeons", "Dungeon help", [
      "feat:dungeon-sense", "feat:dungeon-echoes", "feat:dungeon-way-out", "feat:dungeon-route-line"]),
    sec("maps", "Maps", [
      "port:mapScale", "feat:enhanced-map", "feat:world-map-3d", "feat:dungeon-map-3d", "feat:tamriel-map", "GUI/TravelMapLocationsOutline", "GUI/EnableGeographicBackgrounds"]),
    sec("townmap", "Town map", [
      "Map/ExteriorMapDefaultZoomLevel", "Map/ExteriorMapResetZoomLevelOnNewLocation", "Map/AutomapTempleColor", "Map/AutomapShopColor",
      "Map/AutomapTavernColor", "Map/AutomapHouseColor"]),
    sec("dungeonmap", "Dungeon map", [
      "Map/AutomapNumberOfDungeons", "Map/AutomapDisableMicroMap", "Map/AutomapRememberSliceLevel", "Map/AutomapAlwaysMaxOutSliceLevel",
      "Map/DungeonMicMapQoL", "Map/DunMicMapInnerColor", "Map/DunMicMapBorderColor"]),
    sec("windows", "Inventory, talk & shops", [
      "GUI/HelmAndShieldMaterialDisplay", "GUI/EnableInventoryInfoPanel", "GUI/EnableEnhancedItemLists",
      "GUI/EnableModernConversationStyleInTalkWindow", "GUI/ShopQualityPresentation", "GUI/ShopQualityHUDDelay"]),
    sec("sheet", "Character sheet", [
      "port:standingAll"]),
    sec("tooltips", "Tooltips", [
      "GUI/EnableToolTips", "GUI/ToolTipDelayInSeconds", "GUI/ToolTipTextColor", "GUI/ToolTipBackgroundColor"]),
    sec("start", "Starting up & loading", [
      "port:skipStartVideo", "feat:loading-screen", "GUI/ShowOptionsAtStart", "GUI/HideLoginName"]),
  ]),
  tab("audio", "Audio", [
    sec("volume", "Volume", [
      "Controls/SoundVolume", "Controls/MusicVolume", "port:monsterVolume", "port:companionVolume", "port:horseVolume", "port:animalVolume"]),
    sec("music", "Music", [
      "Audio/AlternateMusic", "Audio/SoundFont", "port:midiOut", "port:combatMusic"]),
    sec("sounds", "Sounds", [
      "feat:enhanced-sounds", "feat:mod-immersive-footsteps", "feat:combat-voices", "Enhancements/CombatVoices", "feat:rp-talk-voices", "card:nightSounds"]),
  ]),
  tab("controls", "Controls", [
    sec("look", "Mouse & looking", [
      "Controls/MouseLookSensitivity", "Controls/InvertMouseVertical", "Controls/MouseLookSmoothingFactor"]),
    sec("attack", "Attacking", [
      "Controls/WeaponSwingMode", "Controls/WeaponSensitivity", "Controls/WeaponAttackThreshold", "Controls/BowDrawback", "Controls/Handedness", "port:heavySwings"]),
    sec("move", "Moving", [
      "Controls/ToggleSneak", "Controls/MovementAcceleration", "port:dodgeTap"]),
    sec("controller", "Game controller", [
      "port:padCursorAssist", "Controls/EnableController", "Controls/JoystickLookSensitivity", "Controls/JoystickCursorSensitivity",
      "Controls/JoystickMovementThreshold", "Controls/JoystickDeadzone"]),
    sec("touch", "Touchscreen", [
      "port:touchLookSensitivity", "port:touchAnalogStick", "port:touchStickAnchor", "port:touchGyroLook", "port:touchGyroSensitivity",
      "port:touchHaptics", "port:touchButton1", "port:touchButton2", "port:touchButton3", "port:touchFullscreen"]),
    sec("bindings", "Key bindings", [
      "bindings"]),
  ]),
  tab("accessibility", "Accessibility", [
    sec("motion", "Motion", [
      "Controls/HeadBobbing", "Controls/CameraRecoilStrength", "port:techniqueMotion", "port:peerSpellShake", "port:reducedMotion", "port:screenFlashes", "Effects/MotionBlurEnable", "Effects/MotionBlurShutterAngle",
      "Effects/MotionBlurSampleCount", "Effects/VignetteEnable", "Effects/VignetteIntensity", "Effects/VignetteSmoothness", "Effects/VignetteRoundness",
      "Effects/VignetteRounded"]),
    sec("reading", "Readability", [
      "GUI/DimAlphaStrength", "GUI/SDFFontRendering"]),
    sec("danger", "Danger shapes", [
      "port:dangerPalette", "port:telegraphFill"]),
    sec("presses", "Presses and timing", [
      "port:bossTimingPress"]),
  ]),
  tab("mods", "Mods & files", [
    sec("files", "Your files", [
      "card:morrowind", "card:packs"]),
    sec("dfu", "Daggerfall Unity's mod system", [
      "Enhancements/LypyL_ModSystem", "Enhancements/AssetInjection", "Enhancements/CompressModdedTextures", "Experimental/CustomBooksImport",
      "Daggerfall/MyDaggerfallPath", "Daggerfall/MyDaggerfallUnitySavePath", "Daggerfall/MyDaggerfallUnityScreenshotsPath"]),
    sec("index", "Every mod", [
      "mods-index"]),
  ]),
]);

function tab(id, title, sections) { return Object.freeze({ id, title, sections: Object.freeze(sections) }); }
function sec(id, title, items) { return Object.freeze({ id, title, items: Object.freeze(items) }); }

export const CATEGORY_IDS = Object.freeze(CATEGORIES.map((c) => c.id));

export const isSettingItem = (item) => !/^[a-z-]+:/.test(item) && item.includes('/') || false;

const _of = new Map();
const _where = new Map();
for (const t of CATEGORIES) {
  let n = 0;
  for (const s of t.sections) {
    for (const item of s.items) {
      _where.set(item, { tab: t, section: s });
      if (isSettingItem(item)) _of.set(item, { cat: t.id, order: n++ });
    }
  }
}

export const categoryOf = (key) => _of.get(key)?.cat ?? null;
export const orderOf = (key) => _of.get(key)?.order ?? -1;
export const keysOf = (catId) => (CATEGORIES.find((c) => c.id === catId)?.sections ?? []).flatMap((s) => s.items.filter(isSettingItem));
export const whereIs = (item) => _where.get(item) ?? null;
export function optionPath(item, { section = true } = {}) {
  const w = whereIs(item);
  if (!w) return 'Settings';
  return ['Settings', w.tab.title, ...(section && w.tab.sections.length > 1 ? [w.section.title] : [])].join(' \u203a ');
}
