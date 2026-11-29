import { STUDIO_SETS, studioSlots } from '../systems/studioArt/studioSlots.js';
import { studioEntries, studioUrl, STUDIO_INDEX } from '../systems/studioArt/studioArt.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text, kids = []) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  for (const k of kids) e.append(k);
  return e;
};

async function studioByKey() {
  try {
    const r = await fetch(studioUrl(STUDIO_INDEX), { cache: 'no-store' });
    return r.ok ? new Map(studioEntries((await r.json()).files).map((e) => [e.key, e])) : new Map();
  } catch { return new Map(); }
}

function canvasOf(p) {
  const c = document.createElement('canvas');
  c.width = p.width; c.height = p.height;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.data), p.width, p.height), 0, 0);
  const k = Math.max(1, Math.floor(136 / Math.max(p.width, p.height)));
  c.style.width = `${p.width * k}px`; c.style.height = `${p.height * k}px`;
  return c;
}

function save(canvas, name) {
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

const cells = [];
async function draw() {
  const own = await studioByKey();
  const root = $('sets');
  let n = 0;
  for (const set of STUDIO_SETS) {
    const slots = studioSlots(set);
    const grid = el('div', 'grid');
    const section = el('section', 'set', null, [
      el('h2', null, `${set.title} - archive ${set.archive}`),
      el('p', 'hint', `${slots.length} pictures.`),
      grid,
    ]);
    root.append(section);
    for (const s of slots) {
      const painted = canvasOf(await s.picture());
      const by = own.get(s.key);
      const pics = el('div', 'pics');
      if (by) { const img = el('img'); img.src = studioUrl(by.path); img.alt = by.path; pics.append(img); }
      pics.append(painted);
      const button = el('button', null, 'template');
      button.title = s.fileName;
      button.addEventListener('click', () => save(painted, s.fileName));
      const cell = el('div', by ? 'cell own' : 'cell', null, [pics, el('div', 'n', s.name), el('div', 'k', `${s.key} - ${painted.width} x ${painted.height}${s.cutout ? ' - glass' : ''}`), ...(by ? [el('div', 'by', by.path)] : []), button]);
      cells.push({ cell, section, text: `${s.name} ${s.key} ${set.title} ${by?.path ?? ''}`.toLowerCase(), own: !!by });
      grid.append(cell);
      own.delete(s.key);
      n++;
    }
  }
  if (own.size) {
    const grid = el('div', 'grid');
    root.append(el('section', 'set', null, [el('h2', null, "Daggerfall's own textures the studio replaces"), grid]));
    for (const e of own.values()) {
      const img = el('img'); img.src = studioUrl(e.path); img.alt = e.path;
      const cell = el('div', 'cell own', null, [el('div', 'pics', null, [img]), el('div', 'k', e.key), el('div', 'by', e.path)]);
      cells.push({ cell, section: grid.parentElement, text: `${e.key} ${e.path}`.toLowerCase(), own: true });
      grid.append(cell);
    }
  }
  $('status').textContent = `${n} slots, ${cells.filter((c) => c.own).length} with a studio picture`;
}

function filter() {
  const q = $('find').value.trim().toLowerCase(), mine = $('mine').checked;
  const shown = new Set();
  for (const c of cells) {
    const on = (!q || c.text.includes(q)) && (!mine || c.own);
    c.cell.classList.toggle('hidden', !on);
    if (on) shown.add(c.section);
  }
  for (const s of document.querySelectorAll('section.set')) s.classList.toggle('hidden', !shown.has(s));
}
// A module the test suite imports has no document, but its body still runs.
if (globalThis.document) {
  $('find').addEventListener('input', filter);
  $('mine').addEventListener('change', filter);
  draw().catch((e) => { $('status').textContent = `the studio would not draw: ${e?.message ?? e}`; });
}
