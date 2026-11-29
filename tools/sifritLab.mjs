// Sifrit lab: builds the game, serves the build with the local game files and opens her court. No dev server, so no dependency scan.
//   node tools/sifritLab.mjs [--skip-build] [--port 5190]
// Game data comes from ARENA2_PATH, else ../bunnyfall-data/ARENA2 beside the repo.
import { spawnSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const port = args.includes('--port') ? args[args.indexOf('--port') + 1] : '5190';
const data = process.env.ARENA2_PATH || resolve(root, '..', 'bunnyfall-data', 'ARENA2');
if (!existsSync(data)) { console.error(`No game files at ${data}. Set ARENA2_PATH.`); process.exit(1); }
// Its own output folder, so a server still holding last run's files never blocks the rebuild (and `npm run build` keeps dist/).
const OUT = 'dist-lab';
const env = { ...process.env, ARENA2_PATH: data };
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
if (!args.includes('--skip-build')) {
  console.log('building (rerun with --skip-build to reuse dist-lab/)...');
  const r = spawnSync(npx, ['vite', 'build', '--outDir', OUT, '--emptyOutDir'], { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
const crack = args.includes('--crack');   // open the crack in front of Privateer's Hold and walk in, instead of starting in her court
const url = `http://localhost:${port}/play/?world&play&test=combat-preview&testrace=Nord&testpower=max&sifritlab${crack ? '&sifritcrack' : ''}&nointro`;
console.log(`serving dist-lab/ on ${url}`);
const srv = spawn(npx, ['vite', 'preview', '--outDir', OUT, '--port', port, '--strictPort'], { cwd: root, env, stdio: 'inherit', shell: process.platform === 'win32' });
setTimeout(() => { const open = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]]; try { spawn(open[0], open[1], { detached: true, stdio: 'ignore' }).unref(); } catch { } }, 3000);
srv.on('exit', (c) => process.exit(c ?? 0));
