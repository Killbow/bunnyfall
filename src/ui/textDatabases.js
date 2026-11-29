import { localeDocument } from './textManager.js';
import { PACK_KIND } from './translationPacks.js';
import { Table } from '../systems/quest/table.js';

export const TEXT_NOT_FOUND = '<TextError-NotFound>';
export const TEXT_COLUMN = 'text';

const _parsed = new Map();
function parseDatabase(name, text) {
  if (_parsed.has(text)) return _parsed.get(text);
  let table = null;
  try { table = new Table(text); } catch (err) {
    console.log(`TextManager unable to parse text database table ${name} with exception message ${err?.message ?? err}`);
  }
  if (_parsed.size >= 32) _parsed.clear();
  _parsed.set(text, table);
  return table;
}

export function textDatabase(name) {
  const text = localeDocument(PACK_KIND.TEXT_TABLE, name);
  return text == null ? null : parseDatabase(name, text);
}

export const hasDatabase = (name) => textDatabase(name) != null;

export function hasText(name, key) {
  const table = textDatabase(name);
  return !!table && table.hasColumn(TEXT_COLUMN) && table.hasValue(String(key));
}

export const getText = (name, key) => (hasText(name, key) ? textDatabase(name).getValue(TEXT_COLUMN, String(key)) : TEXT_NOT_FOUND);

export const databaseText = (name, key, en) => (hasText(name, key) ? getText(name, key) : en);

export const gameSettingsText = (key, en) => databaseText('GameSettings', key, en);
