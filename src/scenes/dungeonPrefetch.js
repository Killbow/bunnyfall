// @ts-check
// Draws no random numbers, and the enemy build stays serial so online enemy indices match.

/**
 * @param {Iterable<{ mobileType: number }>} enemies
 * @param {{ basicsOf: (mobileType: number) => any, getTexture: (archive: number) => Promise<any>,
 *   loadCareer?: ((mobileType: number) => Promise<any>) | null, archives?: number[] }} deps
 */
export async function prefetchDungeonAssets(enemies, { basicsOf, getTexture, loadCareer = null, archives = [] }) {
  const sheets = new Set(archives), careers = new Set();
  for (const e of enemies) {
    const b = basicsOf(e.mobileType);
    if (!b?.maleTexture) continue;
    for (const a of [b.maleTexture, b.femaleTexture]) if (Number.isInteger(a) && a > 0) sheets.add(a);
    careers.add(e.mobileType);
  }
  await Promise.allSettled([...[...sheets].map((a) => getTexture(a)), ...(loadCareer ? [...careers].map((m) => loadCareer(m)) : [])]);
}
