// @ts-check
// Leaving keeps the standing and drops only the rank and the membership; no expulsion squad is sent.

import { t } from '../ui/textManager.js';
import { leaveGuild, membershipOf } from './guilds.js';

export const LEAVE_ROW = 'Leave Guild';
export const LEAVE_KEY = 'KeyQ';

/**
 * @param {any} memberships
 * @param {any} guild
 * @param {string} name
 */
export function leaveGuildBox(memberships, guild, name) {
  if (!guild || !membershipOf(memberships, guild)) return null;
  const row = (/** @type {string} */ text) => ({ text, center: true });
  return {
    rows: [
      row(t('guild.leave.ask1', 'Are you sure you wish to leave {guild}?', { guild: name })),
      row(t('guild.leave.ask2', 'You keep your standing, but lose your rank and our services.')),
    ],
    buttons: 'YesNo',
    closesWindow: false,
    onYes: () => {
      leaveGuild(memberships, guild);
      return {
        rows: [row(t('guild.leave.done', 'You have left {guild}. Our door is open, should you return.', { guild: name }))],
        closesWindow: true,
      };
    },
  };
}
