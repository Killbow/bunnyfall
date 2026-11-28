// Game versions on disk: a version is staged, made whole by writing index.json last, then played on trial.
// A version folder without index.json is never read and is swept.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { GAME_CHANNEL, GAME_ENTRY, GameChannelError, sha256, readSeed, planUpdate, planRanges, checkRangeAnswer, decodeFile, isSafeGamePath } = require('./gameChannel.cjs');
const { isNewerRelease } = require('./updateCheck.cjs');

const FAILED_KEEP = 20;
const FETCH_CONCURRENCY = 4;

const newer = (a, b) => isNewerRelease(b, `app-v${a}`);

function writeDurable(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.~${process.pid}`;
  const fd = fs.openSync(tmp, 'w');
  try { fs.writeSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, file);
}
const writeJson = (file, obj) => writeDurable(file, Buffer.from(JSON.stringify(obj)));

const freshState = (seedVersion) => ({ channel: GAME_CHANNEL, seed: seedVersion, current: null, previous: null, trial: false, tries: 0, ready: null, failed: [] });

function openGameStore({ root, seed, dist }) {
  const seedFiles = new Map(seed.files.map((f) => [f.path, f.sha256]));
  const STATE = path.join(root, 'state.json');
  const versionDir = (v) => path.join(root, `v${v}`);
  const staging = new Set();
  let state;
  let index = null;

  const save = () => writeJson(STATE, state);
  function sweep(keep) {
    let names = [];
    try { names = fs.readdirSync(root); } catch { return; }
    const kept = new Set([...keep, ...staging].filter(Boolean).map((v) => `v${v}`));
    for (const n of names) if (n.startsWith('v') && !kept.has(n)) fs.rmSync(path.join(root, n), { recursive: true, force: true });
  }

  function readIndex(v) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(versionDir(v), 'index.json'), 'utf8'));
      if (j?.channel !== GAME_CHANNEL || j.version !== v || !Array.isArray(j.files)) return null;
      const byPath = new Map();
      for (const f of j.files) {
        if (!isSafeGamePath(f?.path) || typeof f.sha256 !== 'string' || !Number.isSafeInteger(f.size)) return null;
        if (f.own) {
          if (fs.statSync(path.join(versionDir(v), 'files', f.path)).size !== f.size) return null;
        } else if (seedFiles.get(f.path) !== f.sha256) return null;
        byPath.set(f.path, { sha256: f.sha256, size: f.size, own: !!f.own });
      }
      return byPath.has(GAME_ENTRY) ? { version: v, byPath } : null;
    } catch { return null; }
  }

  try {
    const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    state = { ...freshState(seed.version), ...s, failed: Array.isArray(s?.failed) ? s.failed.filter((v) => typeof v === 'string') : [] };
  } catch { state = null; }
  if (!state || state.channel !== GAME_CHANNEL || state.seed !== seed.version) {
    state = freshState(seed.version);
    save();
  } else if (state.current) {
    index = newer(state.current, seed.version) ? readIndex(state.current) : null;
    if (!index) {
      const back = state.previous && newer(state.previous, seed.version) ? readIndex(state.previous) : null;
      state = { ...state, current: back ? state.previous : null, previous: null, trial: false, tries: 0 };
      index = back;
      save();
    }
  }
  sweep([state.current, state.previous, state.ready]);

  const store = {
    root,
    seed,

    version: () => index?.version ?? seed.version,
    active: () => !!index,
    ready: () => state.ready,
    hasFailed: (v) => state.failed.includes(v),
    failed: () => [...state.failed],
    state: () => ({ ...state, failed: [...state.failed] }),

    resolve(rel) {
      const e = index?.byPath.get(rel);
      if (!e) return null;
      return e.own ? path.join(versionDir(index.version), 'files', rel) : path.join(dist, rel);
    },

    planFor(manifest) {
      const own = new Map();
      if (index) for (const [p, e] of index.byPath) if (e.own) own.set(p, e.sha256);
      return planUpdate(manifest, { seed: seedFiles, own });
    },

    async stage(manifest, { fetchRange, onProgress = () => {}, concurrency = FETCH_CONCURRENCY }) {
      const v = manifest.version;
      if (index?.version === v || staging.has(v)) throw new GameChannelError('state', `v${v} is in use here`);
      const plan = store.planFor(manifest);
      const dir = versionDir(v);
      const into = (rel) => path.join(dir, 'files', rel);
      const own = new Set();
      let stop = false;
      staging.add(v);
      try {
        fs.rmSync(dir, { recursive: true, force: true });
        fs.mkdirSync(path.join(dir, 'files'), { recursive: true });
        const fetch = [...plan.fetch];
        for (const c of plan.carry) {
          const src = c.from.own ? path.join(versionDir(index.version), 'files', c.from.path) : path.join(dist, c.from.path);
          let bytes = null;
          try { bytes = fs.readFileSync(src); } catch { }
          if (!bytes || bytes.length !== c.size || sha256(bytes) !== c.sha256) { fetch.push(c); continue; }
          writeDurable(into(c.path), bytes);
          own.add(c.path);
        }
        const ranges = planRanges(fetch);
        const total = ranges.reduce((n, r) => n + r.end - r.start, 0);
        let transferred = 0, next = 0;
        onProgress({ transferred, total });
        const worker = async () => {
          while (!stop && next < ranges.length) {
            const r = ranges[next++];
            const answer = await fetchRange(r.start, r.end);
            if (stop) return;
            const bytes = checkRangeAnswer(answer, { start: r.start, end: r.end, size: manifest.pack.size });
            for (const e of r.entries) {
              writeDurable(into(e.path), decodeFile(e, bytes.subarray(e.offset - r.start, e.offset - r.start + e.length)));
              own.add(e.path);
            }
            transferred += r.end - r.start;
            onProgress({ transferred, total });
          }
        };
        const runs = await Promise.allSettled(Array.from({ length: Math.min(concurrency, ranges.length) },
          () => worker().catch((e) => { stop = true; throw e; })));
        const broke = runs.find((r) => r.status === 'rejected');
        if (broke) throw broke.reason;
        for (const e of fetch) if (e.length === 0 && !own.has(e.path)) { writeDurable(into(e.path), decodeFile(e, Buffer.alloc(0))); own.add(e.path); }
        // index.json lands last as the version's one atomic step, because a folder rename can fail on Windows.
        writeJson(path.join(dir, 'index.json'), {
          channel: GAME_CHANNEL,
          version: v,
          files: manifest.files.map((e) => ({ path: e.path, size: e.size, sha256: e.sha256, own: own.has(e.path) })),
        });
        if (!readIndex(v)) throw new GameChannelError('state', `v${v} did not read back whole`);
        return { version: v, bytes: total, files: own.size };
      } catch (e) {
        stop = true;
        fs.rmSync(dir, { recursive: true, force: true });
        throw e;
      } finally {
        staging.delete(v);
      }
    },

    activate(v) {
      const next = readIndex(v);
      if (!next) throw new GameChannelError('state', `v${v} is not staged here`);
      const replaced = state.current;
      let previous = replaced;
      if (state.trial && replaced && replaced !== v) {
        fs.rmSync(versionDir(replaced), { recursive: true, force: true });
        previous = state.previous;
      }
      state = { ...state, current: v, previous, trial: true, tries: 0, ready: state.ready === v ? null : state.ready };
      index = next;
      save();
    },

    markReady(v) {
      if (!readIndex(v)) throw new GameChannelError('state', `v${v} is not staged here`);
      const old = state.ready;
      state = { ...state, ready: v };
      save();
      if (old && old !== v && old !== state.current) fs.rmSync(versionDir(old), { recursive: true, force: true });
    },

    fail(v) {
      if (!v || state.failed.includes(v)) return;
      state = { ...state, failed: [...state.failed, v].slice(-FAILED_KEEP) };
      save();
    },

    startup() {
      const did = {};
      if (state.trial && state.tries >= 1) did.rolledBack = store.rollback();
      const r = state.ready;
      if (r) {
        if (newer(r, store.version()) && !state.failed.includes(r) && readIndex(r)) { store.activate(r); did.activated = r; } else {
          state = { ...state, ready: null };
          save();
          if (r !== state.current && r !== state.previous) fs.rmSync(versionDir(r), { recursive: true, force: true });
        }
      }
      return did;
    },

    bootStarting() {
      if (state.trial && state.tries === 0) { state = { ...state, tries: 1 }; save(); }
    },

    bootDone() {
      if (!state.trial) return false;
      state = { ...state, trial: false, tries: 0, previous: null };
      save();
      sweep([state.current, state.ready]);
      return true;
    },

    rollback() {
      const bad = state.current;
      if (!bad || !state.trial) return null;
      const back = state.previous ? readIndex(state.previous) : null;
      state = {
        ...state, current: back ? state.previous : null, previous: null, trial: false, tries: 0,
        failed: [...state.failed.filter((v) => v !== bad), bad].slice(-FAILED_KEEP),
      };
      index = back;
      save();
      fs.rmSync(versionDir(bad), { recursive: true, force: true });
      return bad;
    },
  };
  return store;
}

function loadSeed(file, appVersion) {
  try {
    const seed = readSeed(JSON.parse(fs.readFileSync(file, 'utf8')));
    return seed.version === appVersion ? seed : null;
  } catch { return null; }
}

module.exports = { openGameStore, loadSeed, FETCH_CONCURRENCY, FAILED_KEEP };
