// Paperdoll backs, before and after the grey back pieces: composes a few outfits front and back in the real game and
// writes scratch/doll-back-probe.png (top row: pieces blocked, the procedural back; bottom row: with pieces).
// Run with the game served with ARENA2: ARENA2_PATH=... npx vite --port 5194, then node tools/dollBackProbe.mjs.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE ?? 'http://localhost:5194';
const OUT = process.env.PROBE_OUT ?? 'scratch/doll-back-probe.png';

const OUTFITS = [
  ['Breton m iron plate', 'Breton', 'male', 0, [[102, 'Armor', 18, { material: 0x200 }], [104, 'Armor', 23, { material: 0x200 }], [105, 'Armor', 15, { material: 0x200 }], [106, 'Armor', 13, { material: 0x200 }], [108, 'Armor', 26, { material: 0x200 }], [103, 'Armor', 20, { material: 0x200 }]]],
  ['Nord f chain, cloak', 'Nord', 'female', 2, [[102, 'Armor', 18, { material: 0x100 }], [104, 'Armor', 23, { material: 0 }], [191, 'WomensClothing', 14, { dye: 2 }], [188, 'WomensClothing', 26, { dye: 5 }]]],
  ['DarkElf m robe', 'DarkElf', 'male', 3, [[163, 'MensClothing', 17, { dye: 3 }], [149, 'MensClothing', 26, { dye: 1 }]]],
  ['Khajiit f blouse, pants', 'Khajiit', 'female', 1, [[184, 'WomensClothing', 17, { dye: 4 }], [190, 'WomensClothing', 24, { dye: 6 }], [186, 'WomensClothing', 26, { dye: 1 }]]],
  ['Redguard m breeches', 'Redguard', 'male', 4, [[152, 'MensClothing', 24, { dye: 7 }], [149, 'MensClothing', 26, { dye: 1 }]]],
  ['Lungaris f shirt, skirt', 'Lungaris', 'female', 0, [[204, 'WomensClothing', 17, { dye: 3 }], [212, 'WomensClothing', 24, { dye: 9 }], [186, 'WomensClothing', 26, { dye: 1 }]]],
  ['Lilmothit m leather', 'Lilmothit', 'male', 2, [[102, 'Armor', 18, { material: 0 }], [104, 'Armor', 23, { material: 0 }], [108, 'Armor', 26, { material: 0 }], [154, 'MensClothing', 14, { dye: 4 }]]],
  ['HighElf m ebony, helm', 'HighElf', 'male', 5, [[102, 'Armor', 18, { material: 0x207 }], [104, 'Armor', 23, { material: 0x207 }], [107, 'Armor', 12, { material: 0x207 }], [105, 'Armor', 15, { material: 0x207 }], [106, 'Armor', 13, { material: 0x207 }], [108, 'Armor', 26, { material: 0x207 }]]],
];

/** Composes every outfit front and back in the page; returns a PNG data URL of one row. */
async function row(page) {
  await page.goto(`${BASE}/play/?world&shot`, { waitUntil: 'domcontentloaded' });
  // waitForFunction takes a pending promise as true, so the module is fetched first and the wait reads it plainly.
  await page.waitForFunction(() => import('/src/ui/paperDoll.js').then((m) => { /** @type {any} */ (window).__pdProbe = m; }), null, { timeout: 120000 });
  await page.waitForFunction(() => !!(/** @type {any} */ (window).__pdProbe?._paperDollDepsForTests()), null, { timeout: 120000, polling: 1000 });
  return page.evaluate(async (outfits) => {
    const pd = await import('/src/ui/paperDoll.js');
    const { createEquipTable } = await import('/src/characters/equipTable.js');
    const deps = pd._paperDollDepsForTests();
    const S = 2, CW = 110 * S, CH = 184 * S, GAP = 10;
    const c = document.createElement('canvas');
    c.width = (CW * 2 + GAP) * outfits.length; c.height = CH + 20;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
    g.fillStyle = '#5a6b5a'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    const put = (/** @type {Uint8Array} */ rgba, /** @type {number} */ x) => {
      const t = document.createElement('canvas'); t.width = 110; t.height = 184;
      t.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(rgba), 110, 184), 0, 0);
      g.drawImage(t, x, 20, CW, CH);
    };
    for (let i = 0; i < outfits.length; i++) {
      const [name, race, gender, faceIndex, items] = outfits[i];
      const equip = createEquipTable();
      for (const [templateIndex, group, equipSlot, extra] of items) equip.slots[equipSlot] = { templateIndex, group, equipSlot, ...extra };
      const res = await pd.composePaperDollPixels(deps, { race, gender, faceIndex, equip }, { background: false, back: true });
      const x0 = i * (CW * 2 + GAP);
      g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(name, x0 + 4, 14);
      if (!res) continue;
      put(res.rgba, x0);
      if (res.back) put(res.back, x0 + CW);
    }
    return c.toDataURL();
  }, OUTFITS);
}

// PROBE_CHANNEL=msedge (or chrome) uses an installed browser where Playwright's own isn't downloaded.
const browser = await chromium.launch(process.env.PROBE_CHANNEL ? { channel: process.env.PROBE_CHANNEL } : {});
try {
  const before = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await before.route('**/art/bunnyfall-doll-backs/**', (r) => r.fulfill({ status: 404, body: '' }));
  const a = await row(before);
  const after = await browser.newPage({ viewport: { width: 800, height: 600 } });
  const b = await row(after);
  const sheet = await after.evaluate(async ([top, bottom]) => {
    const load = (/** @type {string} */ s) => new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.src = s; });
    const [t, u] = /** @type {HTMLImageElement[]} */ (await Promise.all([load(top), load(bottom)]));
    const c = document.createElement('canvas'); c.width = t.width; c.height = t.height + u.height + 6;
    const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
    g.fillStyle = '#333'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(t, 0, 0); g.drawImage(u, 0, t.height + 6);
    return c.toDataURL();
  }, [a, b]);
  mkdirSync('scratch', { recursive: true });
  writeFileSync(OUT, Buffer.from(sheet.split(',')[1], 'base64'));
  console.log(`wrote ${OUT}`);
} finally {
  await browser.close();
}
