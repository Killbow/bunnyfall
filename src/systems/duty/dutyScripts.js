// @ts-check
// BUNNYFALL: how each Duty Finder boss's fight is staged (systems/duty/dutyStage.js): the title card's line, the bar's
// look, the song, what the boss says as each phase begins, and the arena hazards it throws in each phase. A phase is
// the boss's `kitPhase` (0 before its file's first threshold). A hazard is [pattern, every seconds] (dutyHazards.js).
// Balance: docs/notes/duty-finder.md.
import { t } from '../../ui/textManager.js';

/**
 * @typedef {[string, number]} HazardBeat
 * @typedef {{ line?: () => string, hazards: HazardBeat[] }} StagePhase
 * @typedef {{ epithet: () => string, theme: string, ring: string, song: string, tint: string, phases: StagePhase[] }} StageScript
 */

/** @type {Record<string, StageScript>} */
export const DUTY_STAGES = {
  // The Sunken Barrow
  'duty-grave-warden': {
    epithet: () => t('duty.stage.warden.title', 'Keeper of the Barrow Doors'), theme: 'necro', ring: '#9fd49a', song: 'hulda1', tint: 'blight',
    phases: [
      { hazards: [['graves', 11]] },
      { line: () => t('duty.stage.warden.p1', 'Morrow: "Up, my sleepers. Up!"'), hazards: [['graves', 9], ['out', 15]] },
      { line: () => t('duty.stage.warden.p2', 'Morrow: "No one leaves the barrow."'), hazards: [['graves', 7], ['out', 12]] },
    ],
  },
  'duty-weeping-bride': {
    epithet: () => t('duty.stage.bride.title', 'Who Waits at the Altar'), theme: 'sea', ring: '#a9c8ff', song: 'ilsabetDark', tint: 'frost',
    phases: [
      { hazards: [['spread', 12]] },
      { line: () => t('duty.stage.bride.p1', 'The Bride wails, and the cold comes in waves.'), hazards: [['in', 13], ['spread', 10]] },
      { line: () => t('duty.stage.bride.p2', 'The Bride: "Stay with me. Stay with me forever."'), hazards: [['in', 10], ['lanes', 12]] },
    ],
  },
  'duty-ossric-unburied': {
    epithet: () => t('duty.stage.ossric.title', 'Lord of the Sunken Barrow'), theme: 'necro', ring: '#c9a2ff', song: 'rodneyCourt', tint: 'blight',
    phases: [
      { hazards: [['graves', 10], ['cross', 14]] },
      { line: () => t('duty.stage.ossric.p1', 'Ossric: "The barrow remembers every name."'), hazards: [['quarters', 13], ['graves', 9]] },
      { line: () => t('duty.stage.ossric.p2', 'Ossric draws the barrow\'s dead into himself. Find the light!'), hazards: [['haven', 18], ['graves', 8]] },
    ],
  },
  // Orcstone Hold
  'duty-gutrak-ironjaw': {
    epithet: () => t('duty.stage.gutrak.title', 'Gatebreaker of Orcstone'), theme: 'brass', ring: '#e0b060', song: 'edrinGate', tint: 'dust',
    phases: [
      { hazards: [['lanes', 11]] },
      { line: () => t('duty.stage.gutrak.p1', 'Gutrak: "Break them! Break them all!"'), hazards: [['lanes', 9], ['out', 13]] },
      { line: () => t('duty.stage.gutrak.p2', 'Gutrak foams at the jaw and charges the walls.'), hazards: [['rows', 8], ['out', 11]] },
    ],
  },
  'duty-shaman-vrask': {
    epithet: () => t('duty.stage.vrask.title', 'Voice of the Bone Drums'), theme: 'brass', ring: '#9fe07a', song: 'edrinNight1', tint: 'blight',
    phases: [
      { hazards: [['spread', 11]] },
      { line: () => t('duty.stage.vrask.p1', 'Vrask beats the bone drum. The floor answers.'), hazards: [['quarters', 12], ['spread', 10]] },
      { line: () => t('duty.stage.vrask.p2', 'Vrask: "The spirits want your blood!"'), hazards: [['meteors', 10], ['in', 14]] },
    ],
  },
  'duty-warlord-brugash': {
    epithet: () => t('duty.stage.brugash.title', 'Warlord of Orcstone Hold'), theme: 'brass', ring: '#ff9a4a', song: 'edrinNight2', tint: 'red',
    phases: [
      { hazards: [['cross', 12], ['lanes', 15]] },
      { line: () => t('duty.stage.brugash.p1', 'Brugash: "You fight well. Now fight my Hold!"'), hazards: [['quarters', 12], ['rows', 13]] },
      { line: () => t('duty.stage.brugash.p2', 'Brugash raises the war banner. Rocks fall from the roof. Get to the clear ground!'), hazards: [['haven', 17], ['meteors', 11]] },
    ],
  },
  // The Ember Vault
  'duty-cinder-matron': {
    epithet: () => t('duty.stage.matron.title', 'Mother of the Vault Fires'), theme: 'brass', ring: '#ffb060', song: 'aldousTurn', tint: 'fire',
    phases: [
      { hazards: [['meteors', 11]] },
      { line: () => t('duty.stage.matron.p1', 'The Matron flares white-hot.'), hazards: [['meteors', 9], ['out', 13]] },
      { line: () => t('duty.stage.matron.p2', 'The Matron: "Burn with me, children."'), hazards: [['quarters', 11], ['meteors', 8]] },
    ],
  },
  'duty-ashen-seducer': {
    epithet: () => t('duty.stage.seducer.title', 'Smile in the Smoke'), theme: 'star', ring: '#ff7ab0', song: 'veylDuel1', tint: 'red',
    phases: [
      { hazards: [['spread', 11], ['in', 16]] },
      { line: () => t('duty.stage.seducer.p1', 'The Seducer laughs: "Come closer. Closer."'), hazards: [['in', 11], ['lanes', 13]] },
      { line: () => t('duty.stage.seducer.p2', 'The Seducer\'s wings catch fire. The smoke burns!'), hazards: [['cross', 10], ['spread', 9]] },
    ],
  },
  'duty-kragh-lord-of-embers': {
    epithet: () => t('duty.stage.kragh.title', 'Lord of Embers'), theme: 'brass', ring: '#ff5a2a', song: 'rodneyBare', tint: 'fire',
    phases: [
      { hazards: [['meteors', 11], ['cross', 15]] },
      { line: () => t('duty.stage.kragh.p1', 'Kragh: "My Vault is my body, mortals."'), hazards: [['quarters', 12], ['meteors', 10]] },
      { line: () => t('duty.stage.kragh.p2', 'Kragh sets the Vault alight. Find a place the fire will not reach!'), hazards: [['haven', 16], ['meteors', 9]] },
    ],
  },
  // The Breach
  'breach-wall-warden': {
    epithet: () => t('duty.stage.wallWarden.title', 'Last Guard of the Broken Wall'), theme: 'star', ring: '#b8a8ff', song: 'veylDark', tint: 'blight',
    phases: [
      { hazards: [['lanes', 11]] },
      { line: () => t('duty.stage.wallWarden.p1', 'The Wall Warden plants his feet: "None pass the Breach."'), hazards: [['rows', 10], ['out', 13]] },
    ],
  },
  'breach-lampless-abbess': {
    epithet: () => t('duty.stage.abbess.title', 'Who Put Out the Lamps'), theme: 'star', ring: '#c0b0ff', song: 'ilsabetLamps', tint: 'blight',
    phases: [
      { hazards: [['spread', 12]] },
      { line: () => t('duty.stage.abbess.p1', 'The Abbess prays to the dark, and it answers.'), hazards: [['quarters', 12], ['spread', 10]] },
      { line: () => t('duty.stage.abbess.p2', 'The Abbess: "Kneel, and the dark will keep you."'), hazards: [['in', 11], ['graves', 9]] },
    ],
  },
  // The Long Shadow throws its own strikes (systems/breach/longShadow.js); the stage adds only the haven at the end.
  'breach-long-shadow': {
    epithet: () => t('duty.stage.shadow.title', 'What Hunts Behind the Wall'), theme: 'star', ring: '#8a7aff', song: 'veylBeasts', tint: 'blight',
    phases: [
      { hazards: [] },
      { line: () => t('duty.stage.shadow.p1', 'The Long Shadow splits in two.'), hazards: [] },
      { line: () => t('duty.stage.shadow.p2', 'The light gutters. The dark rises from the floor. Stand in what light is left!'), hazards: [['haven', 20]] },
    ],
  },
};

/** A boss's stage, or a plain one for a boss with none. @param {string} slug @returns {StageScript} */
export function dutyStageOf(slug) {
  return DUTY_STAGES[slug] ?? { epithet: () => '', theme: 'necro', ring: '#ffd080', song: 'hulda1', tint: 'white', phases: [{ hazards: [] }] };
}

export const DUTY_STAGE_TEXT = Object.freeze({
  sealed: () => t('duty.stage.sealed', 'The way behind you slams shut.'),
  barred: () => t('duty.stage.barred', 'The gate ahead stays shut while its keeper stands.'),
  opened: () => t('duty.stage.opened', 'The gates grind open.'),
  falls: (/** @type {string} */ name) => t('duty.stage.falls', '{name} falls', { name }),
  fallsSub: () => t('duty.stage.fallsSub', 'The way on is open.'),
  complete: () => t('duty.stage.complete', 'Duty complete'),
  completeSub: () => t('duty.stage.completeSub', 'The way out is open at the far end of the hall.'),
  portal: () => t('duty.stage.portal', 'A way out opens at the far end of the hall. Walk into it to leave the duty.'),
  wayOut: () => t('duty.stage.wayOut', 'Leave the duty'),
});
