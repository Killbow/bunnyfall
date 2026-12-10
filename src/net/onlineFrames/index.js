// @ts-check
// The online session's frame handlers by frame type, looked up by OnlineSession._frame.
import { welcomeFrame } from './welcome.js';
import { hostFrame, worldFrame, foesFrame, ownFrame, hitFrame, actFrame, joinFrame, leaveFrame, travFrame, poseFrame, errorFrame } from './roomWorld.js';
import { tradeFrame, castFrame, cardFrame, pageFrame, duelFrame, drefFrame, wedFrame, wildFrame, wrefFrame } from './peers.js';
import { arenaFrame, gateFrame, siegeFrame, raidFrame, sevFrame, serpentFrame, wdunFrame, riteFrame, starFrame, efFrame, sdFrame, mnFrame, ktFrame, egFrame, watchFrame, grantFrame, owFrame, parkFrame, parksFrame, parkYeetFrame, caravanFrame, cwFrame } from './cells.js';
import { renownFrame, guildFrame } from './standing.js';
import { chatFrame, chatTypingFrame } from './chat.js';
import { holdemFrame, iliacFrame, gambitFrame, rollFrame, bardFrame } from './tables.js';
import { redFrame, smsgFrame, restartFrame, eventFrame, homeFrame, dmFrame, frozenFrame, mutedFrame, lawFrame, leaseFrame } from './staff.js';
import { socialFrame, stpFrame, folFrame, rfFrame, hubFrame, nFrame, foundFrame, ldoFrame, cfgFrame } from './socialHub.js';
import { partyFrame, amapFrame, questFrame, qfFrame } from './party.js';
import { rprFrame } from '../../rp/rolls/rpRolls.js';   // BUNNYFALL RP-ROLLS
import { storyFrame } from './story.js';   // BUNNYFALL RP: the storyteller's word
import { bossFrame } from './boss.js';   // BUNNYFALL: the bestiary kit's hidden bosses

export const ONLINE_FRAME_HANDLERS = new Map([
  ['welcome', welcomeFrame],
  ['host', hostFrame],
  ['world', worldFrame],
  ['foes', foesFrame],
  ['own', ownFrame],
  ['hit', hitFrame],
  ['trade', tradeFrame],
  ['cast', castFrame],
  ['card', cardFrame],
  ['page', pageFrame],
  ['duel', duelFrame],
  ['dref', drefFrame],
  ['wed', wedFrame],
  ['wild', wildFrame],
  ['wref', wrefFrame],
  ['arena', arenaFrame],
  ['gate', gateFrame],
  ['siege', siegeFrame],
  ['raid', raidFrame],
  ['sev', sevFrame],
  ['serpent', serpentFrame],
  ['wdun', wdunFrame],
  ['rite', riteFrame],
  ['star', starFrame],
  ['ef', efFrame],
  ['bw', bossFrame],
  ['bk', bossFrame],
  ['sd', sdFrame],
  ['mn', mnFrame],
  ['kt', ktFrame],
  ['eg', egFrame],
  ['watch', watchFrame],
  ['grant', grantFrame],
  ['ow', owFrame],
  ['park', parkFrame],
  ['parks', parksFrame],
  ['parkYeet', parkYeetFrame],
  ['caravan', caravanFrame],
  ['cw', cwFrame],
  ['act', actFrame],
  ['join', joinFrame],
  ['leave', leaveFrame],
  ['trav', travFrame],
  ['renown', renownFrame],
  ['guild', guildFrame],
  ['pose', poseFrame],
  ['chat', chatFrame],
  ['chatTyping', chatTypingFrame],
  ['holdem', holdemFrame],
  ['iliac', iliacFrame],
  ['gambit', gambitFrame],
  ['roll', rollFrame],
  ['bard', bardFrame],
  ['red', redFrame],
  ['smsg', smsgFrame],
  ['restart', restartFrame],
  ['event', eventFrame],
  ['home', homeFrame],
  ['dm', dmFrame],
  ['story', storyFrame],
  ['frozen', frozenFrame],
  ['muted', mutedFrame],
  ['law', lawFrame],
  ['banned', lawFrame],
  ['slowed', lawFrame],
  ['lease', leaseFrame],
  ['social', socialFrame],
  ['stp', stpFrame],
  ['fol', folFrame],
  ['rf', rfFrame],
  ['hub', hubFrame],
  ['n', nFrame],
  ['found', foundFrame],
  ['ldo', ldoFrame],
  ['cfg', cfgFrame],
  ['party', partyFrame],
  ['amap', amapFrame],
  ['qf', qfFrame],
  ['quest', questFrame],
  ['error', errorFrame],
  ['rpr', rprFrame],   // BUNNYFALL RP-ROLLS: /check and /contest
]);
