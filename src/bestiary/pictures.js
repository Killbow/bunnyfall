// @ts-check
// A kit file's pictures, installed as vendor textures in its own archive (as the Magebreaker Sentinel's were).
// Poses mode: five poses x three views, `public/art/bestiary/<slug>/<pose>-<view>.png`, laid out in the classic
// mobile records (ai's MobileUnit reads walk 0-4, attack 5-9, hurt 10-14, idle 15-19) plus the dead at 20 (front)
// and 21 (back). Frames mode: a file names its archive, its art folder and the images of each record. Base mode: the
// base enemy's own sprites (no art of its own), usually with a `wash` (motion.js applyMotion draws it).
// A file whose image fails to load falls back to its base enemy's sprite, never an invisible foe.
// Card: tools/codex/cards/bestiary-pictures.md.
import { KIT_ARCHIVE_MIN, KIT_ID_MIN, POSES, VIEWS } from './bestiaryLaw.js';

export const POSE_RECORDS = Object.freeze({ move: 0, attack: 5, hurt: 10, idle: 15, dead: 20 });
export const POSE_ATTACK_FRAMES = Object.freeze([0, 0, -1, 1, 1]);   // frame 0 the wind-up, held; 1 the strike
export const POSES_DEAD_BACK = 21;

/** The view a mobile facing record (0 front, 1 front three-quarter, 2 side, 3 back three-quarter, 4 back) shows.
 *  `back` is exactly where a backstab lands (characters/enemyMotor.js isBackFacing: record % 5 > 2).
 *  @param {number} facing @returns {'front'|'side'|'back'} */
export const viewOfFacing = (facing) => (facing <= 1 ? 'front' : facing === 2 ? 'side' : 'back');

/** A file's texture archive: its own in frames mode, else one per kit id from KIT_ARCHIVE_MIN; null in base mode
 *  (its base enemy's). @param {any} file @returns {number|null} */
export const kitArchiveOf = (file) => (file.pictures.mode === 'base' ? null : file.pictures.archive ?? KIT_ARCHIVE_MIN + (file.id - KIT_ID_MIN));

/**
 * The record a file shows for a state and facing.
 * @param {any} file
 * @param {'move'|'windup'|'strike'|'idle'|'hurt'|'dead'} state
 * @param {number} facing 0..4
 */
export function recordFor(file, state, facing) {
  const f = Math.max(0, Math.min(4, facing | 0));
  if (file.pictures.mode === 'frames') {
    const r = file.pictures.layout?.[state === 'windup' || state === 'strike' ? 'attack' : state];
    if (state === 'dead') return (file.pictures.corpse?.record ?? 0) + (file.pictures.corpse?.byFacing && f >= 3 ? 1 : 0);
    return Number.isInteger(r) ? r + f : f;
  }
  if (state === 'dead') return file.pictures.mode === 'base' ? 0 : f >= 3 ? POSES_DEAD_BACK : POSE_RECORDS.dead;   // base: its classic corpse
  if (state === 'windup' || state === 'strike') return POSE_RECORDS.attack + f;
  return POSE_RECORDS[state] + f;
}

/** Every image a file names, as [record, frame, url path under the app root]. @param {any} file */
export function pictureFrames(file) {
  const out = [];
  const p = file.pictures;
  if (p.mode === 'base') return out;
  if (p.mode === 'frames') {
    for (const [rec, names] of Object.entries(p.records)) names.forEach((n, i) => out.push([Number(rec), i, `art/${p.dir}/${n}.png`]));
    return out;
  }
  const img = (pose, view) => `art/bestiary/${file.slug}/${pose}-${view}.png`;
  for (let f = 0; f < 5; f++) {
    const v = viewOfFacing(f);
    out.push([POSE_RECORDS.move + f, 0, img('idle', v)]);
    out.push([POSE_RECORDS.attack + f, 0, img('windup', v)]);
    out.push([POSE_RECORDS.attack + f, 1, img('strike', v)]);
    out.push([POSE_RECORDS.hurt + f, 0, img('hurt', v)]);
    out.push([POSE_RECORDS.idle + f, 0, img('idle', v)]);
  }
  out.push([POSE_RECORDS.dead, 0, img('dead', 'front')]);
  out.push([POSES_DEAD_BACK, 0, img('dead', 'back')]);
  return out;
}

/** The fifteen poses-mode PNG paths, relative to public/ (what the check tool looks for). @param {any} file */
export const poseFiles = (file) => POSES.flatMap((pose) => VIEWS.map((view) => `art/bestiary/${file.slug}/${pose}-${view}.png`));

const _fallen = new Set();
/** Whether a file's pictures failed and it shows its base enemy instead. @param {string} slug */
export const picturesFallen = (slug) => _fallen.has(slug);

/**
 * Installs a file's pictures. `deps` are the texture doors (render/textureReplacement.js addVendorTextures,
 * world/billboardXml.js registerBillboardXml), the app root, a fetch, and `fallBack`, called once if any image fails
 * (the installer then shows the base enemy's sprite).
 * @param {any} file
 * @param {{ addVendorTextures: (e: any[]) => number, registerBillboardXml: (k: string, m: any) => void, root: string|URL,
 *   fetchBytes?: (url: URL) => Promise<Uint8Array>, fallBack: (file: any) => void, probe?: boolean }} deps
 */
export function installPictures(file, deps) {
  const archive = kitArchiveOf(file);
  if (archive == null) return { archive, frames: 0 };
  const p = file.pictures;
  const s = Array.isArray(p.scale) ? p.scale : [p.scale ?? 1, p.scale ?? 1];
  const fetchBytes = deps.fetchBytes ?? (async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${file.slug} picture ${url}: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  });
  const fail = () => { if (_fallen.has(file.slug)) return; _fallen.add(file.slug); deps.fallBack(file); };
  const images = new Map();
  const loadOf = (path) => () => {
    if (!images.has(path)) {
      images.set(path, fetchBytes(new URL(path, deps.root)).catch((error) => { images.delete(path); fail(); throw error; }));
    }
    return images.get(path);
  };
  const entries = [], scales = {};
  const frames = pictureFrames(file);
  for (const [record, frame, path] of frames) {
    entries.push({ archive, record, frame, map: 'Albedo', standIn: true, readOnly: true, fileName: `${archive}_${record}-${frame}`, load: loadOf(path) });
    scales[record] = [s[0], s[1]];
  }
  deps.addVendorTextures(entries);
  deps.registerBillboardXml(`bestiary-${file.slug}`, { [archive]: scales });
  // One image fetched up front: a file whose art is missing falls back before its first spawn.
  if ((deps.probe ?? typeof document !== 'undefined') && frames.length) loadOf(frames[0][2])().catch(() => {});
  return { archive, frames: frames.length };
}

/** A frames-mode file's charge records: the brace while its charge winds up, the dash while it runs (and a puppet's
 *  for a moment after its charge landed). Null otherwise, or when its pictures fell back.
 *  @param {any} file @param {any} tactics @param {number} now */
export function chargeRecordOf(file, tactics, now) {
  const c = file?.pictures?.charge;
  if (!c || _fallen.has(file.slug)) return null;
  if (tactics?.state === 'windup' && tactics.blow?.kind === 'charge') return c.ready;
  if (tactics?.state === 'dash'
    || (tactics?.puppet && tactics.landed?.kind === 'charge' && now - tactics.landed.at < 0.45)) return c.dash;
  return null;
}
