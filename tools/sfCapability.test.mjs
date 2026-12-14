// Storyforge project permissions (src/net/storyforge/sfCapabilityLaw.js): least privilege, no escalation, no staff
// powers implied, and only the owner hands a project on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SF_CAPS, SF_MEMBERS_MAX, capsOf, may, grantRefusal, transferRefusal, removeRefusal } from '../src/net/storyforge/sfCapabilityLaw.js';

const project = () => ({
  owner: 'own',
  members: {
    ed: { role: 'editor' },
    dir: { role: 'director' },
    mgr: { role: 'manager' },
    odd: { caps: ['view', 'staff', 'admin', 'test'] },
    bad: { role: 'toString' },
  },
});

test('the owner holds every capability; members hold their role\'s; strangers hold none', () => {
  const p = project();
  assert.deepEqual([...capsOf(p, 'own')].sort(), [...SF_CAPS].sort());
  assert.deepEqual([...capsOf(p, 'ed')].sort(), ['edit', 'test', 'view']);
  assert.ok(may(p, 'dir', 'direct'));
  assert.ok(!may(p, 'dir', 'edit'));
  assert.ok(!may(p, 'ed', 'publish'));
  assert.equal(capsOf(p, 'stranger').size, 0);
  assert.equal(capsOf(p, '').size, 0);
  assert.equal(capsOf(null, 'own').size, 0);
});

test('capabilities outside the project list are ignored, whatever a stored row says', () => {
  const p = project();
  assert.deepEqual([...capsOf(p, 'odd')].sort(), ['test', 'view']);
  assert.ok(!may(p, 'odd', 'staff'));
  assert.ok(!may(p, 'odd', 'admin'));
  assert.equal(capsOf(p, 'bad').size, 0, 'a prototype name is not a role');
  assert.equal(capsOf({ owner: 'own', members: {} }, '__proto__').size, 0);
});

test('granting needs the members capability and never passes on more than the granter holds', () => {
  const p = project();
  assert.equal(grantRefusal(p, 'own', 'new', ['view', 'edit']), null);
  assert.equal(grantRefusal(p, 'ed', 'new', ['view']), 'not-allowed');
  assert.equal(grantRefusal(p, 'mgr', 'new', ['view', 'publish']), null);
  assert.equal(grantRefusal(p, 'mgr', 'own', ['view']), 'not-allowed', 'the owner cannot be regranted');
  assert.equal(grantRefusal(p, 'mgr', 'mgr', ['view']), 'not-allowed', 'no granting to oneself');
  assert.equal(grantRefusal(p, 'own', 'new', ['view', 'staff']), 'unknown-capability');
  const limited = { owner: 'own', members: { half: { caps: ['view', 'members'] } } };
  assert.equal(grantRefusal(limited, 'half', 'new', ['view', 'edit']), 'escalation');
  assert.equal(grantRefusal(limited, 'half', 'new', ['view']), null);
});

test('a full project takes no new members, but existing ones can still be changed', () => {
  const members = Object.fromEntries(Array.from({ length: SF_MEMBERS_MAX }, (_, i) => [`m${i}`, { role: 'tester' }]));
  const p = { owner: 'own', members };
  assert.equal(grantRefusal(p, 'own', 'one-more', ['view']), 'full');
  assert.equal(grantRefusal(p, 'own', 'm0', ['view', 'edit']), null);
});

test('only the owner transfers, and only to a member', () => {
  const p = project();
  assert.equal(transferRefusal(p, 'own', 'ed'), null);
  assert.equal(transferRefusal(p, 'mgr', 'ed'), 'not-allowed');
  assert.equal(transferRefusal(p, 'own', 'stranger'), 'not-member');
  assert.equal(transferRefusal(p, 'own', 'own'), 'not-member');
});

test('members may leave; removal needs members and every capability the removed member holds', () => {
  const p = project();
  assert.equal(removeRefusal(p, 'ed', 'ed'), null);
  assert.equal(removeRefusal(p, 'mgr', 'ed'), null);
  assert.equal(removeRefusal(p, 'ed', 'dir'), 'not-allowed');
  assert.equal(removeRefusal(p, 'mgr', 'own'), 'not-allowed');
  const limited = { owner: 'own', members: { half: { caps: ['view', 'members'] }, ed: { role: 'editor' } } };
  assert.equal(removeRefusal(limited, 'half', 'ed'), 'escalation');
});
