import { mountEnhancedChunk } from './enhancedChunk.js';
import { registerOverlay } from './enhancedOverlays.js';
import { requestLook } from '../player/pointerLock.js';
import { BookReaderWindow } from './bookReader.js';
import { BookFile } from '../formats/bookFile.js';
import { getBookFileName } from '../items/books.js';
import { openPortBook } from '../items/portBooks.js';
import { setBookAuthor } from '../items/itemInfo.js';
import { openLocalizedBookFile } from './localizedBook.js';
import { openWrittenItem } from '../written/writtenBooks.js';   // WRITTEN WORLD: journals and players' books
import { tellBookRead } from '../items/bookRead.js';

export function createBookReaderWindow(bookFile) {
  const model = new BookReaderWindow(bookFile);
  if (typeof document !== 'undefined') return enhancedBookOverlay(model);
  return model;
}

export function makeOpenBookHook({ fetchBytes, showReader }) {
  return async (item, onFail) => {
    if (openWrittenItem(item, showReader, onFail, createBookReaderWindow)) return;   // WRITTEN WORLD
    const port = openPortBook(item?.message ?? -1);
    const name = port ? null : getBookFileName(item?.message ?? -1);
    if (!port && !name) { onFail?.(); return; }
    const localized = name ? openLocalizedBookFile(name) : null;
    if (localized) {
      setBookAuthor(item?.message, localized.author);
      showReader(createBookReaderWindow(localized));
      return;
    }
    try {
      let bookFile = port;
      // Wait one microtask so a port book opens after the pack's close, as a fetched file would.
      if (bookFile) await null;
      else { bookFile = new BookFile(); bookFile.load(await fetchBytes(name), name); }
      setBookAuthor(item?.message, bookFile.author);
      showReader(createBookReaderWindow(bookFile));
      tellBookRead(item);
    } catch (e) {
      console.warn(`[book] ${name ?? item?.message} failed to open:`, e?.message ?? e);
      onFail?.();
    }
  };
}

function enhancedBookOverlay(model) {
  let el = null;
  let view = null;
  let torn = false;
  let mounted = false;
  let hostCanvas = null;
  let unregister = () => {};
  const teardown = () => {
    if (torn) return;
    torn = true;
    unregister();
    try { view?.destroy?.(); } catch { }
    try { el?.remove(); } catch { }
    el = null; view = null;
  };
  const relock = () => { if (hostCanvas) requestLook(hostCanvas); };
  const exit = () => {
    if (torn) return;
    if (view) view.key('Escape');
    else { if (!model.done) model.input('Escape'); relock(); teardown(); }
  };
  const mount = () => {
    if (mounted || torn) return;
    mounted = true;
    el = document.createElement('canvas');
    el.id = 'enhanced-book';
    el.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;z-index:14;image-rendering:pixelated;touch-action:none';
    document.body.append(el);
    unregister = registerOverlay(exit);
    mountEnhancedChunk({
      load: () => import('./enhancedBook.js'),
      mount: ({ mountEnhancedBook }) => { view = mountEnhancedBook(el, { model, onExit: teardown, relock }); },
      alive: () => !torn, host: el, onDismiss: exit, label: 'book',
    });
  };
  return {
    isChoiceWindow: true,
    get done() { return torn; },
    input(code) {
      if (torn) return;
      if (view) view.key(code);
      else if (code === 'Escape' || code === 'Enter' || code === 'KeyE') exit();
    },
    click() { return true; },
    wheel() { },
    hover() { },
    tick() { },
    draw(renderer, canvas) {
      hostCanvas = canvas ?? hostCanvas;
      if (!mounted) mount();
      view?.frame?.();
    },
    close: exit,
    dispose: teardown,
    destroy: teardown,
  };
}
