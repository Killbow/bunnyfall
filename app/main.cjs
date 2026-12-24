// The desktop shell's main process: the window loads the built site over dagger://, with ARENA2 served from disk
// and saves stored as files. DAGGER_DEV_URL points at a running dev server to skip the build.

'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, net, session, shell, utilityProcess } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { frameRateSwitches } = require('./lib/frameRate.cjs');

if (process.env.DAGGER_USER_DATA) app.setPath('userData', process.env.DAGGER_USER_DATA);
else app.setPath('userData', require('./lib/ownFolder.cjs').ownUserData(app.getPath('appData')));

// Chromium takes command-line switches only before the app is ready.
const FRAME_SWITCHES = frameRateSwitches(app.getPath('userData'));
for (const s of FRAME_SWITCHES) app.commandLine.appendSwitch(s);
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

app.commandLine.appendSwitch('force_high_performance_gpu');

app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=32');

// Raises Chromium's GPU program cache so the game's compiled programs persist between launches.
const GPU_CACHE_KB = 128 * 1024;
app.commandLine.appendSwitch('gpu-disk-cache-size-kb', String(GPU_CACHE_KB));

// One instance per data folder: two shells over the same Saves folder keep storage indexes that go stale.
const isSingleInstance = app.requestSingleInstanceLock();
if (!isSingleInstance) app.quit();
app.on('second-instance', () => {
  // Focus the window the player can see, never a game window still hidden behind the launcher.
  const live = BrowserWindow.getAllWindows().filter((x) => !x.isDestroyed());
  const w = live.find((x) => x.isVisible()) ?? live.find((x) => x.isMinimized()) ?? null;
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});

const DIST = app.isPackaged
  ? path.join(__dirname, 'dist')
  : path.join(__dirname, '..', 'dist');
const CONFIG_FILE = () => path.join(app.getPath('userData'), 'config.json');

const { GAME_ENTRY, parseManifestFile, routeFor, gameAssetsOf, versionOfTag } = require('./lib/gameChannel.cjs');
const { openGameStore, loadSeed } = require('./lib/gameStore.cjs');
const { gameMayUse } = require('./lib/gamePermissions.cjs');
const { switchesReadyGame } = require('./lib/readyGameSwitch.cjs');
const GAME_SEED = path.join(__dirname, 'game-seed.json');
const GAME_ROOT = () => path.join(app.getPath('userData'), 'Game');
let gameStore = null;
function openGame() {
  const seed = app.isPackaged ? loadSeed(GAME_SEED, app.getVersion()) : null;
  if (!seed) return;
  try {
    gameStore = openGameStore({ root: GAME_ROOT(), seed, dist: DIST });
    const did = gameStore.startup();
    if (did.rolledBack) console.warn(`[game] v${did.rolledBack} never came up - the version before it plays again`);
  } catch (err) {
    gameStore = null;
    console.warn('[game] the game store could not be opened - the install\'s own copy plays:', err.message);
  }
}
const gameVersion = () => gameStore?.version() ?? app.getVersion();

function loadConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE(), 'utf8')) ?? {}; }
  catch { return {}; }
}
function saveConfig(cfg) {
  try {
    fs.mkdirSync(path.dirname(CONFIG_FILE()), { recursive: true });
    fs.writeFileSync(CONFIG_FILE(), JSON.stringify(cfg, null, 2));
  } catch (err) { console.warn('[shell] config write failed:', err.message); }
}

const { findCaseInsensitive, answerArena2 } = require('./lib/arena2Detect.cjs');

let arena2Dir = null;
let arena2Names = null;
function setArena2(dir) {
  arena2Dir = dir;
  arena2Names = null;
}
function invalidateArena2Names() { arena2Names = null; }
// The name map resets on each page load, not on each request, because one readdir per load is free.
function arena2File(name, check = true) {
  if (!arena2Dir) return null;
  if (!arena2Names) {
    // The name map is built locally and assigned only on success, so a failed readdir cannot cache an empty map.
    try {
      const m = new Map();
      for (const f of fs.readdirSync(arena2Dir)) m.set(f.toUpperCase(), f);
      arena2Names = m;
    } catch { return null; }
  }
  const onDisk = arena2Names.get(name.toUpperCase());
  let p = onDisk ? path.join(arena2Dir, onDisk) : path.join(arena2Dir, name);
  if (!fs.existsSync(p) && /^BOK\d+\.TXT$/i.test(name)) {
    const books = findCaseInsensitive(arena2Dir, 'BOOKS');
    if (books) p = findCaseInsensitive(books, name) ?? path.join(books, name);
  }
  // isFile, not exists: net.fetch of a file:// directory rejects the whole response, so a directory must 404.
  if (!check) return p;
  try { return fs.statSync(p).isFile() ? p : null; } catch { return null; }
}

const PROBE = path.join(__dirname, 'lib', 'arena2Probe.cjs');
const probes = new Set();
function askArena2(question, { deadline = 0, onFound, signal } = {}) {
  return new Promise((resolve) => {
    let child = null;
    let timer = null;
    let settled = false;
    const here = () => {
      try { return answerArena2(question, (f) => { try { onFound?.(f); } catch { } }); } catch { return { failed: true }; }
    };
    const settle = (answer) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
      if (child) { probes.delete(child); try { child.kill(); } catch { } }
      resolve(answer);
    };
    const stop = () => settle({ stopped: true });
    if (signal?.aborted) { resolve({ stopped: true }); return; }
    signal?.addEventListener('abort', stop);
    try {
      child = utilityProcess.fork(PROBE, [], { serviceName: 'Daggerfall files', stdio: 'ignore' });
      probes.add(child);
      child.on('message', (m) => {
        if (settled) return;
        if (m?.found) { try { onFound?.(m.found); } catch { } }
        if (m?.answer) settle(m.answer);
      });
      child.once('exit', () => { if (!settled) settle(here()); });
      child.postMessage(question);
      if (deadline) timer = setTimeout(() => settle({ late: true }), deadline);
    } catch { settle(here()); }
  });
}
app.on('will-quit', () => { for (const p of probes) { try { p.kill(); } catch { } } });

function folderAnswer(a) {
  if (typeof a?.dir === 'string' && a.dir) return { dir: a.dir };
  return {
    missing: Array.isArray(a?.missing) ? a.missing : null,
    unreadable: !!(a?.unreadable || a?.late || a?.failed),
    late: !!a?.late,
    cut: !!a?.cut,
  };
}

async function askFolder(win) {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'Choose your ARENA2 folder',
    message: "Daggerfall's game data is freeware but can't be bundled. Choose your ARENA2 folder (or the install folder that contains it).",
    properties: ['openDirectory'],
  });
  return canceled || !filePaths.length ? null : filePaths[0];
}

async function chooseArena2Folder(win) {
  const pick = await askFolder(win);
  if (!pick) return { canceled: true };
  return folderAnswer(await askArena2({ op: 'pick', dir: pick }, { deadline: PICK_DEADLINE_MS }));
}

// arena2IngestClear is saved in config.json, not memory, so a restart after a pick still clears the old ingest.
function keepArena2Path(dir) {
  const { arena2InGame: _picker, ...cfg } = loadConfig();
  saveConfig({ ...cfg, arena2Path: dir, arena2IngestClear: true });
}

async function locateArena2(win) {
  const r = await chooseArena2Folder(win);
  if (r.canceled) return null;
  if (!r.dir) {
    await dialog.showMessageBox(win, {
      type: 'warning',
      message: 'That folder is not a whole ARENA2',
      detail: notArena2Detail(r.missing, { ...r, platform: process.platform }),
    });
    return null;
  }
  return r.dir;
}

protocol.registerSchemesAsPrivileged([{
  scheme: 'dagger',
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true },
}]);

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};
const daggerFiles = require('./lib/daggerFiles.cjs').createDaggerFiles({
  stat: (p) => fs.promises.stat(p),
  open: (p) => net.fetch(pathToFileURL(p).toString(), { bypassCustomProtocolHandlers: true }),
  join: path.join,
});
const mimeOf = (p) => MIME[path.extname(p).toLowerCase()] ?? 'application/octet-stream';

const LAUNCHER_DIR = path.join(__dirname, 'launcher');
const LAUNCHER_URL = 'dagger://launcher/index.html';
const MENU_PAD = app.isPackaged ? path.join(LAUNCHER_DIR, 'menuPad.js') : path.join(__dirname, '..', 'src', 'ui', 'menuPad.js');
const LAUNCHER_LOGO = app.isPackaged ? path.join(LAUNCHER_DIR, 'bunnyfall.png') : path.join(__dirname, '..', 'src', 'assets', 'branding', 'bunnyfall.png');
const LAUNCHER_ART = app.isPackaged ? path.join(LAUNCHER_DIR, 'art') : path.join(__dirname, '..', 'public', 'art', 'bunnyfall-decor');
async function serveLauncherFile(parts) {
  const art = parts.length === 2 && parts[0] === 'art';
  const p = parts.length === 1 && parts[0] === 'menuPad.js'
    ? MENU_PAD
    : parts.length === 1 && parts[0] === 'bunnyfall.png'
      ? LAUNCHER_LOGO
      : art
        ? path.normalize(path.join(LAUNCHER_ART, parts[1]))
        : path.normalize(path.join(LAUNCHER_DIR, parts.length ? parts.join('/') : 'index.html'));
  if (art ? !p.startsWith(LAUNCHER_ART + path.sep)
    : p !== MENU_PAD && p !== LAUNCHER_LOGO && !p.startsWith(LAUNCHER_DIR + path.sep)) return new Response('forbidden', { status: 403 });
  try {
    const body = await fs.promises.readFile(p);
    return new Response(body, { headers: { 'Content-Type': MIME[path.extname(p).toLowerCase()] ?? 'application/octet-stream' } });
  } catch { return new Response('not found', { status: 404 }); }
}

function handleDagger(req) {
  let url, parts;
  try {
    url = new URL(req.url);
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return new Response('bad request', { status: 400 });
  }
  if (url.host === 'launcher') return serveLauncherFile(parts);
  // Exactly the two doors the dev middleware mounts: a looser match would hijack a dist/ directory named arena2.
  const a2Name = (parts.length === 2 && parts[0] === 'arena2') ? parts[1]
    : (parts.length === 3 && parts[0] === 'play' && parts[1] === 'arena2') ? parts[2]
    : null;
  if (a2Name !== null) {
    if (!/^[A-Za-z0-9._-]+$/.test(a2Name)) return new Response('bad name', { status: 400 });
    const p = arena2File(a2Name, false);
    return p ? daggerFiles.respond(p, { kind: 'own', mime: 'application/octet-stream', request: req }) : new Response('not found', { status: 404 });
  }
  const rel = parts.length ? parts.join('/') : GAME_ENTRY;
  // A version the channel brought is served by its own index: a path it does not name is not a game file.
  if (gameStore?.active()) {
    const file = gameStore.resolve(rel) ?? gameStore.resolve(`${rel}/index.html`);
    return file ? daggerFiles.respondBuild(file, rel, mimeOf, req) : new Response('not found', { status: 404 });
  }
  const p = path.normalize(path.join(DIST, rel));
  if (!p.startsWith(DIST + path.sep)) return new Response('forbidden', { status: 403 });
  return daggerFiles.respondBuild(p, rel, mimeOf, req);
}

const RELEASES_LATEST_API = 'https://api.github.com/repos/Killbow/bunnyfall/releases/latest';
const RELEASES_LIST_API = 'https://api.github.com/repos/Killbow/bunnyfall/releases?per_page=20';
const RELEASES_PAGE = 'https://github.com/Killbow/bunnyfall/releases/latest';
const { isNewerRelease } = require('./lib/updateCheck.cjs');
const { updateTransport } = require('./lib/autoUpdate.cjs');
const { UNLOAD_ASK, leaves, restartAsk, reinstallAsk, installFailedAsk, goesAhead } = require('./lib/shellDialogs.cjs');
const { goneAsk, restarts, hangAsk, restartsHung, createStopCount, goneLine, logWith } = require('./lib/rendererGone.cjs');
const CRASH_LOG = () => path.join(app.getPath('userData'), 'crash.log');
const { trailFrom, trailLines } = require('./lib/rendererGone.cjs');
const { createGpuGoneWait } = require('./lib/rendererGone.cjs');
let gpuTrail = null;
function logGone(what, details, at = Date.now()) {
  if (what === 'renderer') gpuGone.flush();
  try {
    const file = CRASH_LOG();
    const had = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    fs.writeFileSync(file, logWith(had, goneLine(what, details, at) + trailLines(gpuTrail)));
  } catch { }
  if (what === 'renderer') gpuTrail = null;
}
const gpuGone = createGpuGoneWait({ write: (details, at) => logGone('gpu', details, at) });
app.on('child-process-gone', (_e, details) => { if (details?.type === 'GPU') gpuGone.gone(details, Date.now()); });
app.on('will-quit', () => gpuGone.flush());
const { RELEASES_URL, latestDownloadUrl, releaseAssetUrl, manualDownloadFile } = require('./lib/downloads.cjs');
const { fetchSitePage } = require('./lib/sitePage.cjs');
const {
  CHECK_TIMEOUT_MS, RECHECK_MS, retryDelay, INSTALL_NOTICE_MS, INSTALL_GIVEUP_MS, DOWNLOAD_STALL_MS, DETECT_DEADLINE_MS, JUDGE_DEADLINE_MS, PICK_DEADLINE_MS,
  initialState, reduce, nextStep, viewOf, newsFrom, cachedNews, notArena2Detail, installAttemptFor, directPlay,
} = require('./lib/launcherState.cjs');

function currentUpdateTransport() {
  return updateTransport({
    packaged: app.isPackaged,
    platform: process.platform,
    portable: !!process.env.PORTABLE_EXECUTABLE_DIR,
    // A build cut without a release has no app-update.yml and must not replace itself with the public one.
    configured: !app.isPackaged || fs.existsSync(path.join(process.resourcesPath, 'app-update.yml')),
    // electron-updater replaces only the AppImage it runs from (APPIMAGE), so other Linux copies are declined.
    appImage: !!process.env.APPIMAGE,
  });
}

const updateChecksEnabled = () => loadConfig().updateCheck !== false && !process.env.DAGGER_NO_UPDATE_CHECK;

let updateReady = null;
let manualUpdate = null;

let _autoUpdater = null;
function autoUpdater() {
  if (_autoUpdater) return _autoUpdater;
  const { autoUpdater: au } = require('electron-updater');
  au.autoDownload = true;
  au.autoInstallOnAppQuit = true;
  au.allowPrerelease = false;
  au.allowDowngrade = false;
  au.logger = null;
  au.on('error', () => onUpdaterEvent('error'));
  au.on('update-not-available', () => onUpdaterEvent('none'));
  au.on('update-available', (info) => onUpdaterEvent('available', info));
  au.on('download-progress', (p) => onUpdaterEvent('progress', p));
  au.on('update-downloaded', (info) => onUpdaterEvent('downloaded', info));
  _autoUpdater = au;
  return au;
}

function onUpdaterEvent(kind, info) {
  if (kind === 'error') {
    // An error here is only a failed install: a check and a download each reject their own promise (askUpdater).
    if (installStarted && !leaveForUpdate) installFailed();
    return;
  }
  if (kind === 'none') { retryDone(); launcherDispatch({ type: 'check-none' }); return; }
  if (kind === 'progress') {
    if (stallTimer) watchDownload();
    launcherDispatch({ type: 'progress', percent: info?.percent, transferred: info?.transferred, total: info?.total });
    return;
  }
  const version = typeof info?.version === 'string' ? info.version : null;
  if (kind === 'available') {
    launcherDispatch({ type: 'check-available', version });
    if (launcher?.state.update.status === 'downloading') watchDownload();
    return;
  }
  if (kind === 'downloaded') {
    stopStallWatch();
    retryDone();
    // The same download reported again, such as a manual check finding it in the cache, is not news twice.
    const again = updateReady?.version === version;
    if (!again) updateReady = { version, told: false };
    const installingNow = launcher?.state.update.status === 'downloading';
    launcherDispatch({ type: 'downloaded', version });
    if (!installingNow && !again) { updateReady.told = tellGame({ version, manual: false }); buildMenu(); }
  }
}

let stallTimer = null;
function watchDownload() {
  clearTimeout(stallTimer);
  stallTimer = setTimeout(() => {
    stallTimer = null;
    downloading?.token?.cancel();
    launcherDispatch({ type: 'download-failed' });
    retryLater();
  }, DOWNLOAD_STALL_MS);
  stallTimer.unref?.();
}
function stopStallWatch() { clearTimeout(stallTimer); stallTimer = null; }

// One download at a time: a check made during one returns that same download under a new token that stops nothing.
let downloading = null;

function askUpdater() {
  return autoUpdater().checkForUpdates().then((r) => {
    if (r?.downloadPromise && !downloading) {
      const d = { token: r.cancellationToken };
      downloading = d;
      r.downloadPromise
        .then(() => {}, () => { if (downloading === d) { stopStallWatch(); launcherDispatch({ type: 'download-failed' }); retryLater(); } })
        .finally(() => { if (downloading === d) downloading = null; });
    } else r?.downloadPromise?.catch(() => {});
    return r ?? null;
  });
}

// A check or download that fails is tried again on its own (retryDelay), for as long as the app runs, until it
// finds the version, finds none, or the download lands. Only one try waits at a time.
let retryTimer = null;
let retryTries = 0;
let launchChecking = false;
function retryLater() {
  if (retryTimer || !updateChecksEnabled()) return;
  retryTimer = setTimeout(retryUpdate, retryDelay(retryTries));
  retryTries++;
  retryTimer.unref?.();
}
function retryDone() {
  clearTimeout(retryTimer);
  retryTimer = null;
  retryTries = 0;
}
function retryUpdate() {
  clearTimeout(retryTimer);
  retryTimer = null;
  if (!updateChecksEnabled() || installStarted || updateReady) return;
  // A check or download still under way decides for itself; this try waits for the next turn.
  if (launchChecking || downloading || gameJob) { retryLater(); return; }
  if (launcher && !launcher.state.launch) { startLaunchCheck(); return; }
  askGame().then((g) => {
    if (g === 'offline') retryLater();
    else if (g === 'installer') askInstaller();
    else retryDone();
  }, () => retryLater());
}

const NEWS_FILE = () => path.join(app.getPath('userData'), 'news.json');
function loadNews() {
  try { return cachedNews(JSON.parse(fs.readFileSync(NEWS_FILE(), 'utf8'))); } catch { return []; }
}
function saveNews(items) {
  try {
    fs.mkdirSync(path.dirname(NEWS_FILE()), { recursive: true });
    fs.writeFileSync(NEWS_FILE(), JSON.stringify({ items }, null, 2));
  } catch { }
}

async function fetchNews() {
  try {
    const res = await net.fetch(RELEASES_LIST_API, {
      headers: { 'User-Agent': 'daggerfall-js-app', Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = newsFrom(await res.json());
    saveNews(items);
    launcherDispatch({ type: 'news', items });
  } catch { launcherDispatch({ type: 'news-failed' }); }
}

let gameWindow = null;
function tellGame(payload) {
  if (!gameWindow || gameWindow.isDestroyed()) return false;
  gameWindow.webContents.send('dagger:update-ready', payload);
  return true;
}

let leaveForUpdate = false;
// An install that fails on the spot sets installFault, so the quit electron-updater queued behind it is held.
let installFault = false;
let holdQuit = false;
require('electron').autoUpdater.on('before-quit-for-update', () => {
  if (installFault) { holdQuit = true; return; }
  leaveForUpdate = true;
  // The new copy can start before this one quits and would be refused the single-instance lock, so release it.
  app.releaseSingleInstanceLock();
});
app.on('before-quit', (e) => { if (holdQuit) { holdQuit = false; e.preventDefault(); } });

// quitAndInstall runs once: a second call makes electron-updater clear its installed-already flag and reinstall.
// The version is saved first, so a launch still older than it knows the installer did not take.
let installStarted = false;
function installNow(version) {
  if (installStarted) return;
  installStarted = true;
  installFault = false;
  if (version) saveConfig({ ...loadConfig(), installAttempt: { version, from: app.getVersion() } });
  autoUpdater().quitAndInstall(true, true);
}

function installFailed() {
  installStarted = false;
  installFault = true;
  if (launcher) { launcherDispatch({ type: 'install-failed' }); return; }
  const parent = gameWindow && !gameWindow.isDestroyed() ? gameWindow : null;
  const opts = installFailedAsk();
  (parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts))
    .then(({ response }) => { if (goesAhead(response)) shell.openExternal(ownDownloadUrl()); });
}

let listedDownload = null;

function ownDownloadUrl() {
  if (listedDownload) return listedDownload;
  const file = manualDownloadFile({ platform: process.platform, portable: !!process.env.PORTABLE_EXECUTABLE_DIR, packaged: app.isPackaged });
  return file ? latestDownloadUrl(file) : RELEASES_PAGE;
}

let restartAsking = false;
async function restartToUpdate() {
  if (updateReady?.game) { reloadOntoUpdate(); return; }
  if (restartAsking || installStarted) return;
  restartAsking = true;
  try {
    const parent = gameWindow && !gameWindow.isDestroyed() ? gameWindow : null;
    const opts = restartAsk(updateReady?.version);
    const { response } = await (parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts));
    if (goesAhead(response)) installNow(updateReady?.version);
  } finally { restartAsking = false; }
}

function tellBox(opts) {
  const parent = BrowserWindow.getFocusedWindow() ?? (gameWindow && !gameWindow.isDestroyed() ? gameWindow : null);
  return parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts);
}

async function checkForUpdatesViaUpdater() {
  let result;
  try { result = await askUpdater(); } catch {
    retryLater();
    tellBox({
      type: 'warning',
      message: 'Could not check for updates',
      detail: `GitHub was unreachable. The releases page is ${RELEASES_PAGE}.`,
    });
    return;
  }
  // When electron-updater declines to check, GitHub is asked directly rather than reporting up to date.
  if (!result) { await checkForUpdates(); return; }
  const v = result.updateInfo?.version;
  if (v && updateReady?.version === v) {
    tellBox({
      type: 'info',
      message: `Version ${v} is ready`,
      detail: 'It installs when you quit, or now from File > Restart to Update - your saves, settings and ARENA2 path all stay where they are.',
    });
    return;
  }
  if (v && isNewerRelease(app.getVersion(), `app-v${v}`)) {
    tellBox({
      type: 'info',
      message: `Version ${v} is downloading`,
      detail: `You have v${app.getVersion()}. It installs itself the next time you quit - your saves, settings and ARENA2 path all stay where they are.`,
    });
    return;
  }
  tellBox({
    type: 'info',
    message: `You're up to date`,
    detail: `Campfire: Embertales v${app.getVersion()} is the latest release.`,
  });
}

async function fetchLatestRelease() {
  try {
    const res = await net.fetch(RELEASES_LATEST_API, {
      headers: { 'User-Agent': 'daggerfall-js-app', Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const tag = typeof json?.tag_name === 'string' ? json.tag_name : null;
    const url = typeof json?.html_url === 'string' && /^https:\/\/github\.com\//.test(json.html_url)
      ? json.html_url : RELEASES_PAGE;
    const file = manualDownloadFile({ platform: process.platform, portable: !!process.env.PORTABLE_EXECUTABLE_DIR, packaged: app.isPackaged });
    const listed = file ? releaseAssetUrl(json, file) : null;
    if (tag && listed) listedDownload = listed;
    return tag ? { tag, url, download: file ? listed ?? latestDownloadUrl(file) : url, game: gameAssetsOf(json) } : null;
  } catch { return null; }
}

async function noticeCheck() {
  const latest = await fetchLatestRelease();
  if (!latest) return null;
  if (!isNewerRelease(app.getVersion(), latest.tag)) return { newer: false };
  const version = latest.tag.replace(/^app-v/, '');
  const fresh = manualUpdate?.version !== version;
  if (fresh) manualUpdate = { version, download: latest.download, told: false };
  else manualUpdate.download = latest.download;
  if (fresh) buildMenu();
  return { newer: true, fresh, version, download: latest.download };
}

function tellNotice(r) {
  if (!r?.newer || !manualUpdate || manualUpdate.version !== r.version || manualUpdate.told) return;
  const u = launcher?.state.update;
  if (launcher && !launcher.state.launch && u?.status === 'notice' && u.version === r.version) { manualUpdate.told = 'launcher'; return; }
  manualUpdate.told = tellGame({ version: r.version, manual: true }) ? 'game' : false;
}

async function checkForUpdates() {
  const latest = await fetchLatestRelease();
  if (!latest) {
    tellBox({
      type: 'warning',
      message: 'Could not check for updates',
      detail: `GitHub was unreachable. The releases page is ${RELEASES_PAGE}.`,
    });
    return;
  }
  if (!isNewerRelease(app.getVersion(), latest.tag)) {
    tellBox({
      type: 'info',
      message: `You're up to date`,
      detail: `Campfire: Embertales v${app.getVersion()} is the latest release.`,
    });
    return;
  }
  const { response } = await tellBox({
    type: 'info',
    message: `${latest.tag.replace(/^app-v/, 'Version ')} is out`,
    detail: `You have v${app.getVersion()}. Updating is a download and an install-over - your saves, settings and ARENA2 path all stay where they are.`,
    buttons: ['Download', 'Later'],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) shell.openExternal(latest.download);
}

function gameFetch(url, init) {
  if (typeof url !== 'string' || !url.startsWith(`${RELEASES_URL}/download/`)) return Promise.reject(new Error('not one of this repository\'s release downloads'));
  return net.fetch(url, init);
}

// One range per request: the release-asset host answers several ranges in one request with 501.
async function fetchPackRange(url, start, end) {
  const stop = new AbortController();
  let timer = null;
  const watch = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), DOWNLOAD_STALL_MS); };
  watch();
  try {
    const res = await gameFetch(url, { headers: { 'User-Agent': 'daggerfall-js-app', Range: `bytes=${start}-${end - 1}` }, signal: stop.signal });
    const contentRange = res.headers.get('content-range');
    if (res.status !== 206 || !res.body) { stop.abort(); return { status: res.status, contentRange, bytes: Buffer.alloc(0) }; }
    const reader = res.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      watch();
      parts.push(Buffer.from(value));
      got += value.length;
      if (got > end - start) { stop.abort(); break; }
    }
    return { status: res.status, contentRange, bytes: Buffer.concat(parts) };
  } finally { clearTimeout(timer); }
}

let gameJob = null;

async function askGame() {
  if (!gameStore) return 'installer';
  if (gameJob) return 'game';
  let version = null;
  try {
    const latest = await fetchLatestRelease();
    if (gameJob) return 'game';
    if (!latest) return gameStore.active() ? 'offline' : 'installer';
    if (!isNewerRelease(gameVersion(), latest.tag)) return 'current';
    version = versionOfTag(latest.tag);
    if (gameStore.ready() === version) { gameArrived(version); return 'game'; }
    if (gameStore.hasFailed(version)) return 'installer';
    gameJob = { version };
    if (!latest.game) throw new Error('the release carries no game');
    const res = await gameFetch(latest.game.manifest, { headers: { 'User-Agent': 'daggerfall-js-app' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`its manifest answered HTTP ${res.status}`);
    const manifest = parseManifestFile(Buffer.from(await res.arrayBuffer()), { version });
    if (manifest.pack.size !== latest.game.packSize) throw new Error('the release\'s pack is not the one its manifest names');
    const { route, why } = routeFor({ seed: gameStore.seed, manifest, failed: gameStore.failed() });
    if (route !== 'game') {
      gameJob = null;
      console.warn(`[game] v${version} is the installer's: ${why}`);
      return 'installer';
    }
    downloadGame(manifest, latest.game.pack);
    return 'game';
  } catch (err) {
    if (gameJob?.version === version) gameJob = null;
    if (version) gameStore.fail(version);
    console.warn(`[game] the channel cannot bring v${version ?? '?'} - the installer's path takes it:`, err?.message ?? err);
    return 'installer';
  }
}

function downloadGame(manifest, packUrl) {
  const { version } = manifest;
  let told = false;
  gameStore.stage(manifest, {
    fetchRange: (start, end) => fetchPackRange(packUrl, start, end),
    onProgress: ({ transferred, total }) => {
      if (!told) { told = true; launcherDispatch({ type: 'game-available', version, total }); }
      launcherDispatch({ type: 'progress', percent: total ? (100 * transferred) / total : 100, transferred, total });
    },
  }).then(
    () => { gameJob = null; gameArrived(version); },
    (err) => { gameJob = null; gameFailed(version, err); },
  );
}

function gameArrived(version) {
  retryDone();
  try {
    if (!gameWindow || gameWindow.isDestroyed()) {
      gameStore.activate(version);
      launcherDispatch({ type: 'game-applied', version });
      return;
    }
    if (gameStore.ready() !== version) gameStore.markReady(version);
  } catch (err) { gameFailed(version, err); return; }
  const again = updateReady?.version === version;
  if (!again) updateReady = { version, told: false, game: true };
  if (!updateReady.told) { updateReady.told = tellGame({ version, manual: false }); buildMenu(); }
}

function gameFailed(version, err) {
  try { gameStore.fail(version); } catch { }
  console.warn(`[game] the channel could not bring v${version} - the installer's path takes it:`, err?.message ?? err);
  if (launcher && !launcher.state.launch) { launcherDispatch({ type: 'game-failed' }); startLaunchCheck(); return; }
  if (updateChecksEnabled()) askInstaller();
}

function askInstaller() {
  if (currentUpdateTransport() === 'updater') {
    askUpdater().then((r) => { if (!r) retryLater(); }, () => retryLater());
    return;
  }
  noticeCheck().then((r) => {
    if (!r) { retryLater(); return; }
    retryDone();
    tellNotice(r);
  }, () => retryLater());
}

function playReadyGame() {
  const r = gameStore?.ready();
  if (!r || gameJob) return;
  try {
    gameStore.activate(r);
    gameStore.bootStarting();
  } catch (err) { console.warn(`[game] v${r} could not be played:`, err.message); return; }
  if (updateReady?.game) { updateReady = null; buildMenu(); }
}

function reloadOntoUpdate() {
  if (!gameWindow || gameWindow.isDestroyed()) return;
  markLeaving(gameWindow.webContents);
  gameWindow.webContents.reload();
}

async function checkForUpdatesLoudly() {
  const g = await askGame();
  if (g === 'installer') return currentUpdateTransport() === 'updater' ? checkForUpdatesViaUpdater() : checkForUpdates();
  const stays = 'your saves, settings and ARENA2 path all stay where they are.';
  if (g === 'offline') tellBox({ type: 'warning', message: 'Could not check for updates', detail: `GitHub was unreachable. The releases page is ${RELEASES_PAGE}.` });
  else if (g === 'current') tellBox({ type: 'info', message: `You're up to date`, detail: `Campfire: Embertales v${gameVersion()} is the latest release.` });
  else if (gameJob) tellBox({ type: 'info', message: `Version ${gameJob.version} is downloading`, detail: `You have v${gameVersion()}. Only the files that changed come down, and it plays the next time the game starts - ${stays}` });
  else if (updateReady?.game) tellBox({ type: 'info', message: `Version ${updateReady.version} is ready`, detail: `It plays the next time the game starts, or now from File > Restart to Update - ${stays}` });
  else tellBox({ type: 'info', message: `Updated to v${gameVersion()}`, detail: `Only the files that changed came down; Play runs it - ${stays}` });
  return undefined;
}

let recheckTimer = null;
function startRechecks() {
  if (recheckTimer || !updateChecksEnabled()) return;
  recheckTimer = setInterval(async () => {
    if (!updateChecksEnabled()) return;
    if (await askGame() !== 'installer') return;
    if (currentUpdateTransport() === 'updater') {
      if (!updateReady && !installStarted && !downloading) askUpdater().catch(() => {});
      return;
    }
    const r = await noticeCheck();
    if (!r?.newer || !r.fresh) return;
    if (launcher) launcherDispatch({ type: 'check-available', version: r.version, download: r.download });
    tellNotice(r);
  }, RECHECK_MS);
  recheckTimer.unref?.();
}

const LEAVE_ASK_MS = 2000;
const leavingAt = new WeakMap();
const markLeaving = (wc) => leavingAt.set(wc, Date.now());
function isLeaving(wc) {
  const at = leavingAt.get(wc);
  leavingAt.delete(wc);
  return at !== undefined && Date.now() - at <= LEAVE_ASK_MS;
}

// Mirrors clearStoredData in src/scenes/dataSource.js: only the 'arena2' and 'derived' stores are cleared.
function clearStoredArena2(wc) {
  return wc.executeJavaScript(`(async () => new Promise((res) => {
    const req = indexedDB.open('project-dagger');
    req.onsuccess = () => {
      const db = req.result;
      const names = ['arena2', 'derived'].filter((n) => db.objectStoreNames.contains(n));
      if (!names.length) { db.close(); res('empty'); return; }
      const tx = db.transaction(names, 'readwrite');
      let held = 0;
      for (const n of names) {
        const store = tx.objectStore(n);
        const count = store.count();
        count.onsuccess = () => { held += count.result; };
        store.clear();
      }
      tx.oncomplete = () => { db.close(); res(held > 0 ? 'cleared' : 'empty'); };
      tx.onerror = () => { db.close(); res('failed'); };
      tx.onabort = () => { db.close(); res('failed'); };
    };
    req.onerror = () => res('failed');
    req.onblocked = () => res('failed');
  }))()`, true).catch(() => 'failed');
}

async function clearIngestIfPending(wc) {
  if (loadConfig().arena2IngestClear !== true) return false;
  const r = await clearStoredArena2(wc);
  if (r === 'failed') return false;
  const { arena2IngestClear: _done, ...cfg } = loadConfig();
  saveConfig(cfg);
  return r === 'cleared';
}

function openSavesFolder() {
  const dir = path.join(app.getPath('userData'), 'Saves');
  fs.mkdirSync(dir, { recursive: true });
  shell.openPath(dir);
}

function setCheckOnLaunch(on) {
  saveConfig({ ...loadConfig(), updateCheck: !!on });
  buildMenu();
  if (on) startRechecks();
  if (!launcher) return;
  launcherDispatch({ type: 'check-on-launch', on: !!on });
  if (on && updateChecksEnabled() && launcher?.state.update.status === 'skipped') {
    launcherDispatch({ type: 'check-start' });
    startLaunchCheck();
    fetchNews();
    startRechecks();
  }
}

// The window is resolved at click time: the macOS app menu outlives every window, so a captured one can die.
function buildMenu() {
  const liveWindow = () => {
    const w = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
    return w && !w.isDestroyed() ? w : null;
  };
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Open Saves Folder', click: () => openSavesFolder() },
        {
          label: 'Locate ARENA2 Folder...',
          click: async () => {
            if (launcher) { launcherChooseFolder(); return; }
            const target = liveWindow();
            const dir = await locateArena2(target);
            if (!dir) return;
            setArena2(dir);
            keepArena2Path(dir);
            if (target) {
              await clearIngestIfPending(target.webContents);
              if (!target.isDestroyed()) target.reload();
            }
          },
        },
        { type: 'separator' },
        ...(updateReady ? [{ label: `Restart to Update (v${updateReady.version})`, click: () => restartToUpdate() }] : []),
        ...(manualUpdate ? [{ label: `Download v${manualUpdate.version}...`, click: () => shell.openExternal(manualUpdate.download) }] : []),
        {
          label: 'Check for Updates...',
          click: () => checkForUpdatesLoudly(),
        },
        {
          label: 'Check for Updates Automatically',
          type: 'checkbox',
          checked: loadConfig().updateCheck !== false,
          click: (item) => setCheckOnLaunch(item.checked),
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    // F11 is the game's QuickLoad key, so fullscreen takes Alt+Enter outside macOS.
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload',
          accelerator: 'CmdOrCtrl+R',
          click: (_item, w) => {
            const target = w && !w.isDestroyed() ? w : liveWindow();
            if (!target) return;
            markLeaving(target.webContents);
            target.webContents.reload();
          },
        },
        process.platform === 'darwin'
          ? { role: 'togglefullscreen' }
          : { role: 'togglefullscreen', accelerator: 'Alt+Enter' },
        { label: 'Start in Fullscreen', type: 'checkbox', checked: startsFullscreen(), click: (item) => setStartsFullscreen(item.checked) },
        { role: 'toggleDevTools' },
      ],
    },
  ];
  if (process.platform === 'darwin') template.unshift({ role: 'appMenu' });
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  // setApplicationMenu sets the menu on every window on Windows and Linux, so the launcher's own is removed.
  if (process.platform !== 'darwin' && launcher && !launcher.win.isDestroyed()) launcher.win.removeMenu();
}

const windowPrefsPath = () => path.join(app.getPath('userData'), 'window.json');
function startsFullscreen() {
  try { return JSON.parse(fs.readFileSync(windowPrefsPath(), 'utf8')).startFullscreen === true; } catch { return false; }
}
function setStartsFullscreen(on) {
  try { fs.writeFileSync(windowPrefsPath(), JSON.stringify({ startFullscreen: !!on })); } catch (err) { console.warn('[window] the choice could not be kept:', err.message); }
}
const GAME_REVEAL_MS = 8000;
async function createWindow({ onShown = null } = {}) {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: '#111111',
    title: 'Campfire: Embertales',
    fullscreen: startsFullscreen(),
    show: !onShown,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // sandbox is off because the preload does synchronous file IO; the navigation fences keep remote pages away.
      sandbox: false,
      enableRemoteModule: false,
      backgroundThrottling: false,
    },
  });
  gameWindow = win;
  if (onShown) {
    let shown = false, painted = false, up = false;
    const ceiling = setTimeout(() => reveal(), GAME_REVEAL_MS);
    ceiling.unref?.();
    const reveal = () => {
      if (shown || win.isDestroyed()) return;
      shown = true;
      clearTimeout(ceiling);
      ipcMain.removeListener('dagger:game-up', gameUp);
      win.show();
      onShown();
    };
    const gameUp = (e) => { if (win.isDestroyed() || e.sender !== win.webContents) return; up = true; if (painted) reveal(); };
    ipcMain.on('dagger:game-up', gameUp);
    win.once('ready-to-show', () => { painted = true; if (up) reveal(); });
    win.once('closed', () => { clearTimeout(ceiling); ipcMain.removeListener('dagger:game-up', gameUp); });
  }
  buildMenu();
  win.webContents.on('did-start-loading', invalidateArena2Names);
  // A replaced page forgets earlier updates, so the update is sent again at every load.
  win.webContents.on('did-finish-load', () => {
    if (updateReady) updateReady.told = tellGame({ version: updateReady.version, manual: false });
    else if (manualUpdate && manualUpdate.told !== 'launcher') manualUpdate.told = tellGame({ version: manualUpdate.version, manual: true }) ? 'game' : false;
  });
  // Electron draws no 'Leave site?' box and just cancels the close, so the shell asks itself; Stay is the default.
  // It asks only when the player is leaving, not on a navigation the page starts.
  win.on('close', () => markLeaving(win.webContents));
  win.webContents.on('will-prevent-unload', (e) => {
    if (leaveForUpdate) { e.preventDefault(); return; }
    if (!isLeaving(win.webContents)) return;
    const choice = dialog.showMessageBoxSync(win, { ...UNLOAD_ASK, buttons: [...UNLOAD_ASK.buttons] });
    if (leaves(choice)) e.preventDefault();
  });

  const devUrl = process.env.DAGGER_DEV_URL;
  if (devUrl) { await win.loadURL(devUrl); return win; }

  if (!fs.existsSync(path.join(DIST, 'play', 'index.html'))) {
    dialog.showErrorBox('No build found',
      `The game build is missing (${DIST}).\nRun \`npm run build\` at the repository root first.`);
    app.quit();
    return win;
  }
  // A version readied while a page ran is switched to only at a game navigation, never under the running page.
  win.webContents.on('did-start-navigation', (d) => {
    if (switchesReadyGame(d)) playReadyGame();
  });
  const giveUp = (why) => {
    const bad = gameStore?.rollback();
    if (!bad) return false;
    console.warn(`[game] v${bad} ${why} - the version before it plays again`);
    if (!win.isDestroyed()) win.webContents.reload();
    return true;
  };
  win.webContents.on('did-fail-load', (_e, code, _text, _url, isMainFrame) => { if (isMainFrame && code !== -3) giveUp('did not load'); });
  const stops = createStopCount();
  let restarting = false, hangAsked = false;
  win.webContents.on('render-process-gone', async (_e, details) => {
    if (details?.reason !== 'clean-exit') logGone('renderer', details);
    if (giveUp('stopped before it came up') || win.isDestroyed() || details?.reason === 'clean-exit') return;
    if (restarting) { restarting = false; win.webContents.reload(); return; }
    const { response } = await dialog.showMessageBox(win, goneAsk(details?.reason, stops.stop(Date.now())));
    if (win.isDestroyed()) return;
    if (restarts(response)) win.webContents.reload(); else app.quit();
  });
  win.webContents.on('unresponsive', async () => {
    if (hangAsked || win.isDestroyed()) return;
    hangAsked = true;
    const { response } = await dialog.showMessageBox(win, hangAsk());
    hangAsked = false;
    if (!restartsHung(response) || win.isDestroyed()) return;
    restarting = true;
    win.webContents.forcefullyCrashRenderer();
  });
  gameStore?.bootStarting();
  await win.loadURL('dagger://game/play/index.html');
  if (arena2Dir && !win.isDestroyed() && await clearIngestIfPending(win.webContents) && !win.isDestroyed()) win.reload();
  return win;
}

const LAUNCHER_LINKS = Object.freeze({
  steam: 'https://store.steampowered.com/app/1812390/',
  gog: 'https://www.gog.com/game/the_elder_scrolls_chapter_ii_daggerfall',
  site: 'https://dagg.campfirerp.com/',
  discord: 'https://discord.gg/67SutBvbvV',
  zip: 'https://forums.dfworkshop.net/viewtopic.php?t=2360',
});

let launcher = null;

const launcherContents = new WeakSet();
const LAUNCHER_ORIGIN = 'dagger://launcher/';
const isLauncherPage = (wc, url) => (!!wc && launcherContents.has(wc)) || String(url ?? '').startsWith(LAUNCHER_ORIGIN);
const fromLauncher = (e) => !!launcher && e.sender === launcher.win.webContents && !!e.senderFrame?.url?.startsWith(LAUNCHER_ORIGIN);

function openLauncherWindow() {
  const win = new BrowserWindow({
    width: 960,
    height: 600,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    backgroundColor: '#c8aa6c',
    title: 'Campfire: Embertales',
    webPreferences: {
      preload: path.join(__dirname, 'launcherPreload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  launcherContents.add(win.webContents);
  if (process.platform !== 'darwin') win.removeMenu();
  // On a small screen the window opens smaller than asked, so trim it to the shape launcher.css scales the page to.
  const [width, height] = win.getContentSize();
  const fit = Math.min(width / 960, height / 600);
  if (fit < 1) { win.setContentSize(Math.round(960 * fit), Math.round(600 * fit)); win.center(); }
  win.once('ready-to-show', () => { if (!win.isDestroyed()) win.show(); });
  win.on('closed', () => {
    if (launcher?.win !== win) return;
    const handingOver = launcher.state.launch === 'started';
    launcher.stop.abort();
    launcher = null;
    stopStallWatch();
    // Closed by the player while the game is still hidden: destroy it, or it would keep the app alive.
    if (handingOver && gameWindow && !gameWindow.isDestroyed() && !gameWindow.isVisible()) gameWindow.destroy();
  });
  win.loadURL(LAUNCHER_URL);
  return win;
}

function renderLauncher() {
  const w = launcher?.win;
  if (w && !w.isDestroyed()) w.webContents.send('launcher:view', viewOf(launcher.state));
}

function launcherDispatch(ev) {
  if (!launcher) return;
  launcher.state = reduce(launcher.state, ev);
  if (launcher.search && (launcher.state.setup.status === 'ready' || launcher.state.setup.status === 'skipped')) {
    launcher.search.abort();
    launcher.search = null;
  }
  renderLauncher();
  advanceLauncher();
}

function advanceLauncher() {
  if (!launcher) return;
  const step = nextStep(launcher.state);
  if (step === 'detect') {
    if (launcher.detecting) return;
    launcher.detecting = true;
    detectInBackground(launcher);
  } else if (step === 'install') { if (!launcher.dialogs) installFromLauncher(); } else if (step === 'launch') launchGame();
}

function detectInBackground(l) {
  const found = [];
  let shown = false;
  l.search = new AbortController();
  const deadline = setTimeout(() => {
    shown = true;
    if (launcher === l) launcherDispatch({ type: 'found', found: [...found], searching: true });
  }, DETECT_DEADLINE_MS);
  const looseDirs = ['downloads', 'desktop', 'documents'].map((n) => { try { return app.getPath(n); } catch { return null; } }).filter(Boolean);
  askArena2({ op: 'detect', looseDirs }, {
    signal: AbortSignal.any([l.stop.signal, l.search.signal]),
    onFound: (f) => {
      found.push(f);
      if (shown && launcher === l) launcherDispatch({ type: 'found-more', found: f });
    },
  }).then(() => {
    clearTimeout(deadline);
    if (launcher !== l) return;
    l.search = null;
    launcherDispatch(shown ? { type: 'detect-done' } : { type: 'found', found, searching: false });
  });
}

async function launcherDialog(show) {
  const l = launcher;
  if (l) l.dialogs++;
  try { return await show(); } finally {
    if (l) l.dialogs--;
    advanceLauncher();
  }
}

function installFromLauncher() {
  if (launcher.installing) return;
  launcher.installing = true;
  const l = launcher, version = launcher.state.update.version;
  setTimeout(() => {
    if (l !== launcher) return;
    if (l.dialogs) { l.installing = false; return; }
    installNow(version);
    setTimeout(() => launcherDispatch({ type: 'install-failed' }), INSTALL_GIVEUP_MS).unref?.();
  }, INSTALL_NOTICE_MS);
}

function useArena2(dir) {
  setArena2(dir);
  keepArena2Path(dir);
  launcherDispatch({ type: 'picked', dir });
}

async function judgeForLauncher(question, deadline) {
  const l = launcher;
  if (!l || l.judging) return null;
  l.judging = true;
  launcherDispatch({ type: 'judging', on: true });
  try {
    return await launcherDialog(async () => folderAnswer(await askArena2(question, { deadline, signal: l.stop.signal })));
  } finally {
    l.judging = false;
    if (launcher === l) launcherDispatch({ type: 'judging', on: false });
  }
}

async function launcherChooseFolder() {
  if (!launcher || launcher.state.launch || launcher.judging) return;
  const l = launcher;
  const pick = await launcherDialog(() => askFolder(l.win));
  if (!pick || launcher !== l) return;
  const r = await judgeForLauncher({ op: 'pick', dir: pick }, PICK_DEADLINE_MS);
  if (!r || launcher !== l) return;
  if (r.dir) { useArena2(r.dir); return; }
  if (reduce(l.state, { type: 'picked-bad', ...r }).setup.status === 'bad') { launcherDispatch({ type: 'picked-bad', ...r }); return; }
  await launcherDialog(() => dialog.showMessageBox(l.win, {
    type: 'warning',
    message: 'That folder is not a whole ARENA2',
    detail: notArena2Detail(r.missing, { ...r, platform: process.platform }),
  }));
}

async function reinstallFromLauncher() {
  if (!launcher) return;
  const { response } = await launcherDialog(() => dialog.showMessageBox(launcher.win, reinstallAsk()));
  if (goesAhead(response)) shell.openExternal(ownDownloadUrl());
}

function launchGame() {
  launcherDispatch({ type: 'launching' });
  saveConfig({ ...loadConfig(), lastPlayed: gameVersion() });
  const l = launcher;
  const lw = l?.win;
  createWindow({
    onShown: () => {
      if (lw && !lw.isDestroyed()) lw.close();
      l?.stop.abort();
      launcher = null;
    },
  });
}

function judgeSaved(l, dir) {
  askArena2({ op: 'judge', dir }, { deadline: JUDGE_DEADLINE_MS, signal: l.stop.signal }).then((a) => {
    if (launcher !== l) return;
    const r = folderAnswer(a);
    if (r.dir) setArena2(r.dir);
    launcherDispatch({ type: 'saved-judged', ...r });
  });
}

// The launcher's check, and each try after it fails. A check that runs past CHECK_TIMEOUT_MS lets the player in,
// and the try after it waits for that check to end.
function startLaunchCheck() {
  launchChecking = true;
  const failed = () => { launchChecking = false; launcherDispatch({ type: 'check-failed' }); retryLater(); };
  setTimeout(() => {
    launcherDispatch({ type: 'check-timeout' });
    if (launchChecking) retryLater();
  }, CHECK_TIMEOUT_MS).unref?.();
  askGame().then((g) => {
    if (g !== 'installer') launchChecking = false;
    if (g === 'current') { retryDone(); launcherDispatch({ type: 'check-none' }); } else if (g === 'offline') failed();
    else if (g === 'game') retryDone();
    if (g !== 'installer') return;
    if (currentUpdateTransport() === 'updater') {
      askUpdater()
        .then((r) => { launchChecking = false; if (!r) failed(); }, failed);
      return;
    }
    noticeCheck().then((r) => {
      launchChecking = false;
      if (!r) { failed(); return; }
      retryDone();
      if (!r.newer) launcherDispatch({ type: 'check-none' });
      else {
        launcherDispatch({ type: 'check-available', version: r.version, download: r.download });
        tellNotice(r);
      }
    }, failed);
  }, failed);
}

function runLauncher() {
  const cfg = loadConfig();
  setArena2(null);
  const savedDir = typeof cfg.arena2Path === 'string' && cfg.arena2Path ? cfg.arena2Path : null;
  const checkEnabled = updateChecksEnabled();
  const attempt = installAttemptFor(cfg.installAttempt, app.getVersion());
  if (cfg.installAttempt && !attempt.keep) {
    const { installAttempt: _done, ...rest } = cfg;
    saveConfig(rest);
  }
  // A config.json from before lastPlayed existed marks a returning player; launcherSeen marks a config read once.
  const returning = !cfg.lastPlayed && cfg.launcherSeen !== true && Object.keys(cfg).length > 0;
  if (cfg.launcherSeen !== true) saveConfig({ ...loadConfig(), launcherSeen: true });
  launcher = {
    win: openLauncherWindow(),
    installing: false,
    dialogs: 0,
    judging: false,
    stop: new AbortController(),
    search: null,
    state: initialState({
      current: gameVersion(),
      transport: currentUpdateTransport(),
      platform: process.platform,
      checkEnabled,
      checkOnLaunch: cfg.updateCheck !== false,
      savedDir,
      inGamePicker: cfg.arena2InGame === true || !!process.env.DAGGER_SKIP_ARENA2_PROMPT,
      news: loadNews(),
      lastPlayed: cfg.lastPlayed,
      returning,
      installFailedFor: attempt.failed,
    }),
  };
  buildMenu();
  if (checkEnabled) {
    startLaunchCheck();
    fetchNews();
    startRechecks();
  }
  if (savedDir) judgeSaved(launcher, savedDir);
  advanceLauncher();
}

let directStarting = false;
async function runDirect(dir) {
  directStarting = true;
  try {
    if (dir) {
      const r = folderAnswer(await askArena2({ op: 'judge', dir }, { deadline: JUDGE_DEADLINE_MS }));
      if (!r.dir) { runLauncher(); return; }
      setArena2(r.dir);
    } else setArena2(null);
    saveConfig({ ...loadConfig(), lastPlayed: gameVersion() });
    // Not awaited, so a slow page load or a clear's reload never holds up the update check.
    createWindow().catch(() => {});
  } finally { directStarting = false; }
  if (!updateChecksEnabled()) return;
  askGame().then((g) => {
    if (g === 'installer') askInstaller();
    else if (g === 'offline') retryLater();
  }, () => retryLater());
  startRechecks();
}

ipcMain.on('launcher:ready', (e) => { if (fromLauncher(e)) renderLauncher(); });
ipcMain.on('launcher:act', async (e, msg) => {
  if (!fromLauncher(e)) return;
  const { action, arg } = msg ?? {};
  const st = launcher.state;
  switch (action) {
    case 'play': launcherDispatch({ type: 'play' }); break;
    case 'play-now': stopStallWatch(); launcherDispatch({ type: 'play-now' }); break;
    case 'retry-update': retryUpdate(); break;
    case 'download': if (st.update.download) shell.openExternal(st.update.download); break;
    case 'skip-setup':
      if (reduce(st, { type: 'skip-setup' }).setup.status !== st.setup.status) {
        saveConfig(st.setup.saved ? { ...loadConfig(), arena2IngestClear: true } : { ...loadConfig(), arena2InGame: true });
      }
      launcherDispatch({ type: 'skip-setup' });
      break;
    case 'use-found': {
      const f = Number.isInteger(arg) ? st.setup.found[arg] : null;
      if (!f) break;
      const r = await judgeForLauncher({ op: 'judge', dir: f.dir }, JUDGE_DEADLINE_MS);
      if (!r || !launcher) break;
      if (r.dir) useArena2(r.dir);
      else launcherDispatch({ type: 'picked-bad', ...r });
      break;
    }
    case 'choose-folder': await launcherChooseFolder(); break;
    case 'retry-saved': {
      const savedDir = loadConfig().arena2Path;
      if (typeof savedDir !== 'string') break;
      const r = await judgeForLauncher({ op: 'judge', dir: savedDir }, JUDGE_DEADLINE_MS);
      if (!r || !launcher) break;
      if (r.dir) useArena2(r.dir);
      else launcherDispatch({ type: 'saved-bad', missing: r.missing, unreadable: r.unreadable });
      break;
    }
    case 'open-saves': openSavesFolder(); break;
    case 'set-update-check': setCheckOnLaunch(arg === true); break;
    case 'reinstall': await reinstallFromLauncher(); break;
    case 'open': if (Object.hasOwn(LAUNCHER_LINKS, arg)) shell.openExternal(LAUNCHER_LINKS[arg]); break;
    default: break;
  }
});

// The preload bridge reads and writes saves, so it never faces content we did not ship.
// dagger:// windows open, http(s) goes to the system browser, and everything else is refused.
app.on('web-contents-created', (_e, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    if (launcherContents.has(contents)) return { action: 'deny' };
    if (url.startsWith('dagger://')) return { action: 'allow' };
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e, url) => {
    if (launcherContents.has(contents)) { e.preventDefault(); return; }
    if (url.startsWith('dagger://')) return;
    const devUrl = process.env.DAGGER_DEV_URL;
    try { if (devUrl && new URL(url).origin === new URL(devUrl).origin) return; } catch { }
    e.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });
  // will-navigate fires when a request starts and about:blank makes none, so a launcher off its origin goes home.
  contents.on('did-navigate', (_e, url) => {
    if (launcherContents.has(contents) && !url.startsWith(LAUNCHER_ORIGIN)) contents.loadURL(LAUNCHER_URL).catch(() => {});
  });
});

ipcMain.on('dagger:game-up', (e) => {
  if (gameWindow && !gameWindow.isDestroyed() && e.sender === gameWindow.webContents) gameStore?.bootDone();
});
ipcMain.on('dagger:gpu-trail', (e, trail) => {
  if (!gameWindow || gameWindow.isDestroyed() || e.sender !== gameWindow.webContents) return;
  gpuTrail = trailFrom(trail);
  gpuGone.heard(gpuTrail);
});
ipcMain.handle('dagger:site-page', (e) => (gameWindow && !gameWindow.isDestroyed() && e.sender === gameWindow.webContents && updateChecksEnabled()
  ? fetchSitePage(LAUNCHER_LINKS.site, net.fetch) : null));

ipcMain.on('dagger:user-data-path', (e) => { e.returnValue = app.getPath('userData'); });
ipcMain.on('dagger:frames-lifted', (e) => { e.returnValue = FRAME_SWITCHES.length > 0; });
// Escape is no user activation, so the shell runs the page's relock hook as a gesture to retake the pointer lock.
ipcMain.on('dagger:relock', (e) => { e.sender.executeJavaScript('globalThis.__daggerRelock?.()', true).catch(() => {}); });

app.whenReady().then(() => {
  if (!isSingleInstance) return;
  // The game store opens before the first dagger:// request is served, and only in the single instance,
  // because a second instance's sweep would delete a version the first is writing.
  openGame();
  protocol.handle('dagger', handleDagger);
  // Chromium asks permission twice, as a request and as a check (Notification.permission, permissions.query).
  // Both are refused for the launcher. Electron grants every permission by default, so the game gets only what it uses.
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(!isLauncherPage(wc, details?.requestingUrl) && gameMayUse(permission)));
  session.defaultSession.setPermissionCheckHandler((wc, permission, requestingOrigin) => !isLauncherPage(wc, requestingOrigin) && gameMayUse(permission));

  const direct = directPlay(process.argv, loadConfig());
  if (direct === null) runLauncher();
  else runDirect(direct);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0 && !directStarting) runLauncher(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
