export const PACK_KIND = Object.freeze({
  TABLE: 'table', QUEST: 'quest', BOOK: 'book', NAMEGEN: 'nameGen', TEXT_TABLE: 'textTable', FONT: 'font', FONT_CHARS: 'fontChars',
});
export const TEXT_KINDS = new Set([PACK_KIND.TABLE, PACK_KIND.QUEST, PACK_KIND.BOOK, PACK_KIND.NAMEGEN, PACK_KIND.TEXT_TABLE, PACK_KIND.FONT_CHARS]);

export function classifyPackFile(path) {
  const parts = String(path ?? '').replace(/\\/g, '/').split('/').filter(Boolean);
  let at = -1;
  for (let i = parts.length - 2; i >= 0; i--) {
    const seg = parts[i].toLowerCase();
    if (seg === 'text' || seg === 'fonts') { at = i; break; }
  }
  if (at < 0) return null;
  const folder = parts[at].toLowerCase();
  const rest = parts.slice(at + 1);
  const file = rest[rest.length - 1];
  let m;
  if (folder === 'fonts') {
    if (rest.length !== 1) return null;
    if ((m = /^(FONT000[0-4])-SDF\.(ttf|otf)$/i.exec(file))) return { kind: PACK_KIND.FONT, name: m[1].toUpperCase() };
    if ((m = /^(FONT000[0-4])-SDF\.txt$/i.exec(file))) return { kind: PACK_KIND.FONT_CHARS, name: m[1].toUpperCase() };
    return null;
  }
  if (rest.length === 2) {
    const sub = rest[0].toLowerCase();
    if (sub === 'quests' && (m = /^(.+)-LOC\.txt$/i.exec(file))) return { kind: PACK_KIND.QUEST, name: m[1].toUpperCase() };
    if (sub === 'books' && (m = /^(.+)-LOC\.txt$/i.exec(file))) return { kind: PACK_KIND.BOOK, name: m[1].toUpperCase() };
    return null;
  }
  if (rest.length !== 1) return null;
  if ((m = /^([A-Za-z0-9_]+)\.csv$/i.exec(file))) return { kind: PACK_KIND.TABLE, name: m[1] };
  if (/^NameGen\.txt$/i.test(file)) return { kind: PACK_KIND.NAMEGEN, name: 'NameGen' };
  if ((m = /^([A-Za-z0-9_]+)\.txt$/i.exec(file))) return { kind: PACK_KIND.TEXT_TABLE, name: m[1] };
  return null;
}

export function packContents(paths) {
  const files = new Map();
  for (const path of paths ?? []) {
    const c = classifyPackFile(path);
    if (c) files.set(`${c.kind}:${c.name}`, { ...c, path });
  }
  const counts = Object.fromEntries(Object.values(PACK_KIND).map((k) => [k, 0]));
  for (const f of files.values()) counts[f.kind]++;
  return { files: [...files.values()], counts };
}

export const isTranslationPack = (counts) => !!counts && counts.table + counts.quest + counts.book > 0;

export function packNameOf(paths, fallback = 'Translation pack') {
  for (const path of paths ?? []) {
    const parts = String(path).replace(/\\/g, '/').split('/').filter(Boolean);
    const at = parts.findIndex((p, i) => i < parts.length - 1 && /^(text|fonts)$/i.test(p));
    if (at > 0 && !/^streamingassets$/i.test(parts[at - 1])) return parts[at - 1];
    if (at > 1 && /^streamingassets$/i.test(parts[at - 1])) return parts[at - 2];
  }
  return fallback;
}
