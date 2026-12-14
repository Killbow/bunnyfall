// The Company member cap (D-12): Companies are the social group, and hold up to 10 members.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';
import { answerInvite } from '../server-account/src/guilds.js';
import { GUILD_MEMBERS_MAX } from '../src/net/guildLaw.js';

test('a Company takes members up to 10 and refuses the next, in the same write that seats them', async () => {
  assert.equal(GUILD_MEMBERS_MAX, 10);
  const { db, sqlite } = d1Sqlite();
  const nowS = 1_000_000;
  const guild = 'g0123456789';
  sqlite.prepare("INSERT INTO guilds (id, name, name_key, tag, ranks, founded_at) VALUES (?, 'Cap Test', 'cap test', 'CAP', '[]', 1)").run(guild);
  for (let i = 0; i < 9; i++) {
    seedPlayer(sqlite, `p${i}`, `Seat${i}`);
    sqlite.prepare('INSERT INTO guild_members (player, char_id, guild_id, rank, name, joined_at) VALUES (?, ?, ?, ?, ?, 1)').run(`p${i}`, `char${i}`, guild, i ? 2 : 0, `Seat${i}`);
  }
  for (const id of ['tenth', 'eleventh']) {
    seedPlayer(sqlite, id, id);
    sqlite.prepare("INSERT INTO guild_invites (guild_id, player, by_name, at) VALUES (?, ?, 'Seat0', ?)").run(guild, id, nowS);
  }
  const ctx = { db, nowS, env: {} };
  const tenth = await answerInvite(ctx, { id: 'tenth', handle: 'tenth' }, { character: 'charTen', guild, accept: true });
  assert.equal(tenth.error, undefined, JSON.stringify(tenth));
  const eleventh = await answerInvite(ctx, { id: 'eleventh', handle: 'eleventh' }, { character: 'charEleven', guild, accept: true });
  assert.equal(eleventh.error, 'guild-full');
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM guild_members WHERE guild_id = ?').get(guild).n, 10);
});
