// The launcher's pure half: update, setup, and news state, and what the shell does next.
// app/main.cjs feeds events in and renders viewOf into app/launcher/.
'use strict';

const { parseReleaseTag, parseVersion } = require('./updateCheck.cjs');

const CHECK_TIMEOUT_MS = 8000;
const RECHECK_MS = 60 * 60 * 1000;
const NEWS_MAX = 8;
const INSTALL_NOTICE_MS = 1500;
const INSTALL_GIVEUP_MS = 15000;
const DETECT_DEADLINE_MS = 5000;
const JUDGE_DEADLINE_MS = 5000;
const PICK_DEADLINE_MS = 15000;
// A download with no progress for this long is canceled by the stall timers in main.cjs, which rearm on each step.
const DOWNLOAD_STALL_MS = 45000;
// A failed check or download is tried again after these waits, the last one repeating for as long as the app runs.
// Five minutes at the end keeps a household inside GitHub's 60 unauthenticated API calls an hour.
const RETRY_MS = Object.freeze([10000, 30000, 60000, 120000, 300000]);
const retryDelay = (tries) => RETRY_MS[Math.max(0, Math.min(RETRY_MS.length - 1, Math.floor(Number(tries) || 0)))];

const SOURCE_LABEL = Object.freeze({
  dfu: 'from Daggerfall Unity',
  steam: 'Steam',
  gog: 'GOG',
  folder: 'on this computer',
});

const cmpV = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

function initialState({
  current, transport, platform = 'win32', checkEnabled, checkOnLaunch = checkEnabled, arena2Dir = null, savedDir = null,
  inGamePicker = false, savedArena2 = null, news = [], lastPlayed = null, returning = false, installFailedFor = null,
}) {
  const checking = !arena2Dir && typeof savedDir === 'string' && savedDir !== '';
  return {
    current: String(current ?? ''),
    transport,
    platform: String(platform),
    checkOnLaunch: !!checkOnLaunch,
    installFailedFor: parseVersion(installFailedFor) ? String(installFailedFor).trim() : null,
    lastPlayed: parseVersion(lastPlayed) ? String(lastPlayed).trim() : null,
    returning: !!returning,
    update: { status: checkEnabled ? 'checking' : 'skipped', kind: null, version: null, percent: 0, transferred: 0, total: 0, download: null },
    setup: {
      status: arena2Dir ? 'ready' : checking ? 'checking' : inGamePicker ? 'skipped' : 'looking',
      dir: arena2Dir || (checking ? savedDir : null),
      found: [],
      missing: null,
      unreadable: false,
      late: false,
      cut: false,
      inGamePicker: !!inGamePicker,
      searching: false,
      judging: false,
      saved: !arena2Dir && !checking && typeof savedArena2?.dir === 'string'
        ? { dir: savedArena2.dir, missing: Array.isArray(savedArena2.missing) ? savedArena2.missing : null, unreadable: !!savedArena2.unreadable }
        : null,
    },
    news: { status: checkEnabled ? 'loading' : 'off', items: Array.isArray(news) ? news : [] },
    launch: null,
  };
}

const SETUP_WAITING = new Set(['found', 'none', 'bad']);
const SETUP_DONE = new Set(['ready', 'skipped']);
const UPDATE_HOLDS = new Set(['checking', 'downloading', 'installing']);
const MAY_FIND = new Set(['checking', 'offline', 'current', 'failed', 'notice']);
const clampPercent = (p) => Math.max(0, Math.min(100, Number(p) || 0));

const canPlay = (s) => !s.launch && SETUP_DONE.has(s.setup.status) && !UPDATE_HOLDS.has(s.update.status);

function reduce(state, ev) {
  const s = { ...state, update: { ...state.update }, setup: { ...state.setup }, news: { ...state.news } };
  const u = s.update, st = s.setup;
  switch (ev?.type) {
    case 'check-start':
      if (u.status === 'skipped') u.status = 'checking';
      if (s.news.status === 'off') s.news.status = 'loading';
      break;
    case 'check-none':
      if (u.status === 'checking' || u.status === 'offline') u.status = 'current';
      break;
    case 'check-failed':
    case 'check-timeout':
      if (u.status === 'checking') u.status = 'offline';
      break;
    case 'check-available':
      if (s.launch || !MAY_FIND.has(u.status)) break;
      u.version = ev.version ?? null;
      if (s.transport === 'updater') {
        u.status = 'downloading';
        u.percent = 0; u.transferred = 0; u.total = Number(ev.total) || 0;
      } else {
        u.status = 'notice';
        u.download = ev.download ?? null;
      }
      break;
    case 'progress':
      if (u.status === 'downloading') {
        u.percent = clampPercent(ev.percent);
        u.transferred = Number(ev.transferred) || 0;
        u.total = Number(ev.total) || u.total;
      }
      break;
    case 'downloaded':
      // Cancelling a stalled download does not stop it, so a failed download can still finish.
      if (u.kind !== 'game'
        && (u.status === 'downloading' || (u.status === 'failed' && !s.launch && ev.version === u.version))) {
        u.percent = 100;
        // A version whose install already failed is not tried before play again, so a bad installer cannot loop.
        const failed = parseVersion(s.installFailedFor), v = parseVersion(u.version);
        u.status = failed && v && cmpV(v, failed) === 0 ? 'stuck' : 'installing';
      }
      break;
    case 'download-failed':
      if (u.status === 'downloading') u.status = 'failed';
      break;
    case 'play-now':
      if (u.status === 'downloading') {
        u.status = 'background';
        if (canPlay(s)) s.launch = 'requested';
      }
      break;
    case 'game-available':
      if (s.launch || !MAY_FIND.has(u.status)) break;
      u.kind = 'game';
      u.version = ev.version ?? null;
      u.status = 'downloading';
      u.percent = 0; u.transferred = 0; u.total = Number(ev.total) || 0;
      break;
    case 'game-applied':
      if (s.launch || !parseVersion(ev.version)) break;
      s.current = String(ev.version).trim();
      if (u.kind === 'game') { u.status = 'current'; u.kind = null; u.percent = 100; } else if (u.status === 'checking' || u.status === 'offline') u.status = 'current';
      break;
    case 'game-failed':
      if (u.kind === 'game' && (u.status === 'downloading' || u.status === 'background')) { u.status = 'checking'; u.kind = null; u.version = null; }
      break;
    case 'install-failed':
      if (u.status === 'installing') u.status = 'stuck';
      break;
    case 'saved-judged':
      if (st.status === 'checking') {
        if (typeof ev.dir === 'string' && ev.dir) { st.status = 'ready'; st.dir = ev.dir; break; }
        st.saved = { dir: st.dir, missing: Array.isArray(ev.missing) ? ev.missing : null, unreadable: !!ev.unreadable };
        st.dir = null;
        st.status = st.inGamePicker ? 'skipped' : 'looking';
      }
      break;
    case 'found':
      if (st.status === 'looking') {
        st.found = Array.isArray(ev.found) ? ev.found : [];
        st.status = st.found.length ? 'found' : 'none';
        st.searching = !!ev.searching;
      }
      break;
    case 'found-more':
      if (SETUP_WAITING.has(st.status) && typeof ev.found?.dir === 'string' && !st.found.some((f) => f.dir === ev.found.dir)) {
        st.found = [...st.found, ev.found];
        if (st.status === 'none') st.status = 'found';
      }
      break;
    case 'detect-done':
      st.searching = false;
      break;
    case 'judging':
      st.judging = !!ev.on;
      break;
    case 'picked':
      if (ev.dir && !s.launch) {
        st.status = 'ready'; st.dir = ev.dir; st.found = []; st.missing = null; st.unreadable = false; st.late = false; st.cut = false; st.saved = null;
        st.searching = false;
      }
      break;
    case 'picked-bad':
      if (SETUP_WAITING.has(st.status)) {
        st.status = 'bad';
        st.missing = Array.isArray(ev.missing) ? ev.missing : null;
        st.unreadable = !!ev.unreadable;
        st.late = !!ev.late;
        st.cut = !!ev.cut;
      }
      break;
    case 'saved-bad':
      if (SETUP_WAITING.has(st.status) && st.saved) {
        st.saved = { ...st.saved, missing: Array.isArray(ev.missing) ? ev.missing : null, unreadable: !!ev.unreadable };
      }
      break;
    case 'skip-setup':
      if (SETUP_WAITING.has(st.status)) { st.status = 'skipped'; st.searching = false; }
      break;
    case 'play':
      if (canPlay(s)) s.launch = 'requested';
      break;
    case 'launching':
      s.launch = 'started';
      break;
    case 'news':
      if (Array.isArray(ev.items)) { s.news.items = ev.items; s.news.status = 'ready'; }
      break;
    case 'news-failed':
      if (s.news.status === 'loading') s.news.status = 'failed';
      break;
    case 'check-on-launch':
      s.checkOnLaunch = !!ev.on;
      break;
    default:
      break;
  }
  return s;
}

// The install waits for the player's file choice: a picked folder survives the restart, a cut-off screen does not.
function nextStep(s) {
  if (s.launch === 'started') return 'wait';
  if (s.setup.status === 'looking') return 'detect';
  if (s.update.status === 'installing') return SETUP_DONE.has(s.setup.status) ? 'install' : 'wait';
  if (s.launch === 'requested') return 'launch';
  return 'wait';
}

const mb = (bytes) => (Math.max(0, Number(bytes) || 0) / 1e6).toFixed(1);

function justUpdated(s) {
  const cur = parseVersion(s.current), last = parseVersion(s.lastPlayed);
  if (!cur) return false;
  return last ? cmpV(cur, last) > 0 : s.returning;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateLabel(iso) {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const GENERATED_RE = /^(##\s*What['’]s Changed\b|\*\*Full Changelog\*\*|##\s*New Contributors\b)/m;

function playerNotes(body) {
  const text = String(body ?? '').replace(/\r\n/g, '\n');
  const cut = text.search(GENERATED_RE);
  return (cut < 0 ? text : text.slice(0, cut)).trim();
}

const isPlaceholder = (t) => /^fixes and improvements\.?$/i.test(String(t).trim());

/**
 * @param {Array<{ tag_name?: string, name?: string, body?: string, published_at?: string, draft?: boolean, prerelease?: boolean }>} releases
 * @returns {Array<{ version: string, date: string, text: string, update?: string }>}
 */
function newsFrom(releases) {
  if (!Array.isArray(releases)) return [];
  return releases
    .filter((r) => r && !r.draft && !r.prerelease)
    .map((r) => ({ v: parseReleaseTag(r.tag_name), date: typeof r.published_at === 'string' ? r.published_at : '', text: playerNotes(r.body), update: updateOfName(r.name) }))
    .filter((r) => r.v)
    .sort((a, b) => cmpV(b.v, a.v))
    .map((r) => ({ version: r.v.join('.'), date: r.date, text: r.text, ...(r.update ? { update: r.update } : {}) }));
}

const UPDATE_NAME_RE = /^Update (\d+\.\d+\.\d+)$/;
const UPDATE_NUMBER_RE = /^\d+\.\d+\.\d+$/;
function updateOfName(name) {
  return UPDATE_NAME_RE.exec(String(name ?? '').trim())?.[1] ?? null;
}

function cachedNews(json) {
  const items = Array.isArray(json?.items) ? json.items : [];
  return items
    .filter((n) => n && parseVersion(n.version) && typeof n.text === 'string')
    .map((n) => ({ version: String(n.version).trim(), date: typeof n.date === 'string' ? n.date : '', text: n.text, ...(UPDATE_NUMBER_RE.test(n.update) ? { update: n.update } : {}) }))
    .sort((a, b) => cmpV(parseVersion(b.version), parseVersion(a.version)));
}

const NEWS_NOTE = Object.freeze({
  loading: 'Loading the patch notes',
  failed: 'The patch notes could not be loaded - GitHub did not answer.',
  off: 'The patch notes come with the update check, which is off.',
  ready: 'No patch notes yet.',
});

function newsView(s) {
  const cur = parseVersion(s.current), last = parseVersion(s.lastPlayed);
  const badge = (v) => {
    if (!cur) return null;
    const c = cmpV(v, cur);
    if (c > 0) return 'update';
    if (last ? cmpV(v, last) > 0 : s.returning && c === 0) return 'new';
    return null;
  };
  const items = s.news.items
    .map((n) => ({ n, v: parseVersion(n?.version) }))
    .filter((x) => x.v)
    .map(({ n, v }) => ({ version: v.join('.'), date: dateLabel(n.date), text: String(n.text ?? ''), badge: badge(v), ...(UPDATE_NUMBER_RE.test(n.update) ? { update: n.update } : {}) }));
  const said = items.filter((n) => n.badge || (n.text && !isPlaceholder(n.text)));
  const list = (said.length ? said : items.slice(0, 1)).slice(0, NEWS_MAX);
  return { items: list, note: list.length ? '' : NEWS_NOTE[s.news.status] ?? '' };
}

// A saved installAttempt newer than this copy means the installer did not take, so that version is `failed`.
// Once the app runs a version other than the one that started the install, an installer ran, so the note is done.
function installAttemptFor(saved, current) {
  const a = parseVersion(saved?.version), c = parseVersion(current), from = parseVersion(saved?.from);
  if (!a || !c || (from && cmpV(from, c) !== 0)) return { failed: null, keep: false };
  return cmpV(a, c) > 0 ? { failed: String(saved.version).trim(), keep: true } : { failed: null, keep: false };
}

function notArena2Detail(missing, { unreadable = false, late = false, cut = false, platform = 'win32' } = {}) {
  const where = platform === 'darwin'
    ? 'Choose the arena2 folder inside the unpacked DaggerfallGameFiles.zip.'
    : 'Choose the ARENA2 folder inside your Daggerfall install - on Steam it is under DF/DAGGER/ARENA2, on GOG it is in the game\'s own folder.';
  if (late) return `It did not answer in time - is its drive asleep, or disconnected? ${where}`;
  if (unreadable) return `It could not be read - is its drive connected? ${where}`;
  if (Array.isArray(missing) && missing.length) return `It has no ${missing.join(', ')}. ${where}`;
  if (cut) return `It holds too many folders to look through them all. ${where}`;
  return `It holds no Daggerfall files. ${where}`;
}

function setupView(st, platform) {
  if (st.status === 'looking') return { title: 'Looking for your Daggerfall files', detail: '', found: [], actions: [] };
  const lead = st.found.length === 1 && st.status === 'found';
  const found = st.found.map((f, index) => ({ index, dir: f.dir, from: SOURCE_LABEL[f.source] ?? '', primary: lead }));
  const choose = { id: 'choose-folder', label: st.found.length ? 'Choose a different folder' : 'Choose the ARENA2 folder', primary: !st.found.length };
  const skip = { id: 'skip-setup', label: 'Choose in the game instead' };
  if (st.saved && st.status !== 'bad') {
    const sv = st.saved;
    return {
      title: sv.unreadable ? 'Your Daggerfall folder cannot be reached' : 'Your Daggerfall folder is not whole',
      detail: `Embertales plays from ${sv.dir}, which ${sv.unreadable ? 'cannot be read right now - is its drive connected?'
        : sv.missing ? `has no ${sv.missing.join(', ')}.` : 'holds no Daggerfall files any more.'}${st.found.length ? ' Daggerfall is also here:' : ''}`,
      found,
      actions: [{ id: 'retry-saved', label: 'Try again', primary: !st.found.length }, { ...choose, primary: false }, skip],
    };
  }
  if (st.status === 'found') {
    return {
      title: st.found.length === 1 ? 'Found your Daggerfall files' : 'Found Daggerfall on this computer',
      detail: 'Embertales plays from the original game\'s ARENA2 folder. Nothing is copied or uploaded - it is read where it is.',
      found,
      actions: [choose, skip],
    };
  }
  const zip = { id: 'open', arg: 'zip', label: 'Get DaggerfallGameFiles.zip' };
  if (st.status === 'none') {
    const still = st.searching ? 'Still looking on slower drives - they are added here if they turn up. ' : '';
    if (platform === 'darwin') {
      return {
        title: 'Where is Daggerfall?',
        detail: `${still}Embertales plays from the original game's ARENA2 folder. The Elder Scrolls II: Daggerfall has been free since 2009 - on a Mac, get DaggerfallGameFiles.zip, unpack it, and choose the arena2 folder inside.`,
        found,
        actions: [choose, zip, skip],
      };
    }
    return {
      title: 'Where is Daggerfall?',
      detail: `${still}Embertales plays from the original game's ARENA2 folder. The Elder Scrolls II: Daggerfall has been free since 2009 - get it from Steam or GOG, then choose its ARENA2 folder.`,
      found,
      actions: [choose, { id: 'open', arg: 'steam', label: 'Get it on Steam' }, { id: 'open', arg: 'gog', label: 'Get it on GOG' }, skip],
    };
  }
  return {
    title: st.unreadable ? 'That folder cannot be read' : 'That folder is not a whole ARENA2',
    detail: notArena2Detail(st.missing, { ...st, platform }),
    found,
    actions: platform === 'darwin' ? [{ ...choose, primary: true }, zip, skip] : [{ ...choose, primary: true }, skip],
  };
}

function viewOf(s) {
  const u = s.update, st = s.setup;
  const v = {
    version: s.current ? `v${s.current}` : '',
    busy: false,
    status: '',
    detail: '',
    progress: null,
    statusActions: [],
    play: { enabled: canPlay(s), label: 'Play' },
    panel: SETUP_DONE.has(st.status) || st.status === 'checking' ? 'news' : 'setup',
    setup: null,
    news: newsView(s),
    options: {
      files: st.status === 'ready' || st.status === 'checking' ? { path: st.dir, note: '', label: 'Change folder' }
        : st.status === 'skipped' ? { path: '', note: 'Chosen in the game', label: 'Choose folder' }
          : { path: '', note: 'Not set yet', label: 'Choose folder' },
      checkOnLaunch: s.checkOnLaunch,
    },
  };
  if (v.panel === 'setup') v.setup = setupView(st, s.platform);
  if (s.launch) {
    v.status = 'Starting Campfire: Embertales';
    v.busy = true;
  } else if (u.status === 'installing') {
    v.progress = { percent: 100, label: 'Downloaded' };
    if (!SETUP_DONE.has(st.status)) {
      v.status = `v${u.version} is ready to install`;
      v.detail = 'It installs once your game files are set - then Embertales reopens by itself.';
    } else {
      v.status = `Installing v${u.version}`;
      v.detail = 'Embertales closes and reopens by itself in a few seconds. Your saves, settings and game files stay where they are.';
      v.busy = true;
    }
  } else if (u.status === 'downloading') {
    v.status = `Downloading v${u.version}`;
    v.detail = u.kind === 'game'
      ? 'Only the files that changed. It is ready before you play, so you are on the same version as everyone online.'
      : 'It installs before you play, so you are on the same version as everyone online.';
    v.progress = { percent: u.percent, label: u.total ? `${mb(u.transferred)} of ${mb(u.total)} MB` : 'Starting the download' };
    v.busy = true;
    if (SETUP_DONE.has(st.status)) v.statusActions = [{ id: 'play-now', label: 'Play without updating' }];
  } else if (u.status === 'checking') {
    v.status = 'Checking for updates';
    v.busy = true;
  } else if (u.status === 'notice') {
    v.status = `Version ${u.version} is out`;
    v.detail = `You have v${s.current}. Download it, quit, and put it in place of this copy - your saves, settings and game files stay where they are.`;
    v.statusActions = [{ id: 'download', label: 'Download', primary: true }];
  } else if (u.status === 'background') {
    v.status = u.kind === 'game' ? `v${u.version} plays from your next start` : `v${u.version} installs when you quit`;
    v.detail = 'It finishes downloading while you play.';
  } else if (u.status === 'failed') {
    v.status = `Could not download v${u.version}`;
    v.detail = 'The download stopped. It starts again by itself - you can play while it does.';
    v.statusActions = [{ id: 'retry-update', label: 'Try now' }];
  } else if (u.status === 'stuck') {
    v.status = `v${u.version} did not install`;
    v.detail = 'Play this version - it tries again when you quit. Or run the installer yourself: your saves, settings and game files stay where they are.';
    v.statusActions = [{ id: 'reinstall', label: 'Get the installer' }];
  } else if (u.status === 'offline') {
    v.status = 'Could not check for updates';
    v.detail = 'GitHub did not answer. It keeps asking by itself - you can play while it does.';
    v.statusActions = [{ id: 'retry-update', label: 'Try now' }];
  } else if (u.status === 'skipped') {
    v.status = 'Update checks are off';
    v.detail = 'Turn them on under Updates to hear of new versions.';
  } else if (justUpdated(s)) {
    v.status = `Updated to v${s.current}`;
    v.detail = 'What changed is in the patch notes.';
  } else {
    v.status = 'Up to date';
  }
  if (st.status === 'looking' || st.status === 'checking' || st.searching || st.judging) v.busy = true;
  return v;
}

// --play skips the launcher for game managers. Returns the folder to judge, '' for the in-game picker,
// or null when the launcher must open.
const PLAY_SWITCH = '--play';
function directPlay(argv, cfg) {
  if (!Array.isArray(argv) || !argv.includes(PLAY_SWITCH)) return null;
  if (typeof cfg?.arena2Path === 'string' && cfg.arena2Path) return cfg.arena2Path;
  if (cfg?.arena2InGame === true) return '';
  return null;
}

module.exports = {
  CHECK_TIMEOUT_MS, RECHECK_MS, RETRY_MS, retryDelay, NEWS_MAX, INSTALL_NOTICE_MS, INSTALL_GIVEUP_MS, DOWNLOAD_STALL_MS, DETECT_DEADLINE_MS, JUDGE_DEADLINE_MS,
  PICK_DEADLINE_MS, SOURCE_LABEL, PLAY_SWITCH, installAttemptFor, directPlay,
  initialState, reduce, nextStep, viewOf, canPlay, justUpdated, dateLabel, playerNotes, newsFrom, cachedNews, notArena2Detail,
  UPDATE_NAME_RE, updateOfName,
};
