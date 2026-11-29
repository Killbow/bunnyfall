// @ts-check
import { BLOOD_BASE, pickCell } from '../combat/bloodArt.js';

export const SCREEN_SPATTER_MIN = 0.1;
export const SCREEN_DROPS_MAX = 5;
export const SCREEN_DROPS_AT = 0.5;
export const SCREEN_DROPS_CAP = 12;
export const SCREEN_DROP_LIFE = 2.5;
export const SCREEN_FADE_SHARE = 0.4;
export const SCREEN_DROP_SIZE = Object.freeze({ min: 0.05, max: 0.11 });
export const SCREEN_DROP_SLIDE = 0.06;

export function screenDrops(share) {
  if (!(share >= SCREEN_SPATTER_MIN)) return 0;
  const t = Math.max(0, Math.min(1, (share - SCREEN_SPATTER_MIN) / (SCREEN_DROPS_AT - SCREEN_SPATTER_MIN)));
  return Math.max(1, Math.round(1 + t * (SCREEN_DROPS_MAX - 1)));
}

export function screenDropAlpha(age, life = SCREEN_DROP_LIFE) {
  if (!(age >= 0) || age >= life) return 0;
  const hold = life * (1 - SCREEN_FADE_SHARE);
  return age <= hold ? 1 : Math.max(0, 1 - (age - hold) / (life - hold));
}

export function createBloodScreen({ rng = Math.random } = {}) {
  /** @type {Array<{ x: number, y: number, size: number, turn: number, age: number, cell: any }>} */
  let drops = [];
  return {
    spatter(share, atlas = null) {
      const n = screenDrops(share);
      for (let i = 0; i < n; i++) {
        drops.push({
          x: 0.1 + rng() * 0.8, y: 0.1 + rng() * 0.7,
          size: SCREEN_DROP_SIZE.min + rng() * (SCREEN_DROP_SIZE.max - SCREEN_DROP_SIZE.min),
          turn: rng() * Math.PI * 2,
          age: 0,
          cell: atlas ? pickCell(atlas, 'spatter', rng) : null,
        });
      }
      if (drops.length > SCREEN_DROPS_CAP) drops = drops.slice(drops.length - SCREEN_DROPS_CAP);
      return n;
    },
    tick(dt) {
      if (!(dt > 0) || !drops.length) return 0;
      for (const d of drops) d.age += dt;
      drops = drops.filter((d) => d.age < SCREEN_DROP_LIFE);
      return drops.length;
    },
    draw(renderer, canvas, tex) {
      if (!drops.length || !tex || !renderer?.drawScreenQuad) return 0;
      const H = canvas.height, W = canvas.width;
      let n = 0;
      for (const d of drops) {
        if (!d.cell) continue;
        const a = screenDropAlpha(d.age);
        if (!(a > 0)) continue;
        const px = d.size * H;
        const slide = SCREEN_DROP_SLIDE * H * (d.age / SCREEN_DROP_LIFE);
        const x = d.x * W - px / 2, y = d.y * H - px / 2 + slide;
        renderer.drawScreenQuad(tex, { x, y, w: px, h: px }, d.cell,
          [BLOOD_BASE[0], BLOOD_BASE[1], BLOOD_BASE[2], a],
          { blend: true, rotate: { rad: d.turn, px: x + px / 2, py: y + px / 2 } });
        n++;
      }
      return n;
    },
    clear() { drops = []; },
    get count() { return drops.length; },
    _drops: () => drops.slice(),
  };
}

export const playerBloodScreen = createBloodScreen();
