// Street crimes probe: boots the world in a city, stands in front of a townsperson in Steal mode with a weapon out,
// clicks them (the confirm window, then the mugging), sells palmed moon sugar to another, and reads the save record.
// Screenshots go to tools/shots/street/. Exits non-zero on a page error or when a step does nothing.
// Run: ARENA2_PATH=/path/to/arena2 node tools/streetCrimeProbe.mjs [region] [location]

import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { probeTransforms } from './frameProbe.mjs';

const region = process.argv[2] || 'Daggerfall';
const loc = process.argv[3] || 'Daggerfall';
const OUT = 'tools/shots/street';
mkdirSync(OUT, { recursive: true });
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 900000);
const PORT = Number(process.env.SHOT_PORT || 5254);

const server = await createServer({ root: process.cwd(), configFile: 'vite.config.js', plugins: [probeTransforms()], logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({
  headless: process.env.SHOT_HEADLESS !== '0',
  ...(process.env.SHOT_BROWSER ? { executablePath: process.env.SHOT_BROWSER } : {}),
  args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist'],
});
const errors = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: Number(process.env.SHOT_W || 1280), height: Number(process.env.SHOT_H || 720) } });
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => { if (/street/i.test(m.text()) || m.type() === 'error') console.log(`  [page ${m.type()}] ${m.text().slice(0, 300)}`); });
  const t0 = Date.now(), stage = (what) => console.log(`[${Math.round((Date.now() - t0) / 1000)}s] ${what}`);
  const q = `world&shot&play&class=1&novideo&nofoes=1&tod=${process.env.TOD || '18:30'}&season=summer&region=${encodeURIComponent(region)}&loc=${encodeURIComponent(loc)}`;
  stage('loading');
  await page.goto(`http://localhost:${PORT}/play/?${q}`, { timeout: TIMEOUT });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: TIMEOUT, polling: 1000 });
  const picker = page.locator('#bf-name-picker');
  if (await picker.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
    await page.evaluate(() => {
      const ins = [...document.querySelectorAll('#bf-name-picker input')];
      ins.forEach((el, i) => { if (!el.value.trim()) { el.value = i ? 'Probe' : 'Rogue'; el.dispatchEvent(new Event('input')); } });
      ins.at(-1)?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await picker.waitFor({ state: 'detached', timeout: 5000 });
  }
  stage('world ready');
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForFunction(() => window.__streamIdle() === true, null, { timeout: TIMEOUT, polling: 1000 });
  await page.waitForFunction(() => (window.__street?.people() ?? []).some((s) => s.person && !s.person.living?.res?.guard), null, { timeout: 180000, polling: 1000 });
  stage(`people: ${await page.evaluate(() => JSON.stringify(window.__street.people().map((s) => s.person?.living?.res?.job ?? 'walker')))}`);
  stage('townsfolk out');

  const state = () => page.evaluate(async () => {
    const md = await import('/src/saves/modSaveData.js');
    const sugar = await import('/src/items/moonSugar.js');
    return { gold: window.__playerEntity.goldPieces ?? 0, crime: window.__playerEntity.crimeCommitted ?? 0, sugar: sugar.moonSugarHeld(window.__playerEntity.items), hud: window.__hudLines?.() ?? null, save: md.modSaveRecords().StreetCrime ?? null };
  });
  // Stand 1.2 m in front of the nearest plain townsperson not yet tried, facing them.
  const faceSomeone = (skip) => page.evaluate((skipIds) => {
    const cam = window.__camPos();
    const idOf = (s) => s.person.living?.id ?? s.person.nameNPC ?? String(s.pos);
    const all = window.__street.people().filter((s) => s.person && !s.person.living?.res?.guard && !skipIds.includes(idOf(s)));
    all.sort((a, b) => Math.hypot(a.pos[0] - cam[0], a.pos[2] - cam[2]) - Math.hypot(b.pos[0] - cam[0], b.pos[2] - cam[2]));
    const s = all[0];
    if (!s) return null;
    const [x, y, z] = s.pos, px = x + 1.2, pz = z;
    const g = window.__heightAt(px, pz), py = (Number.isFinite(g) ? g : y) + 0.05;
    const yaw = Math.atan2(x - px, z - pz), pitch = -0.15;
    window.__pose(px, py, pz, yaw, pitch); window.__look(yaw, pitch);
    return { id: idOf(s), name: s.person.living?.res?.name ?? s.person.nameNPC ?? null, job: s.person.living?.res?.job ?? 'walker', level: s.person.living?.res?.level ?? null };
  }, skip);
  const readyMode = () => page.evaluate(async () => {
    const im = await import('/src/player/interactionMode.js');
    im.setInteractionMode('steal');
  });
  const click = async () => {
    const box = await page.locator('canvas').first().boundingBox();
    // The game reads a press on one frame and its release on a later one (player/activateGate.js).
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(200);
    await page.mouse.up();
  };

  // STREET=0 skips the street (mugging and the sale) and goes straight to the shop.
  if (process.env.STREET !== '0') {
    await readyMode();
    if (JSON.parse(await page.evaluate(() => window.__weaponDebug())).sheathed) await page.keyboard.press('KeyZ');
    await page.waitForTimeout(1500);
    stage(`weapon: ${await page.evaluate(() => window.__weaponDebug())}`);
    const before = await state();
    const who = await faceSomeone([]);
    if (!who) throw new Error('nobody to mug');
    stage(`facing ${JSON.stringify(who)}`);
    await page.waitForTimeout(400);
    await faceSomeone([]);
    await page.screenshot({ path: `${OUT}/1-facing.png` });
    const go = page.getByRole('button', { name: 'Demand the purse' });
    // A press is the left mouse button (the first click may only take the pointer) or Enter on the cursor.
    let asked = false;
    for (const how of ['click', 'click', 'click']) {
      await faceSomeone([]);
      if (how === 'click') await click(); else await page.keyboard.press(how);
      asked = await go.waitFor({ timeout: 2500 }).then(() => true, () => false);
      stage(`press by ${how}: ${asked ? 'asked' : 'nothing'}; hud ${await page.evaluate(() => window.__hudLines?.() ?? null)}`);
      if (asked) break;
    }
    if (!asked) throw new Error('a Steal-mode press with a weapon out did not ask to mug');
    await page.screenshot({ path: `${OUT}/2-mug-confirm.png` });
    await go.evaluate((el) => el.click());
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/3-mug-result.png` });
    const afterMug = await state();
    stage(`mugging: gold ${before.gold} -> ${afterMug.gold}, crime ${before.crime} -> ${afterMug.crime}, sugar ${afterMug.sugar}, hud ${afterMug.hud}`);
    if (afterMug.gold === before.gold && afterMug.crime === before.crime) throw new Error('the mugging did nothing');

    // Moon sugar: give a pouch, use it from the pack, sheathe, and click someone else.
    await page.evaluate(async () => {
      const inv = await import('/src/items/inventory.js');
      const sugar = await import('/src/items/moonSugar.js');
      inv.addItem(window.__playerEntity.items, sugar.mintMoonSugar(2));
      window.__playerEntity.crimeCommitted = 0;
    });
    if (!JSON.parse(await page.evaluate(() => window.__weaponDebug())).sheathed) await page.keyboard.press('KeyZ');
    const used = await page.evaluate(async () => {
      const use = await import('/src/items/useItem.js');
      const sugar = await import('/src/items/moonSugar.js');
      const it = window.__playerEntity.items.find(sugar.isMoonSugar);
      return use.useItem(it, window.__playerEntity.items, { entity: window.__playerEntity });
    });
    stage(`used moon sugar: ${JSON.stringify(used)}`);
    const mid = await state();
    // Another buyer if one is about, else the same person (a sale has no one-try rule).
    const skipFor = (await faceSomeone([who.id])) ? [who.id] : [];
    const buyer = await faceSomeone(skipFor);
    stage(`facing ${JSON.stringify(buyer)}`);
    await page.waitForTimeout(400);
    for (const how of ['click', 'click']) {
      await faceSomeone(skipFor);
      if (how === 'click') await click(); else await page.keyboard.press(how);
      await page.waitForTimeout(800);
      const now = await state();
      stage(`offer by ${how}: sugar ${now.sugar}, hud ${now.hud}`);
      if (now.sugar !== mid.sugar) break;
    }
    await page.screenshot({ path: `${OUT}/4-sugar-sold.png` });
    const afterSale = await state();
    stage(`sale: gold ${mid.gold} -> ${afterSale.gold}, sugar ${mid.sugar} -> ${afterSale.sugar}, crime ${afterSale.crime}, hud ${afterSale.hud}`);
    if (skipFor.length && afterSale.sugar !== mid.sugar - 1) throw new Error('the sale did nothing');
    if (!skipFor.length && afterSale.sugar !== mid.sugar) throw new Error('the robbed victim should not have bought');
    stage(`save record: ${JSON.stringify(afterSale.save)}`);
  }

  // Protection money: walk into the nearest shop, find its keeper, and lean on them with a weapon out.
  if (process.env.INTERIOR !== '0') {
    // As tools/bankProbe.mjs: stand 1.5 m out from a shop door facing it, press, and try the next door if nothing opens.
    const doors = await page.evaluate((env) => {
      const process = { env };
      const cam = window.__camPos();
      const shops = window.__doors().map((d) => ({ ...d, b: JSON.parse(window.__buildingAt(d.i) ?? 'null') }))
        .filter((d) => d.b && (process.env.SHOP_TYPES ?? '15').split(',').map(Number).includes(d.b.buildingType));
      shops.sort((a, b) => Math.hypot(a.pos[0] - cam[0], a.pos[2] - cam[2]) - Math.hypot(b.pos[0] - cam[0], b.pos[2] - cam[2]));
      return shops.slice(0, 10).map((d) => ({ i: d.i, pos: d.pos, normal: d.normal, type: d.b.buildingType, name: d.b.name ?? null }));
    }, { SHOP_TYPES: process.env.SHOP_TYPES });
    let inside = false;
    for (const d of doors) {
      const pressed = await page.evaluate(({ pos, normal }) => {
        const px = pos[0] + normal[0] * 1.5, pz = pos[2] + normal[2] * 1.5, yaw = Math.atan2(-normal[0], -normal[2]);
        const g = window.__heightAt(px, pz), py = Number.isFinite(g) ? g + 0.05 : pos[1] - 1.2;
        window.__pose(px, py, pz, yaw, -0.05); window.__look(yaw, -0.05);
        return true;
      }, d);
      await page.waitForTimeout(600);
      const went = await page.evaluate(() => Promise.race([window.__enter(), new Promise((r) => setTimeout(() => r('slow'), 5000))]));
      stage(`door ${d.i} (${d.name}, type ${d.type}): enter -> ${went}`);
      if (!went || !pressed) continue;
      inside = await page.waitForFunction(() => !!window.__shelves?.(), null, { timeout: 240000, polling: 1000 }).then(() => true, () => false);
      if (inside) break;
    }
    if (!inside) throw new Error('could not get into a shop');
    await page.waitForTimeout(3000);
    stage('inside the shop');
    await readyMode();
    if (JSON.parse(await page.evaluate(() => window.__weaponDebug())).sheathed) await page.keyboard.press('KeyZ');
    await page.waitForTimeout(1200);
    const lean = page.getByRole('button', { name: 'Lean on them' });
    let found = false;
    for (let i = 0; i < 12 && !found; i++) {
      await page.evaluate((n) => window.__activateNpc(n), i);
      found = await lean.waitFor({ timeout: 1500 }).then(() => true, () => false);
      if (!found) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
    }
    if (!found) throw new Error('no keeper answered a Steal-mode click');
    await page.screenshot({ path: `${OUT}/5-racket-confirm.png` });
    const pre = await state();
    await lean.evaluate((el) => el.click());
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/6-racket-result.png` });
    const post = await state();
    stage(`racket: gold ${pre.gold} -> ${post.gold}, crime ${pre.crime} -> ${post.crime}, hud ${post.hud}, save ${JSON.stringify(post.save)}`);
    if (post.gold === pre.gold && post.crime === pre.crime) throw new Error('the shakedown did nothing');

    // A tavern: stir moon sugar into the keg, then lift a giggling patron's purse with the weapon away.
    if ((process.env.SHOP_TYPES ?? '15') === '15') {
      await page.evaluate(async () => {
        const inv = await import('/src/items/inventory.js');
        const sugar = await import('/src/items/moonSugar.js');
        inv.addItem(window.__playerEntity.items, sugar.mintMoonSugar(1));
        window.__playerEntity.crimeCommitted = 0;
      });
      if (!JSON.parse(await page.evaluate(() => window.__weaponDebug())).sheathed) await page.keyboard.press('KeyZ');
      const spiked = await page.evaluate(async () => {
        const use = await import('/src/items/useItem.js');
        const sugar = await import('/src/items/moonSugar.js');
        const it = window.__playerEntity.items.find(sugar.isMoonSugar);
        return use.useItem(it, window.__playerEntity.items, { entity: window.__playerEntity });
      });
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${OUT}/7-keg-spiked.png` });
      const s0 = await state();
      stage(`spiked: ${JSON.stringify(spiked)}; crime ${s0.crime}; hud ${s0.hud}`);
      let lifted = false;
      for (let i = 0; i < 16 && !lifted; i++) {
        const g = (await state()).gold;
        await page.evaluate((n) => window.__activateNpc(n), i);
        await page.waitForTimeout(500);
        const now = await state();
        lifted = now.gold > g;
        if (lifted) { await page.screenshot({ path: `${OUT}/8-purse-lifted.png` }); stage(`lifted: gold ${g} -> ${now.gold}, hud ${now.hud}`); }
        else { await page.keyboard.press('Escape'); await page.waitForTimeout(250); await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
      }
      if (!lifted && !s0.crime) throw new Error('no giggling patron could be robbed');
    }
  }
} catch (e) {
  console.error(String(e?.stack ?? e));
  code = 1;
}
if (errors.length) { console.error(`page errors:\n  ${errors.join('\n  ')}`); code = 1; }
await browser.close();
await server.close();
process.exit(code);
