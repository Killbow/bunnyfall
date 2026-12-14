// The chat opens on Local the first time and on the tab the player last picked after that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChatLog } from '../src/net/chat.js';
import { openOnLastTab, keepLastTab, lastTab, createTabCloser, LAST_PREF, CLOSED_PREF } from '../src/ui/chatTabs.js';
import { setPref } from '../src/ui/uiPrefs.js';

const fresh = () => { setPref(LAST_PREF, 'local'); setPref(CLOSED_PREF, []); };

test('a new player starts on Local, not World', () => {
  fresh();
  const log = new ChatLog();
  assert.equal(openOnLastTab(log), 'local');
});

test('the tab the player picked is opened next time', () => {
  fresh();
  keepLastTab('region');
  assert.equal(lastTab(), 'region');
  assert.equal(openOnLastTab(new ChatLog()), 'region');
});

test('a remembered tab that is not shown falls back to Local', () => {
  fresh();
  keepLastTab('party');
  assert.equal(openOnLastTab(new ChatLog()), 'local');
});

test('a closed Local falls back to the first tab shown', () => {
  fresh();
  setPref(CLOSED_PREF, ['local']);
  const log = new ChatLog();
  openOnLastTab(log);
  createTabCloser(log).sync();
  assert.equal(log.active, 'world');
  assert.equal(log.tab('local').shown, false);
});

test('junk in the pref is ignored', () => {
  fresh();
  setPref(LAST_PREF, 42);
  assert.equal(lastTab(), 'local');
  keepLastTab('x'.repeat(80));
  assert.equal(lastTab(), 'local');
});
