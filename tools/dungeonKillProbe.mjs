// L3 (LOOP-09) in the browser: a kill in the dungeon pool runs the shared death arm (src/combat/core/foeDeath.js).
// A test character starts in the starting dungeon; one foe is killed through the dungeon's own damageFoe
// (window.__damageFoe; one is stood with __dungeonSpawn when none stands), and it must die, leave a corpse and become a loot target, with no page error.
// Run: ARENA2_PATH=... node tools/dungeonKillProbe.mjs [--shots <dir>]
import { startProbe } from './lib/probe.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const probe = await startProbe({ port: 5199, path: '/play/?world&shot&classic&novideo&play&test=nord-warrior', shots });
const { page } = probe;
const J = async (fn, arg) => { const s = await page.evaluate(fn, arg).catch(() => null); try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; } };
await probe.open();
const booted = await probe.booted();
await probe.check('the game boots with the test character', !!booted);
const mode = await page.evaluate(() => window.__mode?.()).catch(() => null);
await probe.check('it starts in the starting dungeon', mode === 'dungeon', `mode ${mode}`);
// The test start's dungeon may stand no foes: stand a rat (mobile 0) beside the player through the dungeon's own pool.
// (probe.until runs its function in the page.)
const foesIn = () => { const t = window.__foes?.(); const f = t ? JSON.parse(t) : null; return f?.length ? f : null; };
await probe.until(() => typeof window.__dungeonSpawn === 'function', 60000);
if (!(await page.evaluate(foesIn))) await page.evaluate(async () => { try { await window.__dungeonSpawn(0, 4); } catch { /* the check below says */ } });
const foes = await probe.until(foesIn, 120000);
await probe.check('the dungeon has foes', (foes?.length ?? 0) > 0, `${foes?.length ?? 0}`);
const target = foes?.find((f) => !f.dead) ?? null;
if (target) {
  const dead = await J((i) => window.__damageFoe(i, 9999), target.i);
  await probe.check('the foe dies through the dungeon\'s damageFoe', !!dead?.dead, `health ${dead?.health}`);
  const corpsed = await probe.until((i) => { const f = JSON.parse(window.__foes() ?? '[]')[i]; return f?.corpse ? f : null; }, 60000, target.i);
  await probe.check('and leaves a corpse', !!corpsed);
  const targets = await J(() => window.__lootTargets?.() ?? '[]');
  await probe.check('which the player can loot', (targets ?? []).includes(`corpse:${target.i}`), `${(targets ?? []).length} loot target(s)`);
  const again = await J((i) => window.__damageFoe(i, 9999), target.i);
  await probe.check('a corpse takes no second death', !!again?.dead);
}
await probe.check('no page error', probe.errors.length === 0, probe.errors.slice(0, 3).join(' | '));
process.exit(await probe.close());
