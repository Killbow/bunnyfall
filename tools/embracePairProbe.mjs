#!/usr/bin/env node
// The Embrace seen on both screens. Two online players (tools/lib/onlinePair.mjs): the first is made a vampire and
// offers the second the Embrace from the peer menu; the second answers on the prompt. The second's fever must carry
// the first's bloodline, and both must be told. Shots go to $SHOTS (default /tmp/embrace-shots).
// Usage: ARENA2_PATH=<dir> node tools/embracePairProbe.mjs  (env: PORT SVC_PORT SHOTS)
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { isMain } from './lib/isMain.mjs';
import { standPair, until, sleep, settleInput } from './lib/onlinePair.mjs';

const ROOT = process.env.TREE || fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 5254);
const SVC_PORT = Number(process.env.SVC_PORT || 8877);
const SHOTS = process.env.SHOTS || '/tmp/embrace-shots';

// Probe-only seam in the online host: open the peer menu on a player, and read the lines said in the social tab.
export const EMBRACE_PAIR_EDITS = Object.freeze([{ file: 'src/net/onlineWorld.js', edits: [
  ['  let _noAccountSaid = false;\n', `  let _noAccountSaid = false;
  window.__embraceProbe = {
    me: () => shared.online?.id ?? null,
    peers: () => (peersNear() ?? []).map((p) => ({ id: p.id, feet: p.feet })),
    menu: (id) => shared.socialMenu.show({ name: peerName(id), peerId: id, actions: peerActsFor(id) }),
    ready: () => !!shared.online?.embraceOk,
    pos: () => [...player.pos],
  };
`],
  ['    say: (l) => tradeSay(l), saved: () => saveSoon.changed(),', '    say: (l) => { (window.__embraceSaid ??= []).push(l); tradeSay(l); }, saved: () => saveSoon.changed(),'],
] }]);

// The name window and the day's notices cover the peer menu: answer the first, close the second.
async function clear(page) {
  await page.evaluate(async () => { const { playerEntity } = await import('/src/characters/playerEntity.js'); const { setNames } = await import('/src/characters/names.js'); setNames(playerEntity, 'Probe', 'Embrace'); });
  for (let i = 0; i < 12; i++) {
    // A click straight on the DOM, past Playwright's checks, which time out on these windows.
    const clicked = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => /^\s*(Done|To the road)\s*$/i.test(x.textContent ?? '') && x.offsetParent);
      if (!b) return null;
      b.click();
      return `${b.textContent?.trim()}${b.disabled ? ' (disabled)' : ''}`;
    });
    if (clicked) { console.log(`   clicked ${clicked}`); await sleep(1000); continue; }
    const done = page.locator('button', { hasText: /^\s*Done\s*$/i });
    if (await done.count()) {
      const inputs = page.locator('input[type="text"], input:not([type])');
      if (await inputs.count() >= 2) { await inputs.nth(0).fill('Probe'); await inputs.nth(1).fill(`Embrace${i}`); }
      await done.first().click({ timeout: 3000 }).catch(() => {}); await sleep(800); continue;
    }
    const road = page.locator('button', { hasText: /To the road/i });
    if (await road.count()) { await road.first().click({ timeout: 3000 }).catch(() => {}); await sleep(800); continue; }
    const up = await settleInput(page);
    if (!up) return;
    console.log(`   still up: ${up}`);
  }
}

async function main() {
  mkdirSync(SHOTS, { recursive: true });
  const pair = await standPair({ root: ROOT, port: PORT, svcPort: SVC_PORT, size: [960, 540], edits: [{ name: 'embrace-pair-probe', table: EMBRACE_PAIR_EDITS }] });
  const [a, b] = pair.players;
  const ev = (p, fn, arg) => p.page.evaluate(fn, arg);
  const results = [];
  const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`); results.push(!!ok); return !!ok; };
  const said = (p) => ev(p, () => window.__embraceSaid ?? []);
  try {
    const ids = { a: await ev(a, () => window.__embraceProbe.me()), b: await ev(b, () => window.__embraceProbe.me()) };
    await until(a.page, (id) => window.__embraceProbe.peers().some((p) => p.id === id), ids.b, { what: 'the first sees the second', timeout: 300000 });
    await until(b.page, (id) => window.__embraceProbe.peers().some((p) => p.id === id), ids.a, { what: 'the second sees the first', timeout: 300000 });
    for (const p of [a, b]) { await clear(p.page); await p.page.screenshot({ path: `${SHOTS}/cleared-${p.label}.png` }); }
    check(await ev(a, () => window.__embraceProbe.ready()), 'the relay routes the Embrace');
    const at = await ev(a, () => window.__embraceProbe.pos());
    await ev(a, () => window.__look(0, 0));
    await ev(b, (p) => window.__warpTo([p[0], p[1], p[2] + 2], Math.PI), at);
    await sleep(3000);
    // The second must be level 2 to be turned (classic rule); a fresh guest is level 1.
    await ev(b, async () => { const { playerEntity } = await import('/src/characters/playerEntity.js'); playerEntity.level = Math.max(2, playerEntity.level | 0); });

    console.log('== before: the first is mortal');
    await ev(a, (id) => window.__embraceProbe.menu(id), ids.b);
    await sleep(500);
    check(!(await a.page.locator('.dfpeer-btn[data-row="embrace"]').count()), 'a mortal has no Embrace row');
    await ev(a, () => { const c = document.querySelector('.dfpeer-card'); if (c) c.scrollTop = c.scrollHeight; });
    await a.page.screenshot({ path: `${SHOTS}/menu-before.png` });
    await a.page.keyboard.press('Escape');

    console.log('== after: the first is a Vraseth vampire');
    await ev(a, async () => {
      const { playerEntity } = await import('/src/characters/playerEntity.js');
      const { createVampirismCurse } = await import('/src/afflictions/vampirism.js');
      return !!createVampirismCurse(playerEntity, 150);
    });
    // Becoming a vampire brings the Clan Elder's letter, which covers the screen until read.
    await sleep(4000);
    await clear(a.page);
    await ev(a, (id) => window.__embraceProbe.menu(id), ids.b);
    await sleep(500);
    const row = a.page.locator('.dfpeer-btn[data-row="embrace"]');
    check(await row.count() === 1 && !(await row.isDisabled()), 'a vampire sees Offer the Embrace, enabled');
    await ev(a, () => { const c = document.querySelector('.dfpeer-card'); if (c) c.scrollTop = c.scrollHeight; });
    await a.page.screenshot({ path: `${SHOTS}/menu-after.png` });
    await row.click();
    const asked = await until(b.page, () => document.querySelector('.dfduel-toast.third')?.dataset.up === '1', null, { what: 'the prompt on the second', timeout: 60000 }).catch(() => false);
    check(asked, 'the second sees the offer prompt');
    await sleep(500);
    await b.page.screenshot({ path: `${SHOTS}/prompt.png` });
    check((await ev(b, () => document.querySelector('.dfduel-toast.third .dfduel-name')?.textContent ?? '')).includes('Vraseth'), 'the prompt names the bloodline');
    await b.page.locator('.dfduel-toast.third .dfduel-btn').first().click();
    await sleep(1000);
    const fever = await ev(b, async () => {
      const { playerEntity } = await import('/src/characters/playerEntity.js');
      const f = (playerEntity.activeEffects ?? []).find((x) => x.infection === 'Vampirism-Infection');
      return f ? { clan: f.chosenClan, day: f.startingDay } : null;
    });
    check(fever?.clan === 150, `the second's fever carries the Vraseth bloodline (${JSON.stringify(fever)})`);
    check((await said(b)).some((l) => /You drink from/.test(l)), 'the second is told: you drink from');
    check(await until(a.page, () => (window.__embraceSaid ?? []).some((l) => /drinks from you/.test(l)), null, { what: 'the first told', timeout: 60000 }).catch(() => false), 'the first is told: drinks from you');
    await b.page.screenshot({ path: `${SHOTS}/accepted-receiver.png` });
    await a.page.screenshot({ path: `${SHOTS}/accepted-turner.png` });
    console.log(`   first said: ${JSON.stringify(await said(a))}`);
    console.log(`   second said: ${JSON.stringify(await said(b))}`);
    const errors = [...a.errors, ...b.errors];
    check(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 4).join(' | ')}` : ''}`);
    return results.every(Boolean);
  } finally { await pair.close(); }
}

if (isMain(import.meta.url)) {
  main().then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(`\nthe embrace pair probe failed: ${e?.stack ?? e}`); process.exit(2); });
}
