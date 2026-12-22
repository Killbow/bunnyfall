// @ts-check
// The hidden bosses' stones outdoors: a boss's plaque at its wild site, reading the names of its first killers from the
// account service (`/v1/bestiary/plaques`), and each `landmark` clue's carving by its landmark, which marks the boss
// found when read (bestiary/bossFound.js). Both are classic gravestone flats, drawn through the kit's draws
// (bestiary/kitDraws.js) and pressed through its targets (bestiary/kitTargets.js). Card: tools/codex/cards/bestiary-clues.md.
import { registry } from './registry.js';
import { landmarkCarvings } from './clues.js';
import { addKitDraw } from './kitDraws.js';
import { addKitTargets, KIT_TARGET_PREFIX } from './kitTargets.js';
import { billboardSize } from '../world/rmbFlats.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../player/activate.js';
import { t } from '../ui/textManager.js';

export const STONE_ARCHIVE = 206;          // TEXTURE.206, the graveyard's stones
export const PLAQUE_RECORD = 20;           // a grey slab
export const CARVING_RECORD = 21;          // a mossy slab
export const STONE_SCALE = 2;              // drawn as standing stones, twice a headstone's size
export const STONE_DRAW_M = 300;           // a stone is drawn within this many metres of the eye
export const PLAQUE_FRESH_MS = 5 * 60 * 1000;
const NATIVE_PER_M = 40;
const PLAQUE_STEP_M = 3;                   // a plaque with no spot of its own stands this far past the arena's north edge

export const PLAQUE_TEXT = Object.freeze({
  plaque: (/** @type {string} */ name) => t('bestiary.plaque.title', 'Stone of {name}', { name }),
  carving: () => t('bestiary.carving.title', 'A carving'),
  names: (/** @type {string} */ name, /** @type {string} */ names) => t('bestiary.plaque.names', '{name} was laid to rest here by {names}.', { name, names }),
  blank: (/** @type {string} */ name) => t('bestiary.plaque.blank', 'The stone is blank. Nobody has yet laid {name} to rest.', { name }),
  worn: () => t('bestiary.plaque.worn', 'The names on the stone are too worn to read just now.'),
  found: (/** @type {string} */ name) => t('bestiary.carving.found', 'You know now where {name} waits. Your map marks the place.', { name }),
});

/** A list of names in words: "A", "A and B", "A, B and C". @param {string[]} names */
export function nameList(names) {
  if (names.length <= 1) return names[0] ?? '';
  return t('bestiary.plaque.list', '{some} and {last}', { some: names.slice(0, -1).join(', '), last: names[names.length - 1] });
}

/**
 * The stones the switched-on hidden bosses stand: a plaque at each wild site and a carving for each landmark clue,
 * each with its native spot. @param {() => readonly any[]} [files]
 * @returns {{ key: string, slug: string, kind: 'plaque'|'carving', at: number[], text: string }[]}
 */
export function kitStones(files = () => registry.all()) {
  const out = [];
  for (const f of files()) {
    const w = registry.bossOn(f) && !f.boss.roams ? f.boss.site?.wild : null;   // a roaming boss stands no plaque
    if (!w) continue;
    const at = w.plaque ?? [w.at[0], w.at[1] + (f.boss.arena.r + PLAQUE_STEP_M) * NATIVE_PER_M];
    out.push({ key: `${KIT_TARGET_PREFIX}plaque:${f.slug}`, slug: f.slug, kind: /** @type {const} */ ('plaque'), at, text: '' });
  }
  landmarkCarvings(files).forEach((c, i) => out.push({ key: `${KIT_TARGET_PREFIX}carving:${c.slug}:${i}`, slug: c.slug, kind: /** @type {const} */ ('carving'), at: c.at, text: c.text }));
  return out;
}

/**
 * @param {{ renderer: any, getTexture: (a: number) => Promise<any>, uploadRecord: (a: number, r: number) => void,
 *   toScene: (at: number[]) => number[]|null, eye: () => number[]|null, outdoors: () => boolean, say: (text: string) => void,
 *   plaques: (slugs: string[]) => Promise<any>, nameOf: (slug: string) => string, markFound: (slug: string) => boolean,
 *   files?: () => readonly any[], nowMs?: () => number }} deps
 */
export function createKitStones(deps) {
  const nowMs = deps.nowMs ?? (() => Date.now());
  /** @type {any} */
  let tex = null, loading = false;
  /** @type {Map<string, any>} */
  const batches = new Map();
  /** The stones near the eye this frame, with their scene spot and size. @type {Map<string, { stone: any, pos: number[], size: { w: number, h: number } }>} */
  let near = new Map();
  /** @type {Map<string, { names: string[], at: number }>} */
  const read = new Map();

  const recordOf = (/** @type {string} */ kind) => (kind === 'plaque' ? PLAQUE_RECORD : CARVING_RECORD);
  const warm = () => {
    if (tex || loading || !deps.getTexture) return;
    loading = true;
    deps.getTexture(STONE_ARCHIVE).then((t) => {
      if (!t || t.recordCount <= CARVING_RECORD) return;
      deps.uploadRecord(STONE_ARCHIVE, PLAQUE_RECORD);
      deps.uploadRecord(STONE_ARCHIVE, CARVING_RECORD);
      tex = t;
    }).catch(() => {}).finally(() => { loading = false; });
  };

  /** Finds the stones near the eye: called by the draw, so the targets stand where the stones are drawn. */
  const place = () => {
    near = new Map();
    const eye = deps.eye();
    if (!eye || !deps.outdoors()) return near;
    for (const stone of kitStones(deps.files)) {
      const pos = deps.toScene(stone.at);
      if (!pos || Math.hypot(pos[0] - eye[0], pos[2] - eye[2]) > STONE_DRAW_M) continue;
      warm();
      const b = tex ? billboardSize(tex, recordOf(stone.kind)) : { w: 0.8, h: 1.2 }, size = { w: b.w * STONE_SCALE, h: b.h * STONE_SCALE };
      near.set(stone.key, { stone, pos, size });
    }
    return near;
  };

  const undraw = addKitDraw(() => {
    place();
    const r = deps.renderer;
    if (!tex || !r?.createBillboardBatch) return [];
    const out = [];
    for (const [key, n] of near) {
      let b = batches.get(key);
      if (!b) { b = Object.assign(r.createBillboardBatch(STONE_ARCHIVE, recordOf(n.stone.kind), n.size, [[0, 0, 0]]), { noShadow: true }); batches.set(key, b); }
      b.origin = n.pos;
      out.push(b);
    }
    return out;
  });

  async function readPlaque(/** @type {string} */ slug) {
    const name = deps.nameOf(slug), kept = read.get(slug);
    let names = kept && nowMs() - kept.at < PLAQUE_FRESH_MS ? kept.names : null;
    if (!names) {
      let answer;
      try { answer = await deps.plaques([slug]); } catch { answer = null; }
      if (!answer?.ok) { deps.say(PLAQUE_TEXT.worn()); return; }
      names = (answer.data?.plaques ?? []).find((p) => p?.boss === slug)?.names ?? [];
      read.set(slug, { names: /** @type {string[]} */ (names), at: nowMs() });
    }
    deps.say(names?.length ? PLAQUE_TEXT.names(name, nameList(names)) : PLAQUE_TEXT.blank(name));
  }

  const unpoint = addKitTargets({
    targets: () => [...near.values()].map(({ stone, pos, size }) => ({
      key: stone.key, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE,
      aabb: { min: [pos[0] - size.w / 2, pos[1], pos[2] - size.w / 2], max: [pos[0] + size.w / 2, pos[1] + size.h, pos[2] + size.w / 2] },
    })),
    hoverName: (key) => {
      const n = near.get(key);
      return n ? { title: n.stone.kind === 'plaque' ? PLAQUE_TEXT.plaque(deps.nameOf(n.stone.slug)) : PLAQUE_TEXT.carving() } : null;
    },
    activate: (key) => {
      const n = near.get(key);
      if (!n) return false;
      if (n.stone.kind === 'plaque') { void readPlaque(n.stone.slug); return true; }
      if (n.stone.text) deps.say(n.stone.text);
      if (deps.markFound(n.stone.slug)) deps.say(PLAQUE_TEXT.found(deps.nameOf(n.stone.slug)));
      return true;
    },
  });

  return {
    /** Tests and the probe: the stones near the eye. */
    near: () => [...near.keys()],
    dispose() {
      undraw(); unpoint();
      for (const b of batches.values()) deps.renderer?.destroyBatch?.(b);
      batches.clear(); near = new Map();
    },
  };
}
