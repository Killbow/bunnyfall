// @ts-check
// BUNNYFALL RP-ROLLS: /help's lines for /check, /contest and /fortune (net/chatCommands.js HELP_LINES reads them).
import { t } from '../../ui/textManager.js';

export const RP_ROLL_HELP_LINES = Object.freeze([
  () => t('rp.help.check', '/check <skill or attribute> [+/-mod]: roll d100 against your current value, shown to those nearby (1-5 always succeeds, 96-100 always fails)'),
  () => t('rp.help.contest', '/contest <player> <skill> [their skill]: an opposed roll with someone nearby, if they accept (/contest accept or /contest decline)'),
  () => t('rp.help.fortune', "/fortune: today's cards from a temple priest or tavern keeper (/fortune share tells those nearby)"),
]);
