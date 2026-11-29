import { UP_Y } from '../world/mat4.js';
import { StartWindow, loadStartArt } from '../ui/startWindow.js';
import { TitleScreen, loadTitleArt } from '../ui/titleScreen.js';
import { LoadClassicWindow, LOAD_CLASSIC_IMG } from '../ui/loadClassicWindow.js';
import { fetchBytes } from './shared.js';
import { readZipEntries, droppedEntries, walkDroppedEntries } from './dataSource.js';
import { music } from '../audio/music.js';
import { mostRecentRestorable } from '../saves/saveSlots.js';
import { SaveGames, SAVENAME_TXT, MAPSAVE_FILENAME, RUMOR_FILENAME, BIO_FILENAME } from '../formats/saveGames.js';
import { SAVETREE_FILENAME } from '../formats/saveTreeFile.js';
import { SAVE_IMAGE_FILENAME } from '../formats/saveImageFile.js';
import { SAVEVARS_FILENAME } from '../formats/saveVarsFile.js';
import { setPendingClassicSave } from '../saves/classicSave.js';
import { DFPalette } from '../formats/dfPalette.js';
import { FntFile } from '../formats/fntFile.js';
import { loadImg, nativeMetrics, pointToNative } from '../ui/nativePanel.js';
import { makeFont } from '../ui/text.js';
import { bitmapToColor32 } from '../formats/color32Order.js';
import { SaveWindow } from '../ui/saveWindow.js';
import { t, localizedText } from '../ui/textManager.js';

const TITLE_SONGS = ['5STRONG.HMI', '03.HMI'];

async function startTitleMusic() {
  await music.ensure(fetchBytes);
  const name = TITLE_SONGS.find((n) => (music.archive?.getSongIndex(n) ?? -1) >= 0);
  if (name) music.playSong(name);
  else if (music.enabled) console.warn('[menu] no title song in MIDI.BSA (tried ' + TITLE_SONGS.join(', ') + ')');
}

export async function runMenu(canvas, renderer, status) {
  startTitleMusic();
  await runTitle(canvas, renderer, status);
  status(t('menu.classic.status.mainMenu', 'main menu'));
  let art = null;
  try {
    art = await loadStartArt({ renderer, fetchBytes });
  } catch (e) {
    console.warn('[menu] PICK03I0.IMG unavailable - the menu draws bare:', e?.message ?? e);
  }
  const win = new StartWindow(art);

  return new Promise((resolve) => {
    let done = false;
    let suspended = false;
    const onPointerDown = async (e) => {
      if (done || suspended) return;
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left) * (canvas.width / r.width);
      const py = (e.clientY - r.top) * (canvas.height / r.height);
      const action = win.click(canvas, px, py);
      if (!action) return;
      if (action === 'load') {
        suspended = true;
        const picked = hasSavedGame()
          ? await runSaveLoadWindow(canvas, renderer, status)
          : 'classic';
        let resolved = null;
        if (picked === 'classic') {
          resolved = (await runClassicLoad(canvas, renderer, status)) ? 'classicload' : null;
        } else if (picked != null) {
          _pickedLoadKey = picked;
          resolved = 'load';
        }
        suspended = false;
        if (!resolved) { status(t('menu.classic.status.mainMenu', 'main menu')); return; }
        done = true;
        canvas.removeEventListener('pointerdown', onPointerDown);
        resolve(resolved);
        return;
      }
      if (action === 'exit') {
        // The exit button is painted into PICK03I0, so it stays drawn and says a browser has nothing to quit.
        status(t('menu.classic.status.noExit', 'exit is not available in a browser'));
        console.log('[menu] Exit: no application to quit in a browser (Ledger A)');
        return;
      }
      done = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      resolve(action);
    };
    canvas.addEventListener('pointerdown', onPointerDown);

    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const LIGHT = UP_Y;
    const frame = () => {
      if (!suspended) {
        renderer.beginFrame(IDENTITY, IDENTITY, LIGHT);
        win.draw(renderer, canvas);
      }
      if (!done) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

// True only when this build can restore the most recent save, not merely when a save exists.
export const hasSavedGame = () => !!mostRecentRestorable();

export async function runTitle(canvas, renderer, status) {
  const art = await loadTitleArt({
    renderer,
    fetchBytes,
    // The logo is a high-resolution banner at a non-integer scale, so it samples smooth; NEAREST would alias it.
    uploadLogo: (pixels) => renderer.uploadTexture('ui', 'logo', pixels, { smooth: true }),
  });
  if (!art) return false;
  status(t('menu.classic.status.title', 'title'));
  const title = new TitleScreen(art);

  const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const LIGHT = UP_Y;
  await new Promise((resolve) => {
    const finish = () => {
      if (title.done) return;
      title.done = true;
      canvas.removeEventListener('pointerdown', finish);
      removeEventListener('keydown', finish);
      resolve();
    };
    canvas.addEventListener('pointerdown', finish);
    addEventListener('keydown', finish);
    const frame = () => {
      renderer.beginFrame(IDENTITY, IDENTITY, LIGHT);
      title.draw(renderer, canvas);
      if (!title.done) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  return true;
}

// The seven files a classic save folder carries, by their uppercase names, as SaveGames' own set.
const CLASSIC_SAVE_FILES = new Set([
  SAVETREE_FILENAME, SAVEVARS_FILENAME, SAVE_IMAGE_FILENAME,
  SAVENAME_TXT, MAPSAVE_FILENAME, RUMOR_FILENAME, BIO_FILENAME,
]);

function classicSaveSlot(path) {
  const m = String(path).toUpperCase().match(/(?:^|\/)SAVE([0-5])\/([^/]+)$/);
  return m && CLASSIC_SAVE_FILES.has(m[2]) ? { index: Number(m[1]), name: m[2] } : null;
}

export function collectClassicSaveFiles(files) {
  const saves = {};
  for (const f of files) {
    const slot = classicSaveSlot(f.webkitRelativePath || f.name);
    if (!slot) continue;
    (saves[slot.index] ??= {})[slot.name] = f;
  }
  return saves;
}

export async function classicSaveFilesFromZip(file) {
  const entries = await readZipEntries(file, { pick: (names) => names.filter((n) => classicSaveSlot(n) != null) });
  return entries.map(({ name, data }) => ({ webkitRelativePath: name, arrayBuffer: async () => data }));
}

function pickClassicSaveFiles() {
  return new Promise((resolve) => {
    const ui = document.createElement('div');
    ui.style.cssText = 'position:fixed;inset:0;background:#111;color:#ddd;font:14px monospace;display:flex;align-items:center;justify-content:center;z-index:10';
    ui.innerHTML = `
      <div style="max-width:460px;text-align:center;border:1px solid #444;padding:24px">
        <h2 style="margin-top:0">${t('menu.classicLoad.title', 'Load Classic Save')}</h2>
        <p>${t('menu.classicLoad.pick', 'Select your classic {game} folder (the one with SAVE0-SAVE5 next to ARENA2), or drop it here. Your saves are read for this load only and are not stored.', { game: '<b>Daggerfall</b>' })}</p>
        <input type="file" id="picksaves" webkitdirectory multiple style="margin:8px">
        <p style="margin:4px 0">${t('menu.classicLoad.phone', 'On a phone, select a {zip} of your Daggerfall folder or a SAVE# folder instead.', { zip: '<b>.zip</b>' })}</p>
        <input type="file" id="picksaveszip" accept=".zip,application/zip" style="margin:8px">
        <p><button id="cancelsaves" style="font:inherit;padding:4px 12px">${localizedText('cancel', 'Cancel')}</button></p>
        <p id="savemsg" style="color:#8a8"></p>
      </div>`;
    document.body.appendChild(ui);
    const msg = ui.querySelector('#savemsg');
    const finish = (result) => { ui.remove(); resolve(result); };

    const ingest = async (files) => {
      const saves = collectClassicSaveFiles(files);
      const indexes = Object.keys(saves);
      if (!indexes.length) { msg.textContent = t('menu.classicLoad.noFolders', 'no SAVE0-SAVE5 folders in that selection'); return; }
      msg.textContent = t('menu.classicLoad.reading', '{n, plural, one {Reading # save slot...} other {Reading # save slots...}}', { n: indexes.length });
      for (const files2 of Object.values(saves)) {
        for (const [name, file] of Object.entries(files2)) {
          files2[name] = new Uint8Array(await file.arrayBuffer());
        }
      }
      finish(saves);
    };

    ui.querySelector('#picksaves').addEventListener('change', (e) => ingest([...e.target.files]));
    ui.querySelector('#picksaveszip').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      msg.textContent = t('menu.classicLoad.unpacking', 'unpacking {file}...', { file: f.name });
      try { await ingest(await classicSaveFilesFromZip(f)); }
      catch (err) { msg.textContent = t('menu.classicLoad.zipFailed', 'zip failed: {error}', { error: err.message }); }
    });
    ui.querySelector('#cancelsaves').addEventListener('click', () => finish(null));
    ui.addEventListener('dragover', (e) => e.preventDefault());
    ui.addEventListener('drop', async (e) => {
      e.preventDefault();
      // Dropped items are read before the first await.
      const roots = droppedEntries(e.dataTransfer);
      const files = [];
      // Directory entries carry no webkitRelativePath, so the walk's path stands in and the SAVE# segment survives.
      try {
        await walkDroppedEntries(roots, async (f, path) => {
          if (/\.zip$/i.test(f.name)) { files.push(...await classicSaveFilesFromZip(f)); return; }
          files.push({ webkitRelativePath: path, arrayBuffer: () => f.arrayBuffer() });
        });
      } catch (err) {
        msg.textContent = t('menu.classicLoad.dropFailed', 'drop failed: {error}', { error: err?.message ?? err });
        return;
      }
      ingest(files);
    });
  });
}

export async function runClassicLoad(canvas, renderer, status) {
  status(t('menu.classic.status.classicSaves', 'classic saves'));
  const saves = await pickClassicSaveFiles();
  if (!saves) return false;

  const saveGames = new SaveGames();
  if (!saveGames.openSavesPath(saves)) {
    status(t('menu.classic.status.noSaves', 'no classic saves in that selection'));
    return false;
  }

  let palette = null;
  let artPalBytes = null;
  try {
    artPalBytes = await fetchBytes('ART_PAL.COL');
    palette = new DFPalette();
    palette.load(artPalBytes, 'ART_PAL.COL');
  } catch { palette = null; }
  const art = { bg: null, font: null };
  try { art.bg = await loadImg({ renderer, fetchBytes, palette: palette ?? new DFPalette() }, LOAD_CLASSIC_IMG); }
  catch (e) { console.warn('[menu] LOAD00I0.IMG unavailable - the classic list draws bare:', e?.message ?? e); }
  try { art.font = makeFont(renderer, new FntFile().load(await fetchBytes('FONT0003.FNT')), 'FONT0003'); }
  catch (e) { console.warn('[menu] FONT0003.FNT unavailable - save names go unlabelled:', e?.message ?? e); }

  const slots = new Array(6).fill(null);
  for (let i = 0; i < 6; i++) {
    if (!saveGames.hasSave(i)) continue;
    try {
      saveGames.lazyOpenSave(i, artPalBytes);
      let tex = null;
      const bmp = saveGames.saveImage?.getDFBitmap();
      if (palette && bmp?.data?.length) {
        tex = renderer.uploadTexture('img', `CLASSICSAVE${i}`, bitmapToColor32(bmp, palette, -1));
      }
      slots[i] = { name: saveGames.saveName, tex };
    } catch (e) {
      console.warn(`[menu] could not lazy open save index ${i}.`, e?.message ?? e);
    }
  }
  if (!slots.some(Boolean)) {
    status(t('menu.classic.status.noReadable', 'no readable classic saves'));
    return false;
  }

  status(t('menu.classic.status.loadClassic', 'load classic game'));
  const win = new LoadClassicWindow(art, slots);
  const picked = await new Promise((resolve) => {
    const onPointerDown = (e) => {
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left) * (canvas.width / r.width);
      const py = (e.clientY - r.top) * (canvas.height / r.height);
      const action = win.click(canvas, px, py, e.detail >= 2);
      if (!action) return;
      if (action.action === 'select') return;
      win.done = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      resolve(action.action === 'load' ? action.index : null);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const LIGHT = UP_Y;
    const frame = () => {
      renderer.beginFrame(IDENTITY, IDENTITY, LIGHT);
      win.draw(renderer, canvas);
      if (!win.done) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  if (picked == null) return false;

  try {
    saveGames.openSave(picked, artPalBytes);
  } catch (e) {
    console.warn(`[menu] could not open classic save index ${picked}.`, e?.message ?? e);
    status(t('menu.classic.status.openFailed', 'could not open that classic save'));
    return false;
  }
  setPendingClassicSave(saveGames);
  return true;
}

let _pickedLoadKey = null;
export function takePickedLoadKey() {
  const k = _pickedLoadKey;
  _pickedLoadKey = null;
  return k;
}

export async function runSaveLoadWindow(canvas, renderer, status) {
  status(t('menu.classic.status.loadGame', 'load game'));
  let font = null;
  try { font = makeFont(renderer, new FntFile().load(await fetchBytes('FONT0003.FNT')), 'FONT0003'); }
  catch (e) { console.warn('[menu] FONT0003.FNT unavailable - the save list draws bare:', e?.message ?? e); }

  return new Promise((resolve) => {
    const win = new SaveWindow('load', {
      loadKey: (key) => { finish(key); },
      onSwitchClassic: () => { finish('classic'); },
      onBack: () => { finish(null); },
    }, { displayMostRecentChar: true });
    const finish = (result) => {
      if (win.done && result === undefined) return;
      win.done = true;
      canvas.removeEventListener('pointerdown', onPointerDown);
      removeEventListener('keydown', onKeyDown);
      resolve(result);
    };
    const onPointerDown = (e) => {
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left) * (canvas.width / r.width);
      const py = (e.clientY - r.top) * (canvas.height / r.height);
      const m = nativeMetrics(canvas);
      const pt = pointToNative(m, px, py);
      if (pt) win.click(pt[0], pt[1]);
    };
    const onKeyDown = (e) => {
      win.input(e.code, e);
      e.preventDefault();
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    addEventListener('keydown', onKeyDown);
    const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const LIGHT = UP_Y;
    const frame = () => {
      if (!win.done && font) {
        renderer.beginFrame(IDENTITY, IDENTITY, LIGHT);
        win.draw(renderer, canvas, font);
      }
      if (!win.done) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    if (!font) finish(null);
  });
}
