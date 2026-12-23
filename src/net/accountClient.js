// @ts-check
// The account service as the client sees it. The session secret travels only in the Authorization: Bearer header,
// never in a URL, and recovery codes are never written to storage here.

import { CAMPS_MAX, CAMP_CAP } from './campLaw.js';
import { selfAccountUrl } from './selfHost.js';
import { HANDLE_RE } from './handleShape.js';
import { SESSION_PASS_HEADER } from './sessionPassLaw.js';
import { AURAS, ICONS } from './identityToken.js';
import { NAME_MAX } from './wire.js';
import { RAIN_KEEP_DAYS, RAIN_CATCHES_PER_DAY } from './rainLaw.js';
import { LETTER_SUBJECT_MAX, LETTER_BODY_MAX, LETTER_LINES_MAX, LETTERS_SENT_MAX, LETTERS_PAIR_MAX } from './letterLaw.js';
import { banRangeText, bannedText } from './safety/safetyLaw.js';
import { muteRangeText } from './moderation.js';
import { GUESTBOOK_TEXT_MAX } from './guestbookLaw.js';
import { FEST_NAME_MAX, FEST_TEXT_MAX } from './playerFestivalLaw.js';
import { HOME_CAP, RENT_ROOMS_MAX, RENT_HELD_MAX, RENT_DAYS_MAX } from './homeLaw.js';
import { HOME_OWNERS_MAX } from '../homes/homeOwnerLaw.js';
import { DECOR_CAP, DECOR_YARD_CAP, DECOR_YARD_HIGH_WHY, DECOR_YARDS_TOWN_MAX } from './decorLaw.js';
import { MARKS_MAX, MARKS_MOVE_MAX, MARKS_FAUCETS } from './marksLaw.js';
import { NOTES_LIVE_MAX, NOTE_DAYS, NOTICE_DAYS_MAX } from './boardLaw.js';
import { SIGN_WHY, SIEGE_WHY, ROYAL_WHY, FEALTY_WHY, SELLSWORD_FEE_MAX } from './townSeatLaw.js';
import {
  DEEP_UNCONFIRMED_PER_DAY, STORES_MAX, WITHDRAW_MAX, COURT_WRITS_PER_DAY, RESPEC, HIGH_HIDES_PER_DAY,
} from './professionLaw.js';
import {
  GUILD_FOUND_RENOWN, GUILD_MEMBERS_MAX, GUILD_NAME_MIN, GUILD_NAME_MAX, GUILD_RANK_NAME_MAX, GUILD_MOVE_MAX,
  GUILD_RENAME_GOLD,
} from './guildLaw.js';
import { GUILD_VAULT_SLOTS, GUILD_VAULT_HALL_SLOTS } from './guildVaultLaw.js';
import { MARKET_PRICE_MAX, MARKET_UNITS_MAX, MARKET_LISTINGS_MAX, MARKET_ORDERS_MAX, AUCTION_BID_MAX } from './marketLaw.js';
import { GUILD_WRITS_MAX, GUILD_STORES_MAX, COMMISSIONS_MAX, COMMISSIONS_FOR_MAX, WRIT_POSTS_MAX, WRIT_OPS_MAX, GUILD_CONTRACTS_MAX, CONTRACT_PAY_MAX, CONTRACT_DEEDS_MAX } from './writLaw.js';
import { RENOWN_TRACKS_MAX } from './renown.js';
import { SERPENT_EMBERS } from './serpentHoardLaw.js';
import { HERALDRY_CHANGE_DRAKES } from './heraldryLaw.js';
import { t, localizedTable } from '../ui/textManager.js';
import { VENDOR_REFUSAL_WORDS } from './vendorLaw.js';
import { SEA_BOUNTY_MIN, SEA_BOUNTY_MAX } from './sea/seaBountyLaw.js';
import { busyRead, busyAnswer, busyWaitMs, retryAfterMs, BUSY_HOLD_MS } from './busyLaw.js';
import { ARENA_TEXT } from '../arena/arenaText.js';
import { cardById } from './iliacCards.js';
import { jittered } from './backoff.js';
import { tradeHeldSaid } from './realmTradeLaw.js';
import { SKIN_WORDS } from './skinLaw.js';
import { MINT_VERSION } from './productRecord.js';

export const DEFAULT_ACCOUNT_SERVICE = selfAccountUrl();

// Restated from the service's bounds (PASSWORD_MIN and PASSWORD_MAX in password.js, HANDLE_RE in handleShape.js)
// for field caps only.
export const PASSWORD_MIN_LEN = 8;
export const PASSWORD_MAX_LEN = 200;
export const HANDLE_MAX_LEN = 24;

// These keys are deliberately not the online hub's pair (dagger.online.account and dagger.online.accountSecret):
// two credentials under one key signs a player out of both.
export const SESSION_KEY = 'dagger.account.session';
export const SERVICE_KEY = 'dagger.account.service';

// Each sentence is a getter, so it reads the language when it is said, not at module load.
// bad-login is vague on purpose: naming an unknown handle or a wrong password allows account
// enumeration.
const readEach = (table) => Object.fromEntries(Object.keys(table).map((k) => [k, () => table[k]]));
const REFUSAL_WORDS = {
  ...readEach(SKIN_WORDS),
  'handle-shape': () => t('account.refusal.handleShape', 'A username must be a single word of 3 to {max} characters, start with a letter, and contain no spaces.', { max: HANDLE_MAX_LEN }),
  'handle-refused': () => t('account.refusal.handleRefused', 'That username is not allowed. Pick another.'),
  'handle-email': () => t('account.refusal.handleEmail', 'A username cannot be an email address, because other players see it. Pick another name.'),
  'handle-taken': () => t('account.refusal.handleTaken', 'Somebody already has that username. Pick another.'),
  'password-shape': () => t('account.refusal.passwordShape', 'That password cannot be used. Choose another.'),
  'password-short': () => t('account.refusal.passwordShort', 'A password must be at least {min} characters.', { min: PASSWORD_MIN_LEN }),
  'password-long': () => t('account.refusal.passwordLong', 'A password must be at most {max} characters.', { max: PASSWORD_MAX_LEN }),
  'already-registered': () => t('account.refusal.alreadyRegistered', 'This account already has a username.'),
  'not-registered': () => t('account.refusal.notRegistered', 'This account has no password yet.'),
  'terms-unaccepted': () => t('account.refusal.termsUnaccepted', 'Tick both boxes to agree to the Terms of Service and the Privacy Policy.'),
  'terms-stale': () => t('account.refusal.termsStale', 'The Terms of Service or the Privacy Policy has changed. Reload the game (or update the app) to read the current version, then tick the boxes again.'),
  'no-account': () => t('account.refusal.noAccount', 'That account no longer exists.'),
  'bad-login': () => t('account.refusal.badLogin', 'That username and password do not match.'),
  'bad-code': () => t('account.refusal.badCode', 'That username and recovery code do not match.'),
  'codes-moved': () => t('account.refusal.codesMoved', 'Your recovery codes changed in the meantime. Try again.'),
  'poi-not-builder': () => t('account.refusal.poiNotBuilder', 'Only builders can do that. Ask a developer to add your username to the builder list.'),
  'poi-not-approver': () => t('account.refusal.poiNotApprover', 'Only an approver can decide what goes into the world.'),
  'poi-not-author': () => t('account.refusal.poiNotAuthor', 'Only the builder who made that draft can do that.'),
  'poi-sha': () => t('account.refusal.poiSha', 'That upload had the wrong file name. Reload the editor and try again.'),
  'poi-sha-mismatch': () => t('account.refusal.poiShaMismatch', 'That upload arrived damaged. Try again.'),
  'poi-kind': () => t('account.refusal.poiKind', 'That file does not match the expected file type. Upload it again.'),
  'poi-bad-mesh': () => t('account.refusal.poiBadMesh', 'That model could not be read. Import it again.'),
  'poi-bad-texture': () => t('account.refusal.poiBadTexture', 'A texture must be a PNG, JPEG, or WebP image no larger than 4096 pixels on a side.'),
  'poi-quota': () => t('account.refusal.poiQuota', 'You have reached your daily upload limit. Try again tomorrow.'),
  'poi-doc': () => t('account.refusal.poiDoc', 'This place still has issues to fix. Check the editor for details.'),
  'poi-state': () => t('account.refusal.poiState', 'That revision has changed since you opened it. Refresh and try again.'),
  'poi-not-live': () => t('account.refusal.poiNotLive', 'That POI is not in the world, so it cannot be retired.'),
  'poi-pending': () => t('account.refusal.poiPending', 'A request to retire that POI is already waiting for approval.'),
  'poi-changed': () => t('account.refusal.poiChanged', 'That submission has changed since you opened it. Review it again before deciding.'),
  'poi-drafts-full': () => t('account.refusal.poiDraftsFull', 'You have reached the limit for open drafts and submissions. Wait for an approver to decide on one of your submissions before starting another.'),
  'poi-shelf-full': () => t('account.refusal.poiShelfFull', 'Your library shelf is full. Remove entries you no longer need to make room.'),
  'poi-shelf-spent': () => t('account.refusal.poiShelfSpent', 'You have reached the lifetime limit for library entries, including removed ones. Ask a developer to make room.'),
  'poi-gone': () => t('account.refusal.poiGone', 'That library entry has been removed.'),
  email: () => t('account.refusal.email', 'That does not look like an email address.'),
  rate: () => t('account.refusal.rate', 'Too many attempts. Wait a few minutes and try again.'),
  auth: () => t('account.refusal.auth', 'You have been signed out. Sign in again.'),
  'no-signing-key': () => t('account.refusal.noSigningKey', 'The account service cannot confirm accounts right now. Try again later.'),
  rq: () => t('account.refusal.rq', 'The Spire could not read that request. Try again.'),
  unproven: () => t('account.refusal.unproven', 'The Spire opens only to those who have closed a Dagon\'s Breach.'),
  live: () => t('account.refusal.live', 'You already have an active breach.'),
  rehearsed: () => t('account.refusal.rehearsed', 'You have already rehearsed the Spire today. Use a Weir Key to open it again.'),
  spent: () => t('account.refusal.spent', 'That breach is spent.'),
  breach: () => t('account.refusal.breach', 'The Spire does not recognize that breach.'),
  none: () => t('account.refusal.none', 'The Spire did not take a key for that.'),
  tier: () => t('account.refusal.tier', 'The Spire does not recognize that dungeon.'),
  capped: () => t('account.refusal.capped', 'You have used today\'s chances to find a key in dungeons of this tier. Come back tomorrow.'),
  bits: () => t('account.refusal.bits', 'The Spire could not read those lines.'),
  start: () => t('account.refusal.start', 'You cannot start a breach that deep this season.'),
  wager: () => t('account.refusal.wager', 'The Spire could not read that Wager.'),
  subs: () => t('account.refusal.subs', 'The Spire could not read that company.'),
  body: () => t('account.refusal.body', 'The account service could not read that request.'),
  method: () => t('account.refusal.method', 'The account service refused that request.'),
  'not-found': () => t('account.refusal.notFound', 'The account service does not recognize that request. The game may need updating.'),
  'no-database': () => t('account.refusal.noDatabase', 'The account service is starting up. Try again in a moment.'),
  queue: () => t('account.refusal.queue', 'Many players are signing in at once, so you are in line. Try again in a few seconds.'),
  'saves-need-account': () => t('account.refusal.savesNeedAccount', 'Cloud saves require a username and password. Set them on this account so your saves can follow you.'),
  'too-many-saves': () => t('account.refusal.tooManySaves', 'Your cloud backup is full. Delete a save there to make room.'),
  'too-large': () => t('account.refusal.tooLarge', 'That save is too big to back up.'),
  'no-slot': () => t('account.refusal.noSlot', 'That save is not in your cloud backup.'),
  'no-data': () => t('account.refusal.noData', 'That backup was interrupted and is incomplete. Back it up again.'),
  'no-storage': () => t('account.refusal.noStorage', 'Cloud saves are unavailable right now. Try again later.'),
  'not-held': () => t('account.refusal.notHeld', 'That title is no longer yours to wear.'),
  'no-title': () => t('account.refusal.noTitle', 'The account service does not recognize that title. The game may need updating.'),
  'no-aura': () => t('account.refusal.noAura', 'The account service does not know that aura. The game may need updating.'),
  'no-glyph': () => t('account.refusal.noGlyph', 'The account service does not recognize that glyph. The game may need updating.'),
  'no-icon': () => t('account.refusal.noIcon', 'The account service does not recognize that icon. The game may need updating.'),
  source: () => t('account.refusal.source', 'The account service does not recognize that. The game may need updating.'),
  rid: () => t('account.refusal.rid', 'That request could not be read. Try again.'),
  ware: () => t('festival.refusal.ware', 'The Wyrd Sister has no such thing.'),
  cakes: () => t('festival.refusal.cakes', 'You need more Soul Cakes.'),
  home: () => t('festival.refusal.home', 'Set it out at your own home.'),
  set: () => t('festival.refusal.set', 'An offering already stands here.'),
  full: () => t('festival.refusal.full', 'The bowl is full.'),
  own: () => t('festival.refusal.own', 'This offering is your own.'),
  item: () => t('festival.refusal.item', 'You have no Hearth Offering.'),
  'no-name-as': () => t('account.refusal.noNameAs', 'The account service does not recognize that name option. The game may need updating.'),
  'no-insignia': () => t('account.refusal.noInsignia', 'The Broker no longer sells that. The game may need updating.'),
  owned: () => t('account.refusal.owned', 'Your account already owns that.'),
  fenced: () => t('account.refusal.fenced', 'The Broker already settled that sale. Open her window again.'),
  bought: () => t('account.refusal.bought', 'You have already bought from the Panoply this week. Come back next week.'),
  piece: () => t('account.refusal.piece', 'The Broker does not sell that item. The game may need updating.'),
  short: () => t('account.refusal.short', 'Your account does not have enough embers for that.'),
  guest: () => t('account.refusal.guest', 'Insignia need a registered account. Add a username and password first.'),
  'bad-banner': () => t('account.refusal.badBanner', 'The Arena only recognizes the Red Banner and the Blue Banner. The game may need an update.'),
  'order': () => t('account.refusal.order', 'That is not your next ladder bout. Open the Arena window to see your current place on the ladder.'),
  'bad-bout': () => t('account.refusal.badBout', 'That Arena ladder bout does not exist. The game may need an update.'),
  'ladder-needs-account': () => t('account.refusal.ladderNeedsAccount', 'You need a registered account with a username and password to save your online ladder progress.'),
  joined: () => t('account.refusal.joined', 'You already fight under a banner. Leave it at its recruiter first.'),
  season: () => t('account.refusal.season', 'You left that banner this season. You can rejoin it next season.'),
  'patreon-closed': () => t('account.refusal.patreonClosed', 'Patreon linking is not available yet.'),
  'patreon-down': () => t('account.refusal.patreonDown', 'Patreon did not respond. Try linking again in a minute.'),
  'patreon-needs-account': () => t('account.refusal.patreonNeedsAccount', 'Linking Patreon requires a username and password. Set a username and password on this account first.'),
  signature: () => t('account.refusal.signature', 'The account service could not check who sent that request.'),
  'not-moderator': () => t('account.refusal.notModerator', 'Only moderators can do that.'),
  protected: () => t('account.refusal.protected', 'Moderators cannot be muted.'),
  'no-player': () => t('account.refusal.noPlayer', 'That player could not be found.'),
  self: () => t('account.refusal.self', 'A duel against your own account does not count.'),
  'bad-minutes': muteRangeText,
  'mail-needs-account': () => t('account.refusal.mailNeedsAccount', 'You need a username and password to send and receive letters. Set them on this account first.'),
  'post-needs-account': () => t('account.refusal.postNeedsAccount', 'The mailbox requires a registered account. Set a username and password so the developers can send you mail.'),
  'no-post': () => t('account.refusal.noPost', 'That message is no longer in your mailbox.'),
  'post-no-item': () => t('account.refusal.postNoItem', 'That message has no item to claim.'),
  'post-claimed': () => t('account.refusal.postClaimed', 'That item has already been claimed.'),
  'tip-amount': () => t('account.refusal.tipAmount', 'That is not an amount you can tip.'),
  'tip-to': () => t('account.refusal.tipTo', 'That player cannot receive tips.'),
  'tip-rate': () => t('account.refusal.tipRate', 'You have tipped as often as you can today.'),
  'tip-realm': () => t('account.refusal.tipRealm', 'Only an online realm character can send tips.'),
  'tip-failed': () => t('account.refusal.tipFailed', 'The tip could not be sent. Try again in a moment.'),
  'post-unclaimed': () => t('account.refusal.postUnclaimed', 'Claim the item in that message before deleting it.'),
  'lost-pieces': () => t('account.refusal.lostPieces', 'The Lost and Found could not take those spoils.'),
  'lost-item': () => t('account.refusal.lostItem', 'The Lost and Found only recovers items that could have dropped from a fight.'),
  'lost-no-kill': () => t('account.refusal.lostNoKill', 'The Lost and Found has no record of that fight yet.'),
  'lost-spent': () => t('account.refusal.lostSpent', 'Those spoils were left behind too long ago for the Lost and Found to recover.'),
  'lost-full': () => t('account.refusal.lostFull', 'Your mailbox holds too many unclaimed spoils. Claim some first.'),
  'report-needs-account': () => t('account.refusal.reportNeedsAccount', 'Private reports require a username and password so the developers can follow up with you. Set them on this account, then send your report.'),
  'report-kind': () => t('account.refusal.reportKind', 'Choose what kind of problem this is.'),
  'report-subject': () => t('account.refusal.reportSubject', 'Give the report a short title, 3 to 80 characters.'),
  'report-body': () => t('account.refusal.reportBody', 'Describe the problem in 10 to 3,000 characters: what happens, and the steps that make it happen.'),
  'report-rid': () => t('account.refusal.reportRid', 'That report could not be sent. Try again.'),
  'report-rate': () => t('account.refusal.reportRate', 'You have sent several reports in the last hour. Wait a while, then send this one.'),
  'report-full': () => t('account.refusal.reportFull', 'You already have 20 open reports with the developers. Wait for some to be closed before sending more.'),
  'no-report': () => t('account.refusal.noReport', 'That report no longer exists.'),
  'not-report-reader': () => t('account.refusal.notReportReader', 'Only the developers who read private reports can open them.'),
  'report-state': () => t('account.refusal.reportState', 'That is not a valid way to close a report.'),
  muted: () => t('account.refusal.muted', 'You are muted, so you cannot send letters or pin notes until the mute ends.'),
  'no-reader': () => t('account.refusal.noReader', 'No registered player has that username.'),
  'reader-guest': () => t('account.refusal.readerGuest', 'That player does not have a username yet, so they cannot receive letters.'),
  'to-self': () => t('account.refusal.toSelf', 'You cannot send a letter to yourself.'),
  'inbox-full': () => t('account.refusal.inboxFull', 'Their letterbox is full. They need to delete some letters first.'),
  'no-letter': () => t('account.refusal.noLetter', 'That letter is no longer in your letterbox.'),
  'mail-rate': () => t('account.refusal.mailRate', 'You have sent too many letters. You can send {perHour} an hour, and {perPlayer} to one player.', { perHour: LETTERS_SENT_MAX, perPlayer: LETTERS_PAIR_MAX }),
  'no-subject': () => t('account.refusal.noSubject', 'A letter needs a subject.'),
  'subject-long': () => t('account.refusal.subjectLong', 'A subject can be at most {max} characters long.', { max: LETTER_SUBJECT_MAX }),
  'no-body': () => t('account.refusal.noBody', 'A letter needs some words.'),
  'body-long': () => t('account.refusal.bodyLong', 'A letter can be at most {max} characters long.', { max: LETTER_BODY_MAX }),
  'body-lines': () => t('account.refusal.bodyLines', 'A letter can have at most {max} lines.', { max: LETTER_LINES_MAX }),
  'renown-character': () => t('account.refusal.renownCharacter', 'The account service could not tell which character earned that.'),
  'renown-xp': () => t('account.refusal.renownXp', 'The account service refused that experience report.'),
  'renown-full': () => t('account.refusal.renownFull', 'This account already tracks Renown for the maximum of {max} characters.', { max: RENOWN_TRACKS_MAX }),
  'homes-need-account': () => t('account.refusal.homesNeedAccount', 'You need a registered account with a username and password to buy a home.'),
  'home-taken': () => t('account.refusal.homeTaken', 'Somebody else owns this home now.'),
  'no-deed': () => t('account.refusal.noDeed', 'Your house deed is not in your saved game yet. It will be recorded once the game saves.'),
  'home-update': () => t('account.refusal.homeUpdate', 'This game is out of date. Reload it to buy a home.'),
  'home-towns': () => t('account.refusal.homeTowns', 'This town did not load the way other players see it. Reload the game to buy a home.'),
  'home-layout': () => t('account.refusal.homeLayout', 'This town is still loading. Try again in a moment.'),
  'home-cap': () => t('account.refusal.homeCap', 'A character can buy at most {max} homes. Sell a home this character bought before buying another.', { max: HOME_CAP }),
  'home-rate': () => t('account.refusal.homeRate', 'You have bought or sold too many homes this hour. Try again later.'),
  'no-home': () => t('account.refusal.noHome', 'That home is no longer yours.'),
  'not-heir': () => t('account.refusal.notHeir', 'Only a living character from the fallen owner\'s family can claim that home.'),
  'bad-royal': () => t('account.refusal.badRoyal', 'The account service could not read that wagon upgrade. The game may need updating.'),
  'royal-rate': () => t('account.refusal.royalRate', 'You have bought too many wagon upgrades this hour. Try again later.'),
  'bad-home': () => t('account.refusal.badHome', 'The account service could not tell which building that is.'),
  'home-character': () => t('account.refusal.homeCharacter', 'The account service could not tell which character this is for.'),
  'bad-entry': () => t('account.refusal.badEntry', 'The account service does not recognize that setting. The game may need updating.'),
  'no-session': () => t('account.refusal.noSession', 'You must be signed in to an account.'),
  'rent-taken': () => t('account.refusal.rentTaken', 'Somebody else is renting that room now.'),
  'rent-held': () => t('account.refusal.rentHeld', 'You already rent {max} rooms. Let one run out before you rent another.', { max: RENT_HELD_MAX }),
  'rent-rooms': () => t('account.refusal.rentRooms', 'A home can offer at most {max} rooms to rent.', { max: RENT_ROOMS_MAX }),
  'rent-none': () => t('account.refusal.rentNone', 'There is no rent waiting to be collected.'),
  'rent-own': () => t('account.refusal.rentOwn', 'You cannot rent a room in your own home.'),
  'rent-price': () => t('account.refusal.rentPrice', 'The owner has changed the price of that room. Check the new price and try again.'),
  'rent-rate': () => t('account.refusal.rentRate', 'You have changed your rooms too often this hour. Try again later.'),
  'rent-long': () => t('account.refusal.rentLong', 'A room can be rented at most {max} days ahead.', { max: RENT_DAYS_MAX }),
  'no-rent-room': () => t('account.refusal.noRentRoom', 'That room is no longer available to rent.'),
  'bad-room': () => t('account.refusal.badRoom', 'The account service could not read that room.'),
  'home-tenants': () => t('account.refusal.homeTenants', 'Someone is renting a room in your home. You cannot sell or delete it until their rental expires.'),
  'home-rent-due': () => t('account.refusal.homeRentDue', 'Rent is waiting to be collected at your home. Collect it first.'),
  'home-arena': () => ARENA_TEXT.homeMove.arena,
  'home-unmoved': () => ARENA_TEXT.homeMove.unmoved,
  'home-changed': () => ARENA_TEXT.homeMove.changed,
  'bad-guestbook': () => t('account.refusal.badGuestbook', 'Write a line of up to {max} characters.', { max: GUESTBOOK_TEXT_MAX }),
  'bad-venue': () => t('account.refusal.badVenue', 'Give the venue a name and a kind.'),
  'no-venue': () => t('account.refusal.noVenue', 'There is no venue here any more.'),
  'venue-not-owner': () => t('account.refusal.venueNotOwner', 'Only the venue\'s owner can do that.'),
  'venue-not-allowed': () => t('account.refusal.venueNotAllowed', 'Your place at this venue does not allow that.'),
  'venue-private': () => t('account.refusal.venuePrivate', 'Open the home to the public before you open the venue.'),
  'venue-staff-full': () => t('account.refusal.venueStaffFull', 'This venue has as many staff as it can.'),
  'venue-staff-self': () => t('account.refusal.venueStaffSelf', 'The owner cannot be added as staff.'),
  'venue-not-staff': () => t('account.refusal.venueNotStaff', 'They do not work here.'),
  'venue-no-player': () => t('account.refusal.venueNoPlayer', 'No registered player goes by that name.'),
  'venue-role': () => t('account.refusal.venueRole', 'Choose bartender, host or steward.'),
  'venue-rate': () => t('account.refusal.venueRate', 'You have changed this venue too often this hour. Try again later.'),
  'guestbook-soon': () => t('account.refusal.guestbookSoon', 'You signed this guestbook not long ago. Come back later.'),
  'bad-festival': () => t('account.refusal.badFestival', 'A festival needs a name (up to {name} characters) and a description (up to {text} characters).', { name: FEST_NAME_MAX, text: FEST_TEXT_MAX }),
  'festival-have': () => t('account.refusal.festivalHave', 'You are already hosting a festival.'),
  'festival-town': () => t('account.refusal.festivalTown', 'This town already has a festival under way.'),
  'festival-full': () => t('account.refusal.festivalFull', 'There are too many festivals under way. Try again later.'),
  'guestbook-not-yours': () => t('account.refusal.guestbookNotYours', 'Only this home\'s owner can read its guestbook.'),
  'vote-own': () => t('account.refusal.voteOwn', 'You cannot vote on your own home or your own company\'s hall.'),
  'vote-rate': () => t('account.refusal.voteRate', 'You have voted on too many homes this hour. Try again later.'),
  'vote-young': () => t('account.refusal.voteYoung', 'An account must be registered with a username and password for a week before voting on homes.'),
  'bad-vote': () => t('account.refusal.badVote', 'The account service could not read that vote. The game may need updating.'),
  'bad-look': () => t('account.refusal.badLook', 'The account service could not read that look. The game may need updating.'),
  'camps-max': () => t('account.refusal.campsMax', 'You already have {max} camps. Pack one up first under Holdings > Camps.', { max: CAMPS_MAX }),
  'camp-too-near': () => t('account.refusal.campTooNear', 'Another camp is too close. Pitch your camp farther away.'),
  'camp-full': () => t('account.refusal.campFull', 'Your camp already holds {max} pieces.', { max: CAMP_CAP }),
  'no-camp': () => t('account.refusal.noCamp', 'That camp is gone.'),
  'bad-camp': () => t('account.refusal.badCamp', 'You cannot pitch a camp there.'),
  'decor-cap': () => t('account.refusal.decorCap', 'A home holds at most {max} pieces. Remove one to place another.', { max: DECOR_CAP }),
  'yard-cap': () => t('account.refusal.yardCap', 'A yard holds at most {max} pieces. Remove one to place another.', { max: DECOR_YARD_CAP }),
  'yard-town-full': () => t('account.refusal.yardTownFull', 'Yards in this town already hold the maximum of {max} pieces in total. Remove one of yours to place another.', { max: DECOR_YARDS_TOWN_MAX }),
  'yard-high': () => DECOR_YARD_HIGH_WHY,
  'decor-taken': () => t('account.refusal.decorTaken', 'Another piece already uses that name. Place it again.'),
  'decor-rate': () => t('account.refusal.decorRate', 'You have placed and moved pieces too often this hour. Try again later.'),
  'no-decor': () => t('account.refusal.noDecor', 'That piece is not in your home any more.'),
  'bad-decor': () => t('account.refusal.badDecor', 'The account service could not read that piece.'),
  'decor-figure': () => t('account.refusal.decorFigure', 'That figure was reset to its normal size. Check the room and try again.'),
  'decor-busy': () => t('account.refusal.decorBusy', 'Someone else is using this chest.'),
  'decor-lapsed': () => t('account.refusal.decorLapsed', 'The chest was left open too long, so no items were moved. Open it again.'),
  'decor-shut': () => t('account.refusal.decorShut', 'You cannot use that.'),
  'decor-held': () => t('account.refusal.decorHeld', 'Empty it before you remove it.'),
  'decor-holds': () => t('account.refusal.decorHolds', 'Empty that piece before you remove it.'),
  'bad-item': () => t('account.refusal.badItem', 'That cannot be stored.'),
  'no-item': () => t('account.refusal.noItem', 'That is not in the chest.'),
  'seat-batch': () => t('account.refusal.seatBatch', 'A charter room cannot be furnished this way.'),
  'decor-rev': () => t('account.refusal.decorRev', 'The room changed while you were furnishing it. Look again.'),
  'decor-ops': () => t('account.refusal.decorOps', 'That is too many changes at once.'),
  'decor-txn': () => t('account.refusal.decorTxn', 'That furnishing change was already sent.'),
  'home-holds': () => t('account.refusal.homeHolds', 'Remove all stored items before you sell or transfer the house.'),
  'bad-offer': () => t('account.refusal.badOffer', 'That offer could not be read.'),
  'home-deed': () => t('account.refusal.homeDeed', 'A house given by a knightly order cannot be transferred.'),
  'offer-open': () => t('account.refusal.offerOpen', 'There is already an open offer for this house.'),
  'offer-closed': () => t('account.refusal.offerClosed', 'That offer is no longer open.'),
  'offer-wrong-char': () => t('account.refusal.offerWrongChar', 'This offer is for another of your characters.'),
  'home-heir-full': () => t('account.refusal.homeHeirFull', 'Every co-owner of one of this character\'s houses already owns {max} houses. Transfer that house first, or sell or transfer a house owned by one of its co-owners.', { max: HOME_CAP }),
  'home-plan-changed': () => t('account.refusal.homePlanChanged', 'The houses owned by this character changed while it was being deleted. Nothing was deleted. Try again.'),
  'home-owners-full': () => t('housing.owners.full', 'This house already has {max} co-owners.', { max: HOME_OWNERS_MAX }),
  'home-no-char': () => t('account.refusal.homeNoChar', 'No character has that name.'),
  'offer-stale': () => t('account.refusal.offerStale', 'The room changed. Make the offer again.'),
  'decor-revoked': () => t('account.refusal.decorRevoked', 'You can no longer decorate this home.'),
  'decorator-piece': () => t('account.refusal.decoratorPiece', 'Decorators cannot place items, containers, stations, or named pieces.'),
  'home-decorators': () => t('account.refusal.homeDecorators', 'Remove this home\'s decorators first.'),
  'decorators-full': () => t('account.refusal.decoratorsFull', 'You already have four decorators.'),
  'decorator-offer': () => t('account.refusal.decoratorOffer', 'Withdraw the transfer offer for this home before you add a decorator.'),
  'decorator-self': () => t('account.refusal.decoratorSelf', 'You cannot name yourself as a decorator.'),
  'decorator-hall': () => t('account.refusal.decoratorHall', 'Guild halls, palaces, and deeds cannot have decorators.'),
  'draft-changed': () => t('account.refusal.draftChanged', 'The template changed. Look at it again.'),
  'draft-unsent': () => t('account.refusal.draftUnsent', 'This template has not been sent yet.'),
  'draft-empty': () => t('account.refusal.draftEmpty', 'Place something before you send the template.'),
  'template-none': () => t('account.refusal.templateNone', 'There is no open template with that player.'),
  'template-rate': () => t('account.refusal.templateRate', 'Too many templates sent. Try again later.'),
  'guilds-need-account': () => t('account.refusal.guildsNeedAccount', 'You need a registered account with a username and password to found or join a company.'),
  'guild-character': () => t('account.refusal.guildCharacter', 'The account service could not tell which character that is.'),
  'bad-guild': () => t('account.refusal.badGuild', 'A company name must be {min} to {max} letters, digits, spaces, apostrophes, or hyphens. Its tag must be 2 to 4 uppercase letters or digits.', { min: GUILD_NAME_MIN, max: GUILD_NAME_MAX }),
  'guild-rate': () => t('account.refusal.guildRate', 'You have changed your company too often this hour. Try again later.'),
  'guild-renown': () => t('account.refusal.guildRenown', 'Founding a company requires Renown {renown}.', { renown: GUILD_FOUND_RENOWN }),
  'guild-already': () => t('account.refusal.guildAlready', 'This character already belongs to a company.'),
  'guild-name-taken': () => t('account.refusal.guildNameTaken', 'Another company already bears that name.'),
  'guild-tag-taken': () => t('account.refusal.guildTagTaken', 'Another company is already using that tag.'),
  'no-guild': () => t('account.refusal.noGuild', 'This character is not in a company.'),
  'guild-rank': () => t('account.refusal.guildRank', 'Your company rank does not allow that.'),
  'guild-full': () => t('account.refusal.guildFull', 'The company already has {max} members.', { max: GUILD_MEMBERS_MAX }),
  'no-invite': () => t('account.refusal.noInvite', 'That invitation is no longer open.'),
  'guild-master-leaves': () => t('account.refusal.guildMasterLeaves', 'Transfer the company to another member before you leave.'),
  'guild-treasury': () => t('account.refusal.guildTreasury', 'Take the gold out of the treasury first.'),
  'realm-market-open': () => t('account.refusal.realmMarketOpen', 'This character still has market listings, auctions, bids, buy orders, commissions, pending goods, or vendor takings. Settle them first: play this character online once to receive waiting goods, and collect takings on the Vendor page.'),
  'no-member': () => t('account.refusal.noMember', 'That member is no longer in the company.'),
  'bad-ranks': () => t('account.refusal.badRanks', 'Each rank needs a unique name of 1 to {max} letters, digits, spaces, apostrophes, or hyphens.', { max: GUILD_RANK_NAME_MAX }),
  'bad-gold': () => t('account.refusal.badGold', 'You can deposit or withdraw between 1 and {max} gold at a time.', { max: GUILD_MOVE_MAX }),
  'guild-treasury-full': () => t('account.refusal.guildTreasuryFull', 'The treasury cannot hold any more gold.'),
  'guild-treasury-short': () => t('account.refusal.guildTreasuryShort', 'The treasury does not hold that much.'),
  'guild-treasury-old': () => t('account.refusal.guildTreasuryOld', 'Realm characters can only withdraw gold that realm characters deposited, and not enough of it remains. Gold deposited before the realm opened, or by non-realm characters, stays in the treasury.'),
  'no-node': () => t('account.refusal.noNode', 'That vein is not in this mine any more. The mine may have been reopened, so step out and in again.'),
  'day-full': () => t('account.refusal.dayFull', 'You have taken all the ore from mines that one account may take in a day. Try again tomorrow.'),
  'no-gate-key': () => t('account.refusal.noGateKey', 'The account service cannot check your gate result right now. It will try again.'),
  'no-relay-key': () => t('account.refusal.noRelayKey', 'The account service cannot check other players\' fights right now. It will try again.'),
  receipt: () => t('account.refusal.receipt', 'That gate result could not be verified, or it has expired.'),
  'not-yours': () => t('account.refusal.notYours', 'That gate result belongs to another account.'),
  retired: () => t('account.refusal.retired', 'Duels are now recorded by the referee. The game may need updating.'),
  grace: () => t('account.refusal.grace', 'The fallen player still has a moment to settle their own death. The game will try again shortly.'),
  nonce: () => t('account.refusal.nonce', 'That death could not be verified. Try again.'),
  room: () => t('account.refusal.room', 'That death report did not include a location for the remains. Try again.'),
  foe: () => t('account.refusal.foe', 'Dying to an enemy in the open zone drops nothing now. The game may need updating.'),
  'no-escrow': () => t('account.refusal.noEscrow', 'That item is not being held for this character.'),
  'escrow-moved': () => t('account.refusal.escrowMoved', 'That piece moved in the meantime. Look again.'),
  'escrow-collected': () => t('account.refusal.escrowCollected', 'That piece has already been collected.'),
  'escrow-returned': () => t('account.refusal.escrowReturned', 'That piece has already been returned to the fallen player.'),
  'escrow-late': () => t('account.refusal.escrowLate', 'That piece was claimed too late and has returned to the fallen player.'),
  'escrow-wait': () => t('account.refusal.escrowWait', 'That piece is still reserved for your killer. It will return to you shortly.'),
  'marks-need-account': () => t('account.refusal.marksNeedAccount', 'Only registered accounts can hold Imperial Argents. Set a username to hold them.'),
  'marks-closed': () => t('account.refusal.marksClosed', 'Imperial Argents are not available yet.'),
  'daily-slot': () => t('account.refusal.dailySlot', 'That errand is not one of today\'s.'),
  'daily-not-done': () => t('account.refusal.dailyNotDone', 'That errand is not done yet.'),
  'daily-paid': () => t('account.refusal.dailyPaid', 'You have already been paid for that errand today.'),
  'daily-rerolled': () => t('account.refusal.dailyRerolled', 'You have already swapped an errand today.'),
  'daily-one': () => t('account.refusal.dailyOne', 'There is no other errand of that kind to swap to.'),
  'marks-rid': () => t('account.refusal.marksRid', 'That request could not be read. Try again.'),
  'bad-marks': () => t('account.refusal.badMarks', 'Enter a valid amount of Imperial Argents.', {}),
  'marks-short': () => t('account.refusal.marksShort', 'You do not hold that many Imperial Argents.'),
  'marks-bank-cap': () => t('account.refusal.marksBankCap', 'This bank is still enforcing a daily Argent limit.'),
  'marks-full': () => t('account.refusal.marksFull', 'An account holds at most {max, number} Imperial Argents.', { max: MARKS_MAX }),
  'guild-marks-short': () => t('account.refusal.guildMarksShort', 'The treasury does not hold that many Imperial Argents.'),
  'guild-marks-full': () => t('account.refusal.guildMarksFull', 'A company\'s treasury holds at most {max, number} Imperial Argents.', { max: MARKS_MAX }),
  'marks-rate': () => t('account.refusal.marksRate', 'You have moved too many Imperial Argents this hour. Try again later.'),
  'bad-find': () => t('account.refusal.badFind', 'That find could not be read.'),
  'marks-young': () => t('account.refusal.marksYoung', 'Imperial Argents turn up in finds and gathering once your account is a week old.'),
  'not-developer': () => t('account.refusal.notDeveloper', 'Only a developer may do that.'),
  'seats-need-account': () => t('account.refusal.seatsNeedAccount', 'Only registered accounts can witness seats. Add a username to witness one.'),
  'seats-closed': () => t('account.refusal.seatsClosed', 'The seats are not open yet.'),
  'seats-settling': () => t('account.refusal.seatsSettling', 'The seats are settling for the weekly Turning. Try again in a moment.'),
  'bad-seat': () => t('account.refusal.badSeat', 'That seat could not be read.'),
  'seats-rate': () => t('account.refusal.seatsRate', 'You have reported too many seats this hour. Try again later.'),
  'seat-struck': () => t('account.refusal.seatStruck', 'That seat was struck from the registry.'),
  'seat-unconfirmed': () => t('account.refusal.seatUnconfirmed', 'That seat is not confirmed yet. Seats are confirmed once enough players have seen them.'),
  'seat-reckoning': () => t('account.refusal.seatReckoning', 'Pledges are locked until the Turning, Sunday 18:00 UTC.'),
  'seat-pledges-full': () => t('account.refusal.seatPledgesFull', 'Your company has already pledged in five regions this week. Withdraw a pledge first.'),
  'seat-no-pledge': () => t('account.refusal.seatNoPledge', 'Your company is not pledged to that seat this week.'),
  'seat-tribute-cap': () => t('account.refusal.seatTributeCap', 'Tribute is capped at one-fifth of your company\'s weekly influence at a seat. Earn more influence there first.'),
  'bad-tribute': () => t('account.refusal.badTribute', 'Tribute is paid in multiples of 10 Imperial Argents.'),
  'bad-watch': () => t('account.refusal.badWatch', 'Those watch records could not be read.'),
  'seat-not-held': () => t('account.refusal.seatNotHeld', 'Your company does not hold that Charter.'),
  'seat-held-here': () => t('account.refusal.seatHeldHere', 'Your company already holds a Charter in this region and is pledged to it.'),
  'bad-tithe': () => t('account.refusal.badTithe', 'A Tithe must be a whole percentage within the seat\'s limit. The limit is 10% at a palace or 15% at a crown, plus 1% for each Market Hall stage.'),
  'tithe-this-week': () => t('account.refusal.titheThisWeek', 'The Tithe has been set this week already. It may change again after the Turning.'),
  'bad-edict': () => t('account.refusal.badEdict', 'There is no such Edict.'),
  'edict-twice': () => t('account.refusal.edictTwice', 'That Edict is already active this week, and only Market Day can be proclaimed two weeks in a row.'),
  'edict-tier': () => t('account.refusal.edictTier', 'Only a crown may proclaim that Edict.'),
  'seat-no-edict': () => t('account.refusal.seatNoEdict', 'No Edict is proclaimed for next week.'),
  'bad-bounty': () => t('account.refusal.badBounty', 'Bounties must be between 20 and 100,000 Imperial Argents.'),
  'bad-orc-camp': () => t('account.refusal.badOrcCamp', 'That camp does not count toward Orc Raids.'),
  'bad-window': () => t('account.refusal.badWindow', 'Choose a window from Wednesday to Saturday with a start time from 16:00 to 02:00 UTC.'),
  'bad-fee': () => t('account.refusal.badFee', 'A Sellsword\'s fee must be a whole number of Imperial Argents, up to {max, number}.', { max: SELLSWORD_FEE_MAX }),
  'bad-handle': () => t('account.refusal.badHandle', 'Enter a valid account username.'),
  'no-such-account': () => t('account.refusal.noSuchAccount', 'There is no account by that name.'),
  'hire-none': () => t('account.refusal.hireNone', 'That Sellsword has no contract to withdraw.'),
  'hire-twice': () => t('account.refusal.hireTwice', 'That account has a contract here already.'),
  ...readEach(SIGN_WHY),
  ...readEach(SIEGE_WHY),
  ...readEach(ROYAL_WHY),
  ...readEach(FEALTY_WHY),
  ...readEach(VENDOR_REFUSAL_WORDS),
  'bard-bad': () => t('account.refusal.bardBad', 'The Guild could not make sense of that request.'),
  'bard-text': () => t('account.refusal.bardText', 'That text is empty or too long.'),
  'bard-text-filtered': () => t('account.refusal.bardTextFiltered', 'The Guild will not write those words.'),
  'bard-membership': () => t('account.refusal.bardMembership', 'Only a member of the Bards’ Guild may use its services.'),
  'bard-favor-short': () => t('account.refusal.bardFavorShort', 'You do not have enough Favor Tokens.'),
  'bard-item-gone': () => t('account.refusal.bardItemGone', 'That item is no longer in your pack.'),
  'bard-item-refused': () => t('account.refusal.bardItemRefused', 'The Guild cannot write on that item.'),
  'bard-home-gone': () => t('account.refusal.bardHomeGone', 'You do not own that home.'),
  'bard-rate': () => t('account.refusal.bardRate', 'The Guild’s scribes are busy. Try again in a while.'),
  'board-need-account': () => t('account.refusal.boardNeedAccount', 'Only registered accounts can pin notes. Add a username to pin one.'),
  'board-closed': () => t('account.refusal.boardClosed', 'The notice board is not open yet.'),
  'bad-board': () => t('account.refusal.badBoard', 'That board could not be read.'),
  'board-rid': () => t('account.refusal.boardRid', 'That request could not be read. Try again.'),
  'bad-note-days': () => t('account.refusal.badNoteDays', 'A note can be posted for {list} or {last} days.', { list: NOTE_DAYS.slice(0, -1).join(', '), last: NOTE_DAYS[NOTE_DAYS.length - 1] }),
  'bad-note-button': () => t('account.refusal.badNoteButton', 'That note cannot include that button.'),
  'bad-note-kind': () => t('account.refusal.badNoteKind', 'That is not a kind of listing the board takes.'),
  'bad-note-start': () => t('account.refusal.badNoteStart', 'The start time must be in the future and before the note comes down.'),
  'bad-notice-days': () => t('account.refusal.badNoticeDays', 'A notice can be posted for 1 to {max} days.', { max: NOTICE_DAYS_MAX }),
  'notes-full': () => t('account.refusal.notesFull', 'You have {max} notes up already. Take one down first.', { max: NOTES_LIVE_MAX }),
  'note-no-guild': () => t('account.refusal.noteNoGuild', 'Your character must be in a company to post a recruitment note.'),
  'no-note': () => t('account.refusal.noNote', 'That note is no longer on the board.'),
  'no-notice': () => t('account.refusal.noNotice', 'That notice is no longer on the board.'),
  'own-note': () => t('account.refusal.ownNote', 'That is your own note.'),
  'bad-act': () => t('account.refusal.badAct', 'That could not be done.'),
  'board-rate': () => t('account.refusal.boardRate', 'You have pinned too many notes this hour. Try again later.'),
  'board-ops-rate': () => t('account.refusal.boardOpsRate', 'You have used the notice boards too many times this hour. Try again later.'),
  'prof-need-account': () => t('account.refusal.profNeedAccount', 'The Stores are only available to registered accounts. Add a username to gather.'),
  'prof-closed': () => t('account.refusal.profClosed', 'Professions are not open yet.'),
  'prof-character': () => t('account.refusal.profCharacter', 'This character could not be found for professions. Try again.'),
  'prof-rid': () => t('account.refusal.profRid', 'That request could not be read. Try again.'),
  'bad-node': () => t('account.refusal.badNode', 'There is nothing here to gather.'),
  'prof-kind': () => t('account.refusal.profKind', 'There is nothing here to gather.'),
  'prof-pixel': () => t('account.refusal.profPixel', 'The land here does not match the server\'s map. The game may need updating.'),
  'prof-day': () => t('account.refusal.profDay', 'The day for that gathering attempt has already ended.'),
  'prof-late': () => t('account.refusal.profLate', 'That gathering arrived too late to count.'),
  'rain-old': () => t('account.refusal.rainOld', 'That bucket was set out more than {days} days ago, and the water has gone stale.', { days: RAIN_KEEP_DAYS }),
  'prof-rain-empty': () => t('account.refusal.rainEmpty', 'There is not enough rain water in the bucket yet.'),
  'rain-day-full': () => t('account.refusal.rainDayFull', 'You have emptied {n} rain buckets today, the most one account may empty in a day. Try again tomorrow.', { n: RAIN_CATCHES_PER_DAY }),
  'prof-night': () => t('account.refusal.profNight', 'You need daylight to gather.'),
  'prof-rank': () => t('account.refusal.profRank', 'Your rank in this craft is not high enough yet.'),
  'prof-focus': () => t('account.refusal.profFocus', 'Only a Focus craft can take a rank 100 perk or make Masterwork gear. A character can have at most two Focus crafts.'),
  'prof-craftwork': () => t('account.refusal.profCraftwork', 'Only Smithing, Carpentry, and Outfitting can go into Craftwork.'),
  'prof-craftwork-done': () => t('account.refusal.profCraftworkDone', 'That skill has already been through Craftwork.'),
  'prov-count': () => t('account.refusal.provCount', 'That is more ingredients than your rank allows (2, 3 at rank 40, or 4 at rank 75).'),
  'prov-twice': () => t('account.refusal.provTwice', 'You can only add each ingredient once.'),
  'prov-key': () => t('account.refusal.provKey', 'That does not go in this pot.'),
  'prov-base': () => t('account.refusal.provBase', 'A potion needs one base: a water or an essence.'),
  'prov-nothing': () => t('account.refusal.provNothing', 'No two ingredients in the cauldron share a trait, so they cannot make a potion.'),
  'craft-form': () => t('account.refusal.craftForm', 'That is not something you can make.'),
  'craft-picks': () => t('account.refusal.craftPicks', 'Pick the materials first.'),
  'craft-pick': () => t('account.refusal.craftPick', 'That material does not go there.'),
  'craft-missing': () => t('account.refusal.craftMissing', 'Pick a material for every part.'),
  'craft-recipe': () => t('account.refusal.craftRecipe', 'You cannot make that item from those materials.'),
  'craft-later': () => t('account.refusal.craftLater', 'Dishes can only be cooked at a fire.'),
  'prof-cap': () => t('account.refusal.profCap', 'You have reached your daily gathering limit.'),
  'prof-account-cap': () => t('account.refusal.profAccountCap', 'Your account has reached today\'s gathering limit for this craft across all of your characters.'),
  'prof-deep-cap': () => t('account.refusal.profDeepCap', 'You can mine at most {max} veins a day in dungeons not yet confirmed by other players.', { max: DEEP_UNCONFIRMED_PER_DAY }),
  'prof-spec-stale': () => t('account.refusal.profSpecStale', 'Your specialization changed elsewhere. Look again before you choose.'),
  'prof-trial-over': () => t('account.refusal.profTrialOver', 'The free day for changing this specialization is over. Nothing was spent, so check again before you choose.'),
  'prof-spec-taken': () => t('account.refusal.profSpecTaken', 'A specialization has already been chosen there. Check again.'),
  'stores-full': () => t('account.refusal.storesFull', 'Your Stores hold {max, number} of that already.', { max: STORES_MAX }),
  'stores-short': () => t('account.refusal.storesShort', 'Your Stores do not hold that many.'),
  'carried-full': () => t('account.refusal.carriedFull', 'You already carry {max, number} of that. Put some in your Stores first.', { max: STORES_MAX }),
  'carried-short': () => t('account.refusal.carriedShort', 'You are not carrying that many items gathered or withdrawn from your Stores.'),
  'bad-held': () => t('account.refusal.badHeld', 'Your pack could not be counted. Try again.'),
  'materials-short': () => t('account.refusal.materialsShort', 'You do not have that many in your Stores, Materials Bag, and pack together.'),
  'deposit-kept': () => t('account.refusal.depositKept', 'Your materials are still on their way into your Stores. Try again in a moment.'),
  'deposit-busy': () => t('account.refusal.depositBusy', 'Your last deposit is still being counted. Try again in a moment.'),
  'deposit-unsaved': () => t('account.refusal.depositUnsaved', 'Your game could not be saved just now, so nothing went into your Stores. Try again in a moment.'),
  'deposit-unsent': () => t('account.refusal.depositUnsent', 'Those materials were never sent. They are still with you.'),
  'bad-deposit-order': () => t('account.refusal.badDepositOrder', 'That cannot be deposited into the Stores that way.'),
  'node-taken': () => t('account.refusal.nodeTaken', 'You have already gathered here today.'),
  'bad-material': () => t('account.refusal.badMaterial', 'The Stores do not accept that material.'),
  'bad-recipe': () => t('account.refusal.badRecipe', 'That is not a valid crafting recipe.'),
  'prof-no-pack-form': () => t('account.refusal.profNoPackForm', 'That stays in the Stores and cannot go in your pack.'),
  'prof-busy': () => t('account.refusal.profBusy', 'Your hands are busy with another craft.'),
  'prof-bench': () => t('account.refusal.profBench', 'Pieces are crafted at the Bench: go to a crafting station and open the Bench in the Crafting tab.'),
  'prof-later': () => t('account.refusal.profLater', 'That cannot be crafted until sieges arrive.'),
  'prof-hunt-cap': () => t('account.refusal.profHuntCap', 'Your account has reached today\'s limit for gathering hides across all of your characters.'),
  'prof-fish-cap': () => t('account.refusal.profFishCap', 'Your account has reached today\'s fishing limit across all of your characters. Fishing resets at midnight UTC.'),
  'prof-hunt-high': () => t('account.refusal.profHuntHigh', 'Your account has reached today\'s limit of {max} rare hides across all of your characters.', { max: HIGH_HIDES_PER_DAY }),
  'prof-foe': () => t('account.refusal.profFoe', 'That body cannot be skinned.'),
  'prof-dye': () => t('account.refusal.profDye', 'That cannot be dyed that way.'),
  'prof-sculptor': () => t('account.refusal.profSculptor', 'Only a Sculptor can carve stone decor. Choose it at Masonry 100, under Building.'),
  'prof-rune': () => t('account.refusal.profRune', 'That piece has no rune to choose.'),
  'prof-rune-done': () => t('account.refusal.profRuneDone', 'That piece\'s property has already been chosen.'),
  'prof-soul': () => t('account.refusal.profSoul', 'That soul can\'t be bound.'),
  'prof-soulbinder': () => t('account.refusal.profSoulbinder', 'Only a Soulbinder binds souls for more points.'),
  'prof-lapidary': () => t('account.refusal.profLapidary', 'Only a Lapidary can set a Siege-cracked Gem in a piece. Choose it at Jewelcrafting 100, under Smithing.'),
  'prof-transmuter': () => t('account.refusal.profTransmuter', 'Only a Transmuter can turn one metal into the next. Choose it at Alchemy 100, under Provisioning.'),
  'prof-embers': () => t('account.refusal.profEmbers', 'Each Daedric Ingot requires a Deadlands Ember, earned by closing Dagon\'s Breaches, slaying Sea Serpents, and taking Elite Breach Redoubts. Your account does not have enough left.'),
  embers: () => t('account.refusal.embers', 'Each Daedric Ingot requires a Deadlands Ember from your pack, and you do not have enough.'),
  'bad-brew': () => t('account.refusal.badBrew', 'This cauldron cannot brew that potion.'),
  'bad-piece': () => t('account.refusal.badPiece', 'That is not a crafted piece.'),
  'prof-no-piece': () => t('account.refusal.profNoPiece', 'Only pieces crafted online can be disenchanted.'),
  'prof-not-yours': () => t('account.refusal.profNotYours', 'That piece is not yours to disenchant.'),
  'prof-piece-busy': () => t('account.refusal.profPieceBusy', 'That piece is listed on the market, on its way to you, or placed in a home, so it cannot be disenchanted now.'),
  'prof-piece-gone': () => t('account.refusal.profPieceGone', 'That piece is not loose in your pack, so it cannot be taken apart.'),
  'prof-temper': () => t('account.refusal.profTemper', 'That piece cannot be tempered. Smiths temper weapons and metal armor, and tailors temper leather and cloth.'),
  'prof-temper-top': () => t('account.refusal.profTemperTop', 'That piece cannot be improved any further. Masterwork is the highest quality.'),
  'prof-temper-rank': () => 'Your rank is too low to raise that piece to the next quality.',
  'prof-upgrade': () => 'That piece cannot move up to another metal.',
  'prof-no-salvage': () => 'Nothing there breaks into materials.',
  'prof-salvage': () => 'The salvage did not go through. Nothing was broken.',
  'prof-temper-stale': () => t('account.refusal.profTemperStale', 'That piece\'s quality has changed. Check your Stores again.'),
  'prof-reforge-update': () => 'Reload the game to choose a replacement bonus before reforging.',
  'prof-reforge': () => t('account.refusal.profReforge', 'Arcane Essence can reforge a line on a Magic or Rare piece, but never on a Legendary, Aetheric, or artifact piece.'),
  'prof-no-essence': () => t('account.refusal.profNoEssence', 'That piece does not have enough enchantment to yield Arcane Essence.'),
  'prof-master': () => t('account.refusal.profMaster', 'A Master\'s work must be a tiered weapon, armor, clothing, or jewelry piece.'),
  'prof-master-lines': () => t('account.refusal.profMasterLines', 'Choose three different lines valid for this piece, with at most one effect.'),
  'prof-master-day': () => t('account.refusal.profMasterDay', 'You have already crafted a Master\'s work today. You can craft another after midnight UTC.'),
  'bad-qty': () => t('account.refusal.badQty', 'The amount must be between 1 and {max} at a time.', { max: WITHDRAW_MAX }),
  'bad-pixels': () => t('account.refusal.badPixels', 'That land could not be read.'),
  'bad-region': () => t('account.refusal.badRegion', 'That region could not be read.'),
  'no-writ': () => t('account.refusal.noWrit', 'That writ is no longer posted.'),
  'writ-taken': () => t('account.refusal.writTaken', 'Someone else has already filled that writ.'),
  'writ-expired': () => t('account.refusal.writExpired', 'That writ has expired.'),
  'writ-cap': () => t('account.refusal.writCap', 'You have filled {max} writs today, the most a day allows.', { max: COURT_WRITS_PER_DAY }),
  'craft-writ-cap': () => t('account.refusal.craftWritCap', 'You have reached the daily limit of {max} crafting writs.', { max: MARKS_FAUCETS.craftWrit.perDay }),
  'craft-writ-filled': () => t('account.refusal.craftWritFilled', 'You have already filled this crafting writ.'),
  'craft-unbrewed': () => t('account.refusal.craftUnbrewed', 'You haven’t brewed enough of that potion yourself. Bottles you found or bought don’t count, so brew them at an alchemy station.'),
  'craft-pieces': () => t('account.refusal.craftPieces', 'Only pieces you made yourself and never sold can fill this writ, and you do not have enough of them.'),
  'craft-goods-gone': () => t('account.refusal.craftGoodsGone', 'Your pack does not hold enough of what this writ asks for.'),
  'prof-spec': () => t('account.refusal.profSpec', 'That specialization is not available for this craft.'),
  'prof-respec-pending': () => t('account.refusal.profRespecPending', 'This craft\'s specialization was changed less than {days} days ago. You can change it again {days} days after the last change.', { days: RESPEC.days }),
  'prof-rate': () => t('account.refusal.profRate', 'You have done too much crafting this hour. Try again later.'),
  'market-closed': () => t('account.refusal.marketClosed', 'The market is not open yet.'),
  'bad-price': () => t('account.refusal.badPrice', 'A price must be between 1 and {max, number} Imperial Argents.', { max: MARKET_PRICE_MAX }),
  'bad-units': () => t('account.refusal.badUnits', 'Quantity must be between 1 and {max, number} units.', { max: MARKET_UNITS_MAX }),
  'bad-provenance': () => t('account.refusal.badProvenance', 'Only crafted pieces that name their maker can be listed on the market.'),
  'bad-wear': () => t('account.refusal.badWear', 'That piece\'s wear could not be checked for the market.'),
  'bad-listing': () => t('account.refusal.badListing', 'That listing could not be read.'),
  'bad-order': () => t('account.refusal.badOrder', 'That order could not be read.'),
  'bad-delivery': () => t('account.refusal.badDelivery', 'That delivery could not be read.'),
  'market-rate': () => t('account.refusal.marketRate', 'You have done too much at the market this hour. Try again later.'),
  'market-gone': () => t('account.refusal.marketGone', 'That is no longer on the market.'),
  'market-own': () => t('account.refusal.marketOwn', 'That is your own. Cancel it from My listings instead.'),
  'market-short': () => t('account.refusal.marketShort', 'There are not that many left.'),
  'market-no-road': () => t('account.refusal.marketNoRoad', 'The couriers do not know the road there yet.'),
  'market-price-moved': () => t('account.refusal.marketPriceMoved', 'Prices have changed since you looked. Look again.'),
  'market-seller-full': () => t('account.refusal.marketSellerFull', 'The seller cannot hold any more Imperial Argents just now.'),
  'market-listings-max': () => t('account.refusal.marketListingsMax', 'You have as many listings up as this board allows ({max}, more in a town with a Market Hall). Cancel one first.', { max: MARKET_LISTINGS_MAX }),
  'market-orders-max': () => t('account.refusal.marketOrdersMax', 'You have {max} buy orders up already. Withdraw one first.', { max: MARKET_ORDERS_MAX }),
  'market-not-yours': () => t('account.refusal.marketNotYours', 'That crafted piece is registered to another owner, so only they can list it as a crafted piece. It stays in your pack, where you can sell it for gold.'),
  'market-listed': () => t('account.refusal.marketListed', 'That piece is on the market already.'),
  'market-order-full': () => t('account.refusal.marketOrderFull', 'The buyer\'s Stores cannot hold that many more.'),
  'market-elsewhere': () => t('account.refusal.marketElsewhere', 'That order can only be filled at a board in its own region.'),
  'market-courier-dear': () => t('account.refusal.marketCourierDear', 'Courier fees to that region would take the entire payout. Fill the order from a closer region, or fill more at once.'),
  'market-taxed-out': () => t('account.refusal.marketTaxedOut', 'Filled alone, that would pay you nothing once the tax is taken. Fill more at once.'),
  'market-other-character': () => t('account.refusal.marketOtherCharacter', 'That is on its way to another of your characters.'),
  'market-on-road': () => t('account.refusal.marketOnRoad', 'The courier has not arrived yet.'),
  'market-not-listable': () => t('account.refusal.marketNotListable', 'That cannot be sold on the market. Arrows go in a quiver.'),
  'market-uncollected': () => t('account.refusal.marketUncollected', 'That piece is still on its way to you. Collect it first.'),
  'market-standing': () => t('account.refusal.marketStanding', 'That piece is placed in a home. Pick it up first.'),
  'market-unyielded': () => t('account.refusal.marketUnyielded', 'Nothing produces that yet, so no one could fill an order for it.'),
  'market-busy': () => t('account.refusal.marketBusy', 'Your last market action is still being settled. Try again in a moment.'),
  'market-gold-realm': () => t('account.refusal.marketGoldRealm', 'Gold changes hands on the market only between characters of the online realm.'),
  'market-currency': () => t('account.refusal.marketCurrency', 'That listing is priced in the other currency. Look again.'),
  'market-gold-goods': () => t('account.refusal.marketGoldGoods', 'Goods bought with gold, or made from goods outside your Stores, can only go to your pack or sell for gold. They cannot be sold for Imperial Argents or used at stations, in crafting, or for writs.'),
  'market-drakes-goods': () => t('account.refusal.marketDrakesGoods', 'Goods bought with Imperial Argents, and items made with them, sell only for Imperial Argents. Items you gathered, or made from your own or gold-bought goods, sell for gold.'),
  'market-gold-none': () => t('account.refusal.marketGoldNone', 'You have no gold waiting from market sales right now.'),
  'market-gold-full': () => t('account.refusal.marketGoldFull', 'The seller cannot hold any more gold from the market just now.'),
  'market-not-good': () => t('account.refusal.marketNotGood', 'That piece cannot be sold on the market.'),
  'market-good-gone': () => t('account.refusal.marketGoodGone', 'That item is no longer in that slot in your pack. Nothing was listed.'),
  'market-piece-gone': () => t('account.refusal.marketPieceGone', 'That crafted item is not loose in your pack or home. Worn, bound, quest, and summoned items do not count. Nothing was traded.'),
  'market-piece-route': () => t('account.refusal.marketPieceRoute', 'That crafted piece is registered to you. List it as a crafted piece instead.'),
  'market-goods-gold': () => t('account.refusal.marketGoodsGold', 'Goods from your pack can only be sold for gold.'),
  'stores-gold': () => t('account.refusal.storesGold', 'Items bought with gold cannot be used there, even from your Stores. Take them to your pack or relist them on the market for gold.'),
  'auction-not-masterwork': () => t('account.refusal.auctionNotMasterwork', 'Only Masterworks can be sold at auction. List it for a set price instead.'),
  'auction-low': () => t('account.refusal.auctionLow', 'Another bid came in first, so the minimum bid is now higher.'),
  'auction-leading': () => t('account.refusal.auctionLeading', 'Your bid already leads.'),
  'auction-bid-standing': () => t('account.refusal.auctionBidStanding', 'This auction already has a bid and cannot be withdrawn.'),
  'auction-moved': () => t('account.refusal.auctionMoved', 'Another bid came in at the same time as yours. Check the auction and bid again if you still want it.'),
  'bad-bid': () => t('account.refusal.badBid', 'Bids must be between 1 and {max, number} Imperial Argents.', { max: AUCTION_BID_MAX }),
  'market-no-record': () => t('account.refusal.marketNoRecord', 'There is no record of that piece, so it cannot be sold or traded.'),
  'piece-kept': () => t('account.refusal.pieceKept', 'That item is still in another trade. Try again in a moment.'),
  'other-character': () => t('account.refusal.otherCharacter', 'That was started by another of your characters. It will settle the next time they open the board.'),
  'piece-held': () => t('account.refusal.pieceHeld', 'That item cannot leave your pack right now. Unequip or unlock it first.'),
  'writs-closed': () => t('account.refusal.writsClosed', 'Company writs and commissions are not open to this account.'),
  'writ-pay': () => t('account.refusal.writPay', 'A company writ can pay at most 1.5 times the material\'s worth per unit.'),
  'writ-budget': () => t('account.refusal.writBudget', 'That exceeds the Officers\' writ budget for this week. The Captain sets it on the Company tab.'),
  'writ-gone': () => t('account.refusal.writGone', 'That writ is no longer posted.'),
  'writ-elsewhere': () => t('account.refusal.writElsewhere', 'That writ must be delivered at the boards in the region where it was posted.'),
  'writ-short': () => t('account.refusal.writShort', 'That writ needs fewer than that now.'),
  'writ-moved': () => t('account.refusal.writMoved', 'Someone else delivered first. Check the writ again.'),
  'seat-not-pledged': () => t('account.refusal.seatNotPledged', 'Your company neither holds that seat nor is pledged to it this week.'),
  'bad-work': () => t('account.refusal.badWork', 'There is no such work.'),
  'fort-not-here': () => t('account.refusal.fortNotHere', 'That work cannot be raised at this seat.'),
  'fort-building': () => t('account.refusal.fortBuilding', 'That work is being raised already.'),
  'fort-max': () => t('account.refusal.fortMax', 'That work has reached its final stage.'),
  'seat-treasury': () => t('account.refusal.seatTreasury', 'The company\'s treasury does not have enough Imperial Argents for that project.'),
  'bad-rid': () => t('account.refusal.badRid', 'That request could not be read. Try again.'),
  'writ-rate': () => t('account.refusal.writRate', 'You have reached the hourly limit for writs and commissions ({posts} posted, {acts} other actions). Try again later.', { posts: WRIT_POSTS_MAX, acts: WRIT_OPS_MAX }),
  'writ-busy': () => t('account.refusal.writBusy', 'Your last writ is still being settled. Try again in a moment.'),
  'guild-writs-max': () => t('account.refusal.guildWritsMax', 'A company can have at most {max} writs posted at once.', { max: GUILD_WRITS_MAX }),
  'guild-stores-full': () => t('account.refusal.guildStoresFull', 'The company Stores can hold at most {max, number} of each material.', { max: GUILD_STORES_MAX }),
  'guild-stores-short': () => t('account.refusal.guildStoresShort', 'The company Stores do not hold that many.'),
  'guild-stores': () => t('account.refusal.guildStores', 'Empty the company Stores first.'),
  'guild-writs': () => t('account.refusal.guildWrits', 'Withdraw all company writs first.'),
  'guild-writ-escrow': () => t('account.refusal.guildWritEscrow', 'Payment from a withdrawn writ or contract is waiting to return to the Imperial Argents treasury, which is full. Withdraw some Imperial Argents from the treasury first.'),
  'motherlode-closed': () => t('account.refusal.motherlodeClosed', 'There is no Motherlode right now. It has not appeared yet, or it is gone.'),
  'motherlode-watch': () => t('account.refusal.motherlodeWatch', 'The Watch did not see you on the Motherlode\'s ground. Stand on it a moment and strike again.'),
  'motherlode-found': () => t('account.refusal.motherlodeFound', 'You have found your Motherlode today. Another breaks ground tomorrow.'),
  'motherlode-full': () => t('account.refusal.motherlodeFull', 'Twenty miners have already struck this Motherlode. It is spent.'),
  'guild-contracts': () => t('account.refusal.guildContracts', 'Withdraw the company\'s contracts first.'),
  'guild-contracts-max': () => t('account.refusal.guildContractsMax', 'A company may have {max} contracts posted at once.', { max: GUILD_CONTRACTS_MAX }),
  'contract-kind': () => t('account.refusal.contractKind', 'A company contract can only pay for defending towns.'),
  'contract-pay': () => t('account.refusal.contractPay', 'A contract must pay between 1 and {max} Imperial Argents per defender.', { max: CONTRACT_PAY_MAX }),
  'contract-deeds': () => t('account.refusal.contractDeeds', 'A contract can pay between 1 and {max} defenders.', { max: CONTRACT_DEEDS_MAX }),
  'contract-gone': () => t('account.refusal.contractGone', 'That contract is no longer posted.'),
  'no-contract': () => t('account.refusal.noContract', 'There is no such contract.'),
  'guild-hall-have': () => t('account.refusal.guildHallHave', 'Your company already has a hall. Sell it first to buy another.'),
  'guild-hall-none': () => t('account.refusal.guildHallNone', 'Your company has no hall.'),
  'guild-hall-moved': () => t('account.refusal.guildHallMoved', 'The hall changed while you were selling it. Look again.'),
  'guild-hall': () => t('account.refusal.guildHall', 'Sell the company\'s hall first.'),
  'guild-seat': () => t('account.refusal.guildSeat', 'Give up every company Charter at the Notice Board of each seat first.'),
  'guild-battle': () => t('account.refusal.guildBattle', 'The company is in a siege or a Tourney this week. It cannot be disbanded until the battle is over.'),
  'guild-patron': () => t('account.refusal.guildPatron', 'The company has bid for a chapter\'s patronage. It cannot be disbanded until the Season opens and the bid is decided.'),
  'hall-item': () => t('account.refusal.hallItem', 'A company hall can only be furnished from the catalog. Personal items cannot be placed there.'),
  'hall-yard': () => t('account.refusal.hallYard', 'Palace grounds cannot be furnished. You can only furnish the Charter Room.'),
  'bad-heraldry': () => t('account.refusal.badHeraldry', 'Those arms are not allowed. The field, border, and any second field color must all differ, and Ash can only be the border. The device must also contrast with the field.'),
  'guild-rename-same': () => t('account.refusal.guildRenameSame', 'That is already the company\'s name and tag.'),
  'guild-name-word': () => t('account.refusal.guildNameWord', 'That company name or tag contains a word that is not allowed.'),
  'guild-rank-word': () => t('account.refusal.guildRankWord', 'That rank name contains a word that is not allowed.'),
  'guild-rename-soon': () => t('account.refusal.guildRenameSoon', 'The company was renamed too recently. You can rename it again 2 weeks after the last change.'),
  'guild-rename-siege': () => t('account.refusal.guildRenameSiege', 'The company is in a siege or a Tourney this week. It cannot be renamed until the battle is over.'),
  'guild-tag-calling': () => t('account.refusal.guildTagCalling', 'The company\'s calling is bound to its tag, so the tag cannot change. The name still can.'),
  'guild-rename-gold': () => t('account.refusal.guildRenameGold', 'A new name costs {cost, number} gold from treasury funds deposited by realm characters, and the treasury does not have enough.', { cost: GUILD_RENAME_GOLD }),
  'guild-rename-moved': () => t('account.refusal.guildRenameMoved', 'The company changed while you were renaming it. No gold was charged. Check the company and try again.'),
  'guild-vault-rank': () => t('account.refusal.guildVaultRank', 'The captain has not granted you that permission for the company vault.'),
  'guild-vault-limit': () => t('account.refusal.guildVaultLimit', 'You have reached the daily vault withdrawal limit set by the captain. Try again tomorrow.'),
  'guild-vault-full': () => t('account.refusal.guildVaultFull', 'The company vault is full. It holds {slots} items, plus {hallSlots} more with a company hall.', { slots: GUILD_VAULT_SLOTS, hallSlots: GUILD_VAULT_HALL_SLOTS }),
  'guild-vault-empty': () => t('account.refusal.guildVaultEmpty', 'That item is no longer in the vault.'),
  'guild-vault-moved': () => t('account.refusal.guildVaultMoved', 'The vault or your inventory changed while you were using it. No items were moved. Check and try again.'),
  'guild-vault': () => t('account.refusal.guildVault', 'Empty the company vault first.'),
  'vault-goods': () => t('account.refusal.vaultGoods', 'That piece cannot go in the vault. It is either no longer in your pack or must stay with its owner (quest items, summoned items, and the Materials Bag).'),
  'bad-vault-item': () => t('account.refusal.badVaultItem', 'The account service could not read that piece.'),
  'bad-vault-count': () => t('account.refusal.badVaultCount', 'That is more than the stack holds.'),
  'bad-vault-slot': () => t('account.refusal.badVaultSlot', 'The account service could not tell which piece that is.'),
  'bad-vault-grant': () => t('account.refusal.badVaultGrant', 'The account service could not read that grant.'),
  'heraldry-same': () => t('account.refusal.heraldrySame', 'That is already your company\'s heraldry.'),
  'heraldry-moved': () => t('account.refusal.heraldryMoved', 'The company heraldry changed while you were editing it. Check it and try again.'),
  'heraldry-drakes': () => t('account.refusal.heraldryDrakes', 'Changing the heraldry costs {cost} Imperial Argents from the company treasury, which does not have enough.', { cost: HERALDRY_CHANGE_DRAKES }),
  'writ-own-guild': () => t('account.refusal.writOwnGuild', 'Officers and the Captain can take from the company Stores, so they cannot deliver to the company\'s own writs.'),
  'guild-stores-mine': () => t('account.refusal.guildStoresMine', 'Members can only withdraw what they deposited. Officers and the Captain can withdraw the rest.'),
  'bad-budget': () => t('account.refusal.badBudget', 'A writ budget must be between 0 and {max, number} Imperial Argents.', { max: MARKS_MAX }),
  'bad-quality': () => t('account.refusal.badQuality', 'Choose a quality from Crude to Masterwork, or none for a piece without quality.'),
  'bad-pay': () => t('account.refusal.badPay', 'A commission must pay between 1 and {max, number} Imperial Argents.', { max: MARKET_PRICE_MAX }),
  'commission-recipe': () => t('account.refusal.commissionRecipe', 'Only pieces the market lists may be commissioned. Arrows and siege works cannot.'),
  'commission-crafter': () => t('account.refusal.commissionCrafter', 'There is no crafter by that name.'),
  'commission-self': () => t('account.refusal.commissionSelf', 'You cannot commission yourself.'),
  'commissions-max': () => t('account.refusal.commissionsMax', 'You can have at most {max} commissions posted at once.', { max: COMMISSIONS_MAX }),
  'commissions-crafter-max': () => t('account.refusal.commissionsCrafterMax', 'That crafter already has the maximum of {max} commissions waiting.', { max: COMMISSIONS_FOR_MAX }),
  'commission-unyielded': () => t('account.refusal.commissionUnyielded', 'The materials for that piece cannot be gathered yet, so no one can make it.'),
  'commission-elsewhere': () => t('account.refusal.commissionElsewhere', 'That commission must be filled at a board in its own region.'),
  'commission-not-yours': () => t('account.refusal.commissionNotYours', 'That commission names another crafter.'),
  'commission-piece': () => t('account.refusal.commissionPiece', 'That piece is not what the commission asks for.'),
  'no-clue': () => t('account.refusal.noClue', 'There is no such clue, or it is not yours to read.'),
  'bad-clue': () => t('account.refusal.badClue', 'Give the clue a title and some words.'),
  'clue-not-yours': () => t('account.refusal.clueNotYours', 'Only the clue\'s author can do that.'),
  'clue-full': () => t('account.refusal.clueFull', 'That clue has as many readers as it can, or you have written as many clues as you can.'),
  'clue-rate': () => t('account.refusal.clueRate', 'You have written too many clues this hour. Try again later.'),
  'clue-no-player': () => t('account.refusal.clueNoPlayer', 'No other registered player goes by that name.'),
  'clue-needs-account': () => t('account.refusal.clueNeedsAccount', 'Register your account to write and keep clues.'),
  'commission-not-made': () => t('account.refusal.commissionNotMade', 'A commission must be filled with a piece you made.'),
  'commission-worn': () => t('account.refusal.commissionWorn', 'That piece is worn. A commission needs a new piece.'),
  'home-crossed': () => t('account.refusal.homeCrossed', 'This home was brought into the realm through customs, so the Imperial bank will not buy it back.'),
  busy: () => t('account.refusal.busy', 'Your previous request is still being processed. Try again in a moment.'),
  server: () => t('account.refusal.server', 'The account service had a problem. Try again.'),
  offline: () => t('account.refusal.offline', 'Could not reach the account service. Check your connection.'),
  maintenance: () => t('account.refusal.maintenance', 'The account service is under maintenance for a minute. Try again shortly.'),
  'too-many-characters': () => t('account.refusal.tooManyCharacters', 'You have reached the limit for online characters on one account. Delete one to make room.'),
  'no-realm-character': () => t('account.refusal.noRealmCharacter', 'That online character is not on this account.'),
  lease: () => t('account.refusal.lease', 'This character is now being played in another tab or on another device.'),
  seq: () => t('account.refusal.seq', 'This character was saved from somewhere else in the meantime. Rejoin to carry on.'),
  'customs-other-account': () => t('account.refusal.customsOtherAccount', 'This character belongs to the account you previously played it online with. Sign in with that account to bring it into the realm.'),
  'customs-never-online': () => t('account.refusal.customsNeverOnline', 'This character has no realm record from before launch (Renown, online home, guild, raid, or cloud backup), so it cannot enter. Create a new online character. If you played it online after launch on an older version, ask on Discord.'),
  'customs-already': () => t('account.refusal.customsAlready', 'That character has already been brought into the realm.'),
  'realm-birth': () => t('account.refusal.realmBirth', 'The realm only accepts characters made in character creation. Delete this one and create it again.'),
  'customs-allowance': () => t('account.refusal.customsAllowance', 'That character is carrying more gold than customs allows. Try bringing the character online again.'),
  'customs-cards': () => t('account.refusal.customsCards', 'That character is carrying more cards than customs allows. Try bringing the character online again.'),
  'ranked-needs-account': () => t('account.refusal.rankedNeedsAccount', 'Ranked games need a registered account.'),
  'bad-deck': () => t('account.refusal.badDeck', 'The table does not accept that deck.'),
  'deck-short': () => t('account.refusal.deckShort', 'Your realm character does not have every card in that deck.'),
  dead: () => t('account.refusal.dead', 'That character has died for good. Their house carries on: play one of its living members.'),
  'no-lineage': () => t('account.refusal.noLineage', 'That family has not been saved to the realm yet. Save your game once, then try again.'),
  'lineage-person': () => t('account.refusal.lineagePerson', 'That family member cannot continue the lineage because they have died, retired, married into the family, or are still a child.'),
  'lineage-played': () => t('account.refusal.lineagePlayed', 'That member of the family already has a character in the realm.'),
  'lineage-model': () => t('account.refusal.lineageModel', 'A family cannot change the death rules it was founded with.'),
  'too-many-lineages': () => t('account.refusal.tooManyLineages', 'You have reached the limit for online families on one account.'),
  'lineage-stale': () => t('account.refusal.lineageStale', 'Your family was updated on another device. Loading those changes and saving again.'),
  'wed-no-line': () => t('account.refusal.wedNoLine', 'Only a character of a house (Project Legacy) can be wed in the realm.'),
  'wed-already': () => t('account.refusal.wedAlready', 'You are already married.'),
  'wed-partner': () => t('account.refusal.wedPartner', 'They cannot marry now. They are already married, do not belong to a house, or are no longer your intended partner.'),
  'lineage-too-large': () => t('account.refusal.lineageTooLarge', 'Your family record has reached the maximum size for one family.'),
  'wed-spent': () => t('account.refusal.wedSpent', 'That wedding proposal is not yours to answer.'),
  'not-dead': () => t('account.refusal.notDead', 'That character has no recorded death in the realm to undo.'),
  'raise-late': () => t('account.refusal.raiseLate', 'It is too late. That death is final now.'),
  'raise-no-line': () => t('account.refusal.raiseNoLine', 'Only a character in a house (Project Legacy) can be resurrected.'),
  'realm-only': () => t('account.refusal.realmOnly', 'Only an online realm character can do that.'),
  'trade-spent': () => t('account.refusal.tradeSpent', 'That trade has already ended. Nothing changed hands.'),
  'realm-needed': () => t('account.refusal.realmNeeded', 'This online character must be in the realm to do that. Rejoin and try again.'),
  'realm-gold': () => t('account.refusal.realmGold', 'This character does not have enough gold in the realm to afford that.'),
  'held': () => t('account.refusal.held', 'A trade or purchase is being settled. Try again in a moment.'),
  'left': () => t('account.refusal.left', 'You left the realm.'),
  'unknown': () => t('account.refusal.unknown', 'The realm did not answer. Join again to see how it ended.'),
  ambiguous: () => t('account.refusal.ambiguous', 'More than one account has that name. Use the account ID instead.'),
  'chapters-closed': () => t('account.refusal.chaptersClosed', 'The realm is not tracking guild standing yet.'),
  'roll-seed': () => t('account.refusal.rollSeed', 'Your standing with the guilds could not be read. The game may need updating.'),
  'roll-claim': () => t('account.refusal.rollClaim', 'Your standing with the guilds could not be sent. The game may need updating.'),
  'roll-unseeded': () => t('account.refusal.rollUnseeded', 'The realm has not read your standing with the guilds yet. It will try again.'),
  'roll-busy': () => t('account.refusal.rollBusy', 'Your guild standing is already being updated. The game will try again shortly.'),
  'halls-need-account': () => t('account.refusal.hallsNeedAccount', 'Only registered accounts can report company halls in a town.'),
  'towns-need-account': () => t('account.refusal.townsNeedAccount', 'Only registered accounts can report towns and their visits.'),
  'bad-town': () => t('account.refusal.badTown', 'That town could not be read.'),
  'towns-rate': () => t('account.refusal.townsRate', 'You have reported too many towns this hour. Try again later.'),
  'towns-closed': () => t('account.refusal.townsClosed', 'The town economy is closed for now.'),
  'town-unwalked': () => t('account.refusal.townUnwalked', 'Walk a town\'s streets before you report it.'),
  'bad-hall': () => t('account.refusal.badHall', 'That town\'s company halls could not be read. The game may need updating.'),
  'halls-rate': () => t('account.refusal.hallsRate', 'You have reached the hourly limit for reporting company halls. Try again later.'),
  'roll-rate': () => t('account.refusal.rollRate', 'Your standing with the guilds has been updated too often this hour. It will be sent again later.'),
  'hall-struck': () => t('account.refusal.hallStruck', 'The company halls reported for that town were removed from the record.'),
  'not-master': () => t('account.refusal.notMaster', 'Only the chapter\'s Master can set its Focus.'),
  'no-focus': () => t('account.refusal.noFocus', 'That is not a valid Focus for this guild.'),
  'no-event': () => t('account.refusal.noEvent', 'The chapter has nothing to back this Season.'),
  'no-side': () => t('account.refusal.noSide', 'That is not a valid side to back.'),
  closed: () => t('account.refusal.closed', 'That has already been decided.'),
  'not-member': () => t('account.refusal.notMember', 'Only an active member of the guild may back its chapter.'),
  'no-season': () => t('account.refusal.noSeason', 'No Season is active yet, so there is no patronage to bid on.'),
  'no-chapter': () => t('account.refusal.noChapter', 'There is no chapter there whose patronage a company may bid for.'),
  'patron-low': () => t('account.refusal.patronLow', 'A patronage bid must be at least 1,000 Imperial Argents and higher than your company\'s previous bid.'),
  'cards-realm': () => t('account.refusal.cardsRealm', 'Only an online realm character can play at a card table for gold.'),
  'sea-bounty-realm': () => t('account.refusal.seaBountyRealm', 'Only an online realm character can post or collect a bounty.'),
  'sea-bounty-gold': () => t('account.refusal.seaBountyGold', 'A bounty must be between {min} and {max} gold.', { min: SEA_BOUNTY_MIN.toLocaleString('en-US'), max: SEA_BOUNTY_MAX.toLocaleString('en-US') }),
  'sea-bounty-target': () => t('account.refusal.seaBountyTarget', 'There is no such captain on the board.'),
  'sea-bounty-self': () => t('account.refusal.seaBountySelf', 'You cannot put a bounty on yourself or on another character on your account.'),
  'sea-bounty-not-wanted': () => t('account.refusal.seaBountyNotWanted', 'That captain is no longer wanted.'),
  'sea-bounty-failed': () => t('account.refusal.seaBountyFailed', 'The harbormaster could not record that. Try again in a moment.'),
  'sea-prize-realm': () => t('account.refusal.seaPrizeRealm', 'Only an online realm character can take a prize from a wreck.'),
  'sea-prize-moved': () => t('account.refusal.seaPrizeMoved', 'Those goods were already taken. Look at the board again.'),
  'crew-bad': () => t('account.refusal.crewBad', 'The crewmaster does not know that sailor.'),
  'crew-day': () => t('account.refusal.crewDay', 'The crewmaster has started a new day\'s roster. Look at the table again.'),
  'crew-taken': () => t('account.refusal.crewTaken', 'That sailor has signed on elsewhere.'),
  'crew-many': () => t('account.refusal.crewMany', 'You have signed on as many sailors as you can today. Come back tomorrow.'),
  'cards-closed': () => t('account.refusal.cardsClosed', 'The realm is not holding stakes for card tables right now. Try again later.'),
  'cards-stake-paid': () => t('account.refusal.cardsStakePaid', 'That stake has already been settled.'),
  'bad-table': () => t('account.refusal.badTable', 'The account service could not read that card table.'),
  'bad-stakes': () => t('account.refusal.badStakes', 'That table does not play at those stakes.'),
  'bad-buy-in': () => t('account.refusal.badBuyIn', 'A buy-in at that table must be between 20 and 100 big blinds.'),
  'cards-stake-failed': () => t('account.refusal.cardsStakeFailed', 'The stake could not be held. Try again.'),
  'cards-receipt': () => t('account.refusal.cardsReceipt', 'The table\'s cash-out could not be read.'),
  'cards-not-yours': () => t('account.refusal.cardsNotYours', 'That cash-out belongs to another account.'),
  'cards-no-stake': () => t('account.refusal.cardsNoStake', 'The realm holds no stake for that cash-out.'),
  'cards-other-character': () => t('account.refusal.cardsOtherCharacter', 'That cash-out belongs to another of your characters and can only be paid to the one who staked it.'),
  'cards-cashout-failed': () => t('account.refusal.cardsCashoutFailed', 'The cash-out could not be paid. Try again.'),
  'cards-held': () => t('account.refusal.cardsHeld', 'This character has gold staked at a card table. Collect it before deleting the character.'),
  'sea-held': () => t('account.refusal.seaHeld', 'Bounties, prizes, or hold goods are waiting for this character at a freeport. Collect them before deleting this character.'),
  'trade-held': () => tradeHeldSaid() ?? t('account.refusal.tradeHeld', 'This character\'s trading, gathering, and crafting are frozen. The notice shown when they were frozen explains why and until when.'),
  'record-unjudged': () => t('account.refusal.recordUnjudged', 'The realm has not checked this character\'s latest save yet. Play a moment and try again.'),
  // BUNNYFALL: Legend ranks (server-account/src/legend.js)
  'legend-guest': () => t('account.refusal.legendGuest', 'Legend ranks need a registered account. Add a username and password first.'),
  'legend-character': () => t('account.refusal.legendCharacter', 'The account service could not tell which character finished that chapter.'),
  'legend-chapter': () => t('account.refusal.legendChapter', 'The account service does not know that chapter of The Legend of the Bay.'),
  'legend-order': () => t('account.refusal.legendOrder', 'This character has not finished the chapter before that one.'),
  'legend-gate': () => t('account.refusal.legendGate', 'This character has not reached that chapter\'s Renown yet. You can still help a party through it, but your own rank waits until you reach it.'),
  'progress-seat': () => t('account.refusal.progressSeat', 'Only your active realm character can earn that, and this character is now open on another device. Reopen the character here to keep earning.'),
  'lineage-law': () => t('account.refusal.lineageLaw', 'The realm could not accept that change to your family record, so it will keep its saved copy.'),
  'progress-play': () => t('account.refusal.progressPlay', 'You have reached the earning limit for your current playtime. Keep playing to unlock more.'),
  'piece-dupe': () => t('account.refusal.pieceDupe', 'Duplicate copies of that item were found in the realm. It cannot be traded, sold, or stored for other players.'),
  'piece-claimed': () => t('account.refusal.pieceClaimed', 'Another character in the realm also has that item on record. Wait a few minutes while the realm settles who owns it.'),
  'piece-legacy': () => t('account.refusal.pieceLegacy', 'That item was brought into the realm from a classic save through customs. It remains yours, but it cannot be traded.'),
  'service-moved': () => t('account.refusal.serviceMoved', 'That character\'s record changed after its last clean save, so it cannot be rolled back.'),
  'no-clean': () => t('account.refusal.noClean', 'That character has no clean save on record to roll back to.'),
  'firm-closed': () => t('account.refusal.firmClosed', 'The Firmament isn\'t available to you right now.'),
  'ql-closed': () => t('account.refusal.qlClosed', 'Questline rewards are not available to you right now.'),
  'ql-body': () => t('account.refusal.qlBody', 'That questline step could not be claimed.'),
  'firm-character': () => t('account.refusal.firmCharacter', 'This character could not be found for the Firmament. Try again.'),
  'firm-rid': () => t('account.refusal.firmRid', 'That request could not be read. Try again.'),
  'firm-key': () => t('account.refusal.firmKey', 'One of those stars is unknown.'),
  'firm-start': () => t('account.refusal.firmStart', 'Choose a birthsign first.'),
  'firm-path': () => t('account.refusal.firmPath', 'One of those stars has no path back to your birthsign.'),
  'firm-points': () => t('account.refusal.firmPoints', 'You do not have enough points.'),
  'firm-rate': () => t('account.refusal.firmRate', 'Too many changes this hour. Try again later.'),
  'firm-stale': () => t('account.refusal.firmStale', 'Your stars changed in another session. Check them and try again.'),
  'firm-respec-empty': () => t('account.refusal.firmRespecEmpty', 'You have not learned any stars yet.'),
  'firm-respec-price': () => t('account.refusal.firmRespecPrice', 'The price of a respec changed. Check it and try again.'),
  'repair-no-faction': () => t('account.refusal.repairNoFaction', 'That faction was not found in this character\'s record, so nothing was repaired.'),
  'repair-not-set': () => t('account.refusal.repairNotSet', 'That faction does not have that flag set on this character, so nothing was repaired. Make sure you selected the right character.'),
  'mend-not-negative': () => t('account.refusal.mendNotNegative', 'That character\'s gold is not below zero, so nothing was mended. Check that it is the right character.'),
  'mend-moved': () => t('account.refusal.mendMoved', 'That character\'s gold changed since the findings were loaded, so nothing was mended. Reload the findings and try again.'),
  'repair-ticket': () => t('account.refusal.repairTicket', 'That ticket has already been used for another fix on this character, so nothing was changed. Use a new ticket.'),
  'block-self': () => t('account.refusal.blockSelf', 'You cannot block yourself.'),
  'blocks-full': () => t('account.refusal.blocksFull', 'Your block list is full. Unblock someone first.'),
  'conduct-stale': () => t('account.refusal.conductStale', 'The Code of Conduct has changed. Read it again.'),
  'report-self': () => t('account.refusal.reportSelf', 'You cannot report yourself.'),
  'report-closed': () => t('account.refusal.reportClosed', 'Reporting is not available on this server yet.'),
  'report-unwitnessed': () => t('account.refusal.reportUnwitnessed', 'Those lines could not be matched to what was said in chat, so nothing was sent.'),
  'report-shape': () => t('account.refusal.reportShape', 'That report could not be read.'),
  'report-reason': () => t('account.refusal.reportReason', 'Choose why you are reporting them.'),
  'report-stale': () => t('account.refusal.reportStale', 'Those lines are too old to report.'),
  'report-no-line': () => t('account.refusal.reportNoLine', 'There are no chat lines from that player to report. You can only report lines you saw while online.'),
  'bad-days': banRangeText,
  banned: () => (_banHeard ? bannedText(_banHeard.until, _banHeard.reason) : t('account.refusal.banned', 'This account is banned.')),
  'no-case': () => t('account.refusal.noCase', 'That player has no open case.'),
  'not-banned': () => t('account.refusal.notBanned', 'That account is not banned.'),
  'staff-claimed': () => t('account.refusal.staffClaimed', 'Another staff member has taken that case in the staff panel.'),
  'case-acted': () => t('account.refusal.caseActed', 'Another moderator is acting on that case right now.'),
  'case-closed': () => t('account.refusal.caseClosed', 'That case is already closed.'),
  'admin-sanction': () => t('account.refusal.adminSanction', 'An Admin set this. Only an Admin can lift or shorten it.'),
  'bad-click': () => t('account.refusal.badClick', 'That request was not sent properly. Try again.'),
  frozen: () => t('account.refusal.frozen', 'Your account is frozen by staff. You can still talk to staff in the Staff tab.'),
  'market-seller-frozen': () => t('account.refusal.marketSellerFrozen', 'That seller\'s goods are on hold for now.'),
  'fallen-frozen': () => t('account.refusal.fallenFrozen', 'That player\'s account is frozen by staff. Nothing can be taken from them.'),
  'bad-text': () => t('account.refusal.badText', 'Write something to send.'),
  'no-thread': () => t('account.refusal.noThread', 'There is no staff chat open for you right now.'),
  'hunt-need-account': () => t('account.refusal.huntNeedAccount', 'Only registered accounts can earn a hunter rank.'),
  'hunt-character': () => t('account.refusal.huntCharacter', 'That character does not have a hunter rank.'),
  'hunt-rate': () => t('account.refusal.huntRate', 'Too many bounty reports at once. Try again later.'),
  'hunt-id': () => t('account.refusal.huntId', 'That bounty notice cannot be read.'),
  'hunt-late': () => t('account.refusal.huntLate', 'That bounty is too old to count.'),
  'hunt-early': () => t('account.refusal.huntEarly', 'That bounty has not been posted yet.'),
  'hunt-tier': () => t('account.refusal.huntTier', 'That bounty is not for your level.'),
  'hunt-rung': () => t('account.refusal.huntRung', 'Named beasts are only posted to Stalkers and above.'),
};
let _banHeard = /** @type {{ until: number, reason: string|null } | null} */ (null);
export const REFUSALS = /** @type {Readonly<Record<string, string>>} */ (localizedTable(REFUSAL_WORDS));

export const accountRefusalText = (error) => REFUSALS[error] ?? REFUSALS.server;

export const NAME_WHY_TEXT = Object.freeze({
  email: 'it looks like an email address, which is never shown to other players',
  long: `it is longer than ${NAME_MAX} characters`,
  letters: 'it uses characters an online name cannot have (only plain letters, digits, spaces and punctuation)',
  refused: 'the name filter blocks it',
  taken: 'it is another player\'s username',
});
export function nameWhyText(who) {
  const why = who?.nameWhy;
  if (typeof why !== 'string' || !why) return null;
  const reason = why === 'refused' && typeof who.nameWord === 'string' && who.nameWord ? `the name filter reads it as "${who.nameWord}"` : (NAME_WHY_TEXT[why] ?? 'it cannot be used online');
  return `Your character's name cannot be shown online: ${reason}. Others see you as ${who.name}.`;
}

export const handleShapeOk = (handle) => typeof handle === 'string' && HANDLE_RE.test(handle);

// The bookmark is held in memory only and belongs to the session secret it was earned under: a sign-in or a new
// guest starts with none.
export const D1_BOOKMARK_RE = /^[0-9A-Za-z][0-9A-Za-z-]{0,159}$/;
// Must equal REPLICA_ROUTES in server-account/src/service.js. Every other call forgets the bookmark before it is
// sent and when it is answered, and an answer to a read sent before a forget is never stored.
export const D1_BOOKMARK_READS = new Map([
  ['/v1/auth/token', 'POST'],
  ['/v1/heartbeat', 'POST'],
  ['/v1/account', 'GET'],
  ['/v1/realm', 'GET'],
  ['/v1/prof/state', 'POST'],
  ['/v1/prof/motherlodes', 'POST'],
  ['/v1/homes/town', 'POST'],
  ['/v1/homes/towns', 'POST'],
  ['/v1/homes/mine', 'POST'],
  ['/v1/homes/rooms', 'POST'],
  ['/v1/homes/decor', 'POST'],
  ['/v1/prof/pixels', 'POST'],
  ['/v1/market/vendors', 'POST'],
  ['/v1/marks/balance', 'POST'],
  ['/v1/guilds/invites', 'POST'],
  ['/v1/realm/lineages', 'POST'],
  ['/v1/realm/unions', 'POST'],
  ['/v1/saves', 'GET'],
  ['/v1/arena/board', 'POST'],
  ['/v1/festival/town', 'POST'],
]);
let _d1Mark = { secret: null, mark: null };
let _d1Era = 0;
// Positions order by their first 26 characters; any other shape is taken as newest.
const D1_POSITION_RE = /^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-/;
const newerMark = (/** @type {string} */ a, /** @type {string} */ b) => !(D1_POSITION_RE.test(a) && D1_POSITION_RE.test(b)) || a.slice(0, 26) >= b.slice(0, 26);
export function d1BookmarkFor(/** @type {string|null} */ secret) { return secret && _d1Mark.secret === secret ? _d1Mark.mark : null; }
export function noteD1Bookmark(/** @type {string|null} */ secret, /** @type {unknown} */ mark) {
  if (!secret || typeof mark !== 'string' || !D1_BOOKMARK_RE.test(mark)) return;
  if (_d1Mark.secret !== secret || !_d1Mark.mark || newerMark(mark, _d1Mark.mark)) _d1Mark = { secret, mark };
}
// Doors that write to the service outside call forget the bookmark before and after the write (realmAsk in
// src/saves/realmSaves.js, ask in src/saves/cloudSaves.js).
export function forgetD1Bookmark() { _d1Mark = { secret: null, mark: null }; _d1Era += 1; }

// The pass is sent only with the secret it was minted for, and only after an answer has handed one. A service
// from before the pass rejects the header in preflight.
let _pass = { secret: /** @type {string|null} */ (null), pass: /** @type {string|null} */ (null) };
export function sessionPassFor(/** @type {string|null} */ secret) { return secret && _pass.secret === secret ? _pass.pass : null; }
export function noteSessionPass(/** @type {string|null} */ secret, /** @type {any} */ res) {
  let p = null;
  try { p = res?.headers?.get?.(SESSION_PASS_HEADER) ?? null; } catch { p = null; }
  if (secret && typeof p === 'string' && p) _pass = { secret, pass: p };
}
export function forgetSessionPass() { _pass = { secret: null, pass: null }; }
const PASS_MOVES = new Set(['/v1/auth/register', '/v1/auth/login', '/v1/auth/recover', '/v1/auth/guest', '/v1/auth/logout', '/v1/account/password']);
export const passKeptThrough = (/** @type {any} */ e) => e?.name === 'TimeoutError' || e?.name === 'AbortError';

let _busy = { n: 0, until: 0 };
export function _resetBusyForTests() { _busy = { n: 0, until: 0 }; }
export const busyUntil = () => _busy.until;
const holdFor = (/** @type {number} */ ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
// A call that left before the last hold ran out is the stall that hold already answered, so it is not a new
// overload word.
const busyAgain = (/** @type {number} */ sentAt) => sentAt >= _busy.until;

const _homeOrderEars = new Set();
/** @param {(order: string) => void} ear */
export function onHomeOrders(ear) { _homeOrderEars.add(ear); return () => { _homeOrderEars.delete(ear); }; }
function heardHomeOrders(/** @type {any} */ data) {
  if (!Array.isArray(data?.homeOrders)) return;
  for (const order of data.homeOrders) {
    if (typeof order !== 'string' || !order) continue;
    for (const ear of [..._homeOrderEars]) { try { ear(order); } catch { } }
  }
}

export async function call({ fetch, base = DEFAULT_ACCOUNT_SERVICE, secret = null, keepalive = false, now = Date.now, rand = Math.random, hold = holdFor }, path, body = null) {
  const headers = { accept: 'application/json' };
  if (body) headers['content-type'] = 'application/json';
  // The only place a credential is sent: there is no ?secret= branch.
  if (secret) headers.authorization = `Bearer ${secret}`;
  const method = body ? 'POST' : 'GET';
  if (busyRead(path, method) && now() < _busy.until) {
    await hold(BUSY_HOLD_MS);
    return { ok: false, error: 'server', status: 503, busy: true };
  }
  const read = D1_BOOKMARK_READS.get(path) === method;
  if (!read) forgetD1Bookmark();
  const era = _d1Era;
  const mark = d1BookmarkFor(secret);
  if (mark) headers['x-d1-bookmark'] = mark;
  const pass = sessionPassFor(secret);
  if (pass) headers[SESSION_PASS_HEADER] = pass;

  let res;
  const sentAt = now();
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      ...(keepalive ? { keepalive: true } : {}),
    });
  } catch (e) {
    forgetD1Bookmark();
    if (!passKeptThrough(e)) forgetSessionPass();
    if (e?.name === 'TimeoutError' && busyRead(path, method) && busyAgain(sentAt)) {
      const n = _busy.n + 1;
      _busy = { n, until: now() + busyWaitMs(n, rand()) };
    }
    return { ok: false, error: 'offline' };
  }
  if (PASS_MOVES.has(path)) forgetSessionPass(); else noteSessionPass(secret, res);

  let said = null;
  try { said = res.headers?.get?.('x-d1-bookmark') ?? null; } catch { said = null; }
  if (!read) forgetD1Bookmark();
  else if (era === _d1Era) {
    if (said == null) { if (_d1Mark.secret === secret) forgetD1Bookmark(); } else noteD1Bookmark(secret, said);
  }
  let data = null, parsed = false;
  try { data = await res.json(); parsed = true; } catch { data = null; }

  if (!res.ok) {
    if (data?.error === 'auth') forgetSessionPass();
    if (busyAnswer(res.status, typeof data?.error === 'string' ? data.error : 'server')) {
      let after = null;
      try { after = res.headers?.get?.('retry-after') ?? null; } catch { after = null; }
      const again = busyAgain(sentAt);
      const n = again ? _busy.n + 1 : _busy.n;
      _busy = { n, until: Math.max(_busy.until, now() + Math.max(again ? busyWaitMs(n, rand()) : 0, retryAfterMs(after))) };
    }
    return { ok: false, error: typeof data?.error === 'string' ? data.error : 'server', ...(typeof data?.why === 'string' ? { why: data.why } : {}), ...(Number.isSafeInteger(data?.seq) ? { seq: data.seq } : {}), ...(Number.isSafeInteger(data?.at) ? { at: data.at } : {}), ...(typeof data?.card === 'string' ? { card: data.card } : {}),
      ...(Number.isSafeInteger(data?.position) ? { position: data.position } : {}), ...(Number.isSafeInteger(data?.wait) ? { wait: data.wait } : {}),
      ...(Array.isArray(data?.keeps) ? { keeps: data.keeps.filter((k) => typeof k === 'string').slice(0, 16) } : {}),
      ...(Number.isSafeInteger(data?.cakes) ? { cakes: data.cakes } : {}), ...(Number.isSafeInteger(data?.bowls) ? { bowls: data.bowls } : {}),
      ...(Array.isArray(data?.matches) ? { matches: data.matches.slice(0, 9), ...(data.more === true ? { more: true } : {}) } : {}),
      ...(Number.isSafeInteger(data?.balance) ? { balance: data.balance } : {}),
      ...(Number.isSafeInteger(data?.max) ? { max: data.max } : {}),
      ...(data?.error === 'counter-cooldown' && Number.isSafeInteger(data?.until) ? { until: data.until } : {}),
      ...(data?.error === 'banned' ? heardBan(data) : {}),
      status: res.status };
  }
  // A 2xx with no readable body (except 204) is reported as offline, so a stored act is asked again with its own
  // id.
  if (!parsed && res.status !== 204) { forgetD1Bookmark(); return { ok: false, error: 'offline', unknown: true, status: res.status }; }
  _busy = { n: 0, until: _busy.until };
  heardHomeOrders(data);
  return { ok: true, data, status: res.status };
}

/** @param {any} data */
function heardBan(data) {
  const until = Number.isSafeInteger(data?.until) && data.until > 0 ? data.until : 0;
  const reason = typeof data?.reason === 'string' && data.reason.trim() ? data.reason.trim().slice(0, 200) : null;
  _banHeard = until ? { until, reason } : null;
  return until ? { until, ...(reason ? { reason } : {}) } : {};
}

const legalFields = (accepted) => (accepted ? { terms: accepted.terms, privacy: accepted.privacy } : {});

export const openGuest = (io, label = null, accepted = null) => call(io, '/v1/auth/guest', { label, ...legalFields(accepted) });

export const register = (io, handle, password, accepted = null) =>
  call(io, '/v1/auth/register', { handle, password, ...legalFields(accepted), set: true });

export const login = (io, handle, password, label = null) => call(io, '/v1/auth/login', { handle, password, label });

export const recover = (io, handle, code, password) => call(io, '/v1/auth/recover', { handle, code, password, set: true });

export const readAccount = (io) => call(io, '/v1/account');

export const changePassword = (io, oldPassword, password) =>
  call(io, '/v1/account/password', { oldPassword, password });

export const newRecoveryCodes = (io, password, code) => call(io, '/v1/account/recovery-codes', { password, code });

export const setEmail = (io, email) => call(io, '/v1/account/email', { email: email || null });

export const logout = (io, all = false) => call(io, '/v1/auth/logout', { all });

export const equipTitle = (io, title) => call(io, '/v1/account/title', { title: title ?? null });
export const equipAura = (io, aura) => call(io, '/v1/account/aura', { aura: aura ?? null });
export const equipIcon = (io, icon) => call(io, '/v1/account/icon', { icon: icon ?? null });
export const equipGlyph = (io, glyph, on) => call(io, '/v1/account/glyph', { glyph, on: !!on });
export const chooseNameAs = (io, as) => call(io, '/v1/account/name', { as });
export const nyxFound = (io, n = 1) => call(io, '/v1/nyx/found', { n });
export const nyxExchange = (io, n = 0) => call(io, '/v1/nyx/exchange', { n });
export const territoriesRead = (io) => call(io, '/v1/territories', {});
export const charterFound = (io, body) => call(io, '/v1/charters/found', body);
export const charterInvite = (io, body) => call(io, '/v1/charters/invite', body);
export const charterAnswer = (io, body) => call(io, '/v1/charters/answer', body);
export const charterLeave = (io, body) => call(io, '/v1/charters/leave', body);
export const blightRead = (io) => call(io, '/v1/blight', {});
export const blightPush = (io, raid, sector) => call(io, '/v1/blight/push', { raid, sector });
export const eliteDungeonsRead = (io) => call(io, '/v1/elite-dungeons', {});
export const eliteDungeonSummon = (io, key) => call(io, '/v1/elite-dungeons/summon', { key });
export const eliteDungeonClear = (io, key) => call(io, '/v1/elite-dungeons/clear', { key });
export const garrisonsRead = (io, character) => call(io, '/v1/garrisons', { character });
export const garrisonRecruit = (io, body) => call(io, '/v1/garrisons/recruit', body);
export const garrisonOrders = (io, body) => call(io, '/v1/garrisons/orders', body);
export const garrisonDismiss = (io, body) => call(io, '/v1/garrisons/dismiss', body);
export const farmsRead = (io, character, places = []) => call(io, '/v1/farms', places.length ? { character, places } : { character });
export const farmBuy = (io, body) => call(io, '/v1/farms/buy', body);
export const farmCrop = (io, body) => call(io, '/v1/farms/crop', body);
export const farmRelease = (io, body) => call(io, '/v1/farms/release', body);
export const farmChore = (io, body) => call(io, '/v1/farms/chore', body);
export const callingRead = (io, character) => call(io, '/v1/calling', { character });   // BUNNYFALL: Company callings (net/callingLaw.js)
export const callingHallRead = (io, tag) => call(io, '/v1/calling/hall', { tag });
export const callingChapterDone = (io, body) => call(io, '/v1/calling/chapter', body);
export const callingActDo = (io, body) => call(io, '/v1/calling/act', body);   // BUNNYFALL: a member's act on their Company's calling work (callingWork.js)
export const farmGardenAct = (io, body) => call(io, '/v1/farms/garden', body);
export const farmMarketAct = (io, body) => call(io, '/v1/farms/market', body);
export const farmPalAct = (io, body) => call(io, '/v1/farms/pal', body);   // BUNNYFALL: critter friends (world/critters/palFarm.js)
export const staffVanish = (io, on = undefined) => call(io, '/v1/staffcmd/vanish', typeof on === 'boolean' ? { on } : {});
export const staffGreed = (io, body) => call(io, '/v1/staffcmd/greed', body);
export const greedMine = (io) => call(io, '/v1/greed/mine', {});
export const greedClaim = (io, id) => call(io, '/v1/greed/claim', { id });
export const skinsMine = (io) => call(io, '/v1/skins/mine', {});
export const skinsUpload = (io, body) => call(io, '/v1/skins/upload', body);
export const skinsDelete = (io, id) => call(io, '/v1/skins/delete', { id });
export const skinsWear = (io, id) => call(io, '/v1/skins/wear', { id: id ?? null });
export const skinLooksGet = (io, character) => call(io, '/v1/skins/looks/get', { character });
export const skinLooksSet = (io, { character, default: def, rules }) => call(io, '/v1/skins/looks/set', { character, default: def ?? null, rules });
export const skinsGet = (io, id) => call(io, '/v1/skins/get', { id });
export const nyxTotal = (io) => call(io, '/v1/nyx/total', {});
export const cannonStatus = (io) => call(io, '/v1/cannon', {});
export const cannonGive = (io, material, n) => call(io, '/v1/cannon/give', { material, n });
/** BUNNYFALL: the Sentinel garrison event - the bar as it stands (server-account/src/sentinel.js). `pct` is null while the bar is dark. */
export const sentinelStatus = (io) => call(io, '/v1/sentinel', {});
/** BUNNYFALL: arms or armor given to the noble: `side` 'stay' or 'leave', `n` pieces - the bar after it, and `taken`. */
export const sentinelGive = (io, side, n) => call(io, '/v1/sentinel/give', { side, n });
/** BUNNYFALL: a buy in the Sentinel event shop: `offer` a net/sentinelLaw.js SENTINEL_OFFERS id - answers `{ ok, offer, mine }` once the tokens are taken. */
export const sentinelBuy = (io, offer) => call(io, '/v1/sentinel/buy', { offer });
export const redeemHonorAura = (io, honorProof) => call(io, '/v1/account/insignia', { item: 'aura:hearthfire', honorProof });
export const buyInsignia = (io, item, rid = null) => call(io, '/v1/account/insignia', rid ? { item, rid } : { item });
export const settleBrokerSale = (io, body) => (io ? call(io, '/v1/broker/settle', body) : Promise.resolve({ ok: false, error: 'no-session' }));
export const unlinkPatreon = (io) => call(io, '/v1/patreon/unlink', {});

export const beatPlay = (io) => call(io, '/v1/account/played', {});

export const muteAccount = (io, target, minutes) => call(io, '/v1/mod/mute', { target, minutes });

export const safetyBlocks = (io) => call(io, '/v1/safety/blocks', {});
export const safetyBlock = (io, target) => call(io, '/v1/safety/block', { target });
export const safetyUnblock = (io, target) => call(io, '/v1/safety/unblock', { target });
export const safetyReport = (io, { target, reason, note = '', lines }) => call(io, '/v1/safety/report', { target, reason, note, lines });
export const safetyConduct = (io, v) => call(io, '/v1/safety/conduct', { v });
export const modBan = (io, who, days, reason = '') => call(io, '/v1/mod/ban', { ...who, days, ...(reason ? { reason } : {}) });
export const modUnban = (io, who) => call(io, '/v1/mod/unban', { ...who });
export const modStrikes = (io, who) => call(io, '/v1/mod/strikes', { ...who });
export const modCases = (io) => call(io, '/v1/mod/cases', {});
export const modCase = (io, who) => call(io, '/v1/mod/case', { ...who });
export const modDismiss = (io, who) => call(io, '/v1/mod/dismiss', { ...who });

export const mintIdentity = (io, character = null) => call(io, '/v1/auth/token', character ? { character, guild: true } : {});

export function storedSession(storage) {
  try {
    const raw = storage?.getItem?.(SESSION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return typeof v?.secret === 'string' && v.secret ? v : null;
  } catch { return null; }
}

export function keepSession(storage, { id, name, kind, sessionId, secret, glyphs, aura, icon, nameAsAt }) {
  try {
    storage?.setItem?.(SESSION_KEY, JSON.stringify({ id, name, kind, sessionId, secret, glyphs, aura, icon, nameAsAt }));
    return true;
  } catch { return false; }
}

/** @param {any} storage
 * @param {{ name?: string, kind?: string, glyphs?: string[], glyphsOff?: string[], aura?: string|null, icon?: string|null, nameAsAt?: number, secret?: string }} [who] */
export function adoptIdentity(storage, { name, kind, glyphs, glyphsOff, aura, icon, nameAsAt, secret } = {}) {
  const was = storedSession(storage);
  if (!was) return false;
  if (typeof secret === 'string' && was.secret !== secret) return false;
  const next = { ...was };
  if (typeof name === 'string' && name) next.name = name;
  if (kind === 'guest' || kind === 'linked') next.kind = kind;
  const off = Array.isArray(glyphsOff) ? glyphsOff : [];
  if (Array.isArray(glyphs)) next.glyphs = glyphs.filter((g) => typeof g === 'string' && g.length <= 24 && !off.includes(g)).slice(0, 16);
  if (aura !== undefined) next.aura = typeof aura === 'string' && AURAS.includes(aura) ? aura : null;
  if (icon !== undefined) next.icon = typeof icon === 'string' && ICONS.includes(icon) ? icon : null;
  if (Number.isSafeInteger(nameAsAt) && nameAsAt > 0 && !(Number.isSafeInteger(was.nameAsAt) && was.nameAsAt >= nameAsAt)) next.nameAsAt = nameAsAt;
  const sameGlyphs = (next.glyphs ?? []).join('+') === (was.glyphs ?? []).join('+');
  const sameAura = (next.aura ?? null) === (was.aura ?? null) && (next.icon ?? null) === (was.icon ?? null);
  // Nothing is written when nothing changed: a storage write is an event every open tab hears.
  if (next.name === was.name && next.kind === was.kind && sameGlyphs && sameAura && next.nameAsAt === was.nameAsAt) return false;
  return keepSession(storage, next);
}

export function forgetSession(storage) {
  forgetSessionPass();
  try { storage?.removeItem?.(SESSION_KEY); return true; } catch { return false; }
}

// A relay room spends a token once, so one token can open several rooms of a connect. The reuse window stays well
// under MAX_TTL_S.
export const TOKEN_REUSE_MS = 60_000;

// A failed mint doubles its wait up to MINT_COOL_MAX_MS, with jitter; a queue answer holds its own wait.
export const MINT_COOL_MS = 2_000;
export const MINT_COOL_MAX_MS = 60_000;

// Equal to ADMIT_WAIT_MIN_MS and ADMIT_WAIT_MAX_MS in server-account/src/admit.js, which the client never
// imports.
export const MINT_LINE_WAIT_MIN_MS = 1_000;
export const MINT_LINE_WAIT_MAX_MS = 30_000;
export const MINT_LINE_JITTER = 0.1;
export const lineHoldMs = (/** @type {unknown} */ wait, rand = Math.random) => {
  const told = Math.min(MINT_LINE_WAIT_MAX_MS, Math.max(MINT_LINE_WAIT_MIN_MS, typeof wait === 'number' && Number.isFinite(wait) ? wait : MINT_LINE_WAIT_MIN_MS));
  return Math.min(MINT_LINE_WAIT_MAX_MS, Math.round(told * (1 + MINT_LINE_JITTER * rand())));
};

// The relay spends a token once per room, so a room that a token has opened never gets it again.
/** @param {object} io
 * @param {(url: string, init: object) => Promise<any>} io.fetch
 * @param {any} io.storage
 * @param {((who: {name: string, kind: string, title: string|null, glyphs: string[], level: number|null, xp: number|null, guild?: string|null, accountName?: string, nameAs?: string, nameWhy?: string, nameWord?: string, conduct?: boolean}) => void)|null} [io.onIssued]
 * @param {(() => string|null)|null} [io.character]
 * @param {(() => number)} [io.now]
 * @param {(() => number)} [io.rand]
 * @returns {((room?: string|null) => Promise<string|null>) & { lastWhy: string|null, coolMs: () => number, opened: (room: string|null, token: string) => void, unopened: (room: string|null, token: string) => void, ahead: (room?: string|null, withinMs?: number) => boolean, holds: (room: string|null) => boolean, forget: () => void }} */
export function accountTokenMinter({ fetch, storage, onIssued = null, character = null, now = () => Date.now(), rand = Math.random }) {
  /** @type {{ token: string, secret: string, character: string|null, at: number, rooms: Set<string> } | null} */
  let held = null;
  /** @type {Promise<string|null> | null} */
  let minting = null;
  let forgets = 0;
  let cool = { secret: /** @type {string|null} */ (null), fails: 0, until: -Infinity, why: /** @type {string|null} */ (null) };
  const reuse = (/** @type {string|null} */ room, /** @type {string} */ secret, /** @type {string|null} */ named) => {
    if (!held || room == null || held.rooms.has(room) || held.secret !== secret || held.character !== named) return null;
    if (!(now() - held.at < TOKEN_REUSE_MS)) return null;
    return held.token;
  };
  const namedNow = () => {
    let named = null;
    try { named = character?.() ?? null; } catch { named = null; }
    return typeof named === 'string' && named ? named : null;
  };
  const start = (/** @type {any} */ session, /** @type {string|null} */ named) => {
    const era = forgets;
    const p = mintFresh(session, named).then((token) => {
      if (token) {
        if (era === forgets) held = { token, secret: session.secret, character: named, at: now(), rooms: new Set() };
        cool = { secret: null, fails: 0, until: -Infinity, why: null };
      } else if (minter.lastWhy === 'queue') {
        cool = { secret: session.secret, fails: cool.secret === session.secret ? cool.fails : 0, until: now() + lineHoldMs(lineWait, rand), why: 'queue' };
      } else {
        if (minter.lastWhy === 'banned') held = null;
        const fails = cool.secret === session.secret ? cool.fails + 1 : 1;
        cool = { secret: session.secret, fails, until: now() + jittered(Math.min(MINT_COOL_MAX_MS, MINT_COOL_MS * 2 ** (fails - 1)), rand), why: minter.lastWhy };
      }
      return token;
    });
    minting = p;
    const done = () => { if (minting === p) minting = null; };
    p.then(done, done);
    return p;
  };
  const minter = Object.assign(async (/** @type {string|null} */ room = null) => {
    const session = storedSession(storage);
    if (!session) { minter.lastWhy = 'no-session'; console.warn('[account] no identity token: no sign-in stored on this device'); return null; }
    const named = namedNow();
    const again = reuse(room, session.secret, named);
    if (again) { minter.lastWhy = null; return again; }
    if (minting) {
      await minting.catch(() => null);
      const shared = reuse(room, session.secret, named);
      if (shared) { minter.lastWhy = null; return shared; }
    }
    if (cool.secret === session.secret && now() < cool.until) { minter.lastWhy = cool.why; return null; }
    return start(session, named);
  }, {
    lastWhy: /** @type {string|null} */ (null),
    // A token counts as spent in a room only when a hello carries it, not when it is minted.
    opened: (/** @type {string|null} */ room, /** @type {string} */ token) => {
      if (held && room != null && held.token === token) held.rooms.add(room);
    },
    unopened: (/** @type {string|null} */ room, /** @type {string} */ token) => {
      if (held && room != null && held.token === token) held.rooms.delete(room);
    },
    coolMs: () => {
      const session = storedSession(storage);
      return session && cool.secret === session.secret ? Math.max(0, cool.until - now()) : 0;
    },
    ahead: (/** @type {string|null} */ room = null, withinMs = 0) => {
      const session = storedSession(storage);
      if (!session || minting) return false;
      if (cool.secret === session.secret && now() < cool.until) return false;
      const named = namedNow();
      const by = now() + Math.max(0, Number(withinMs) || 0);
      const opens = !!held && held.secret === session.secret && held.character === named && by - held.at < TOKEN_REUSE_MS && !(room != null && held.rooms.has(room));
      if (opens) return false;
      start(session, named);
      return true;
    },
    forget: () => { held = null; forgets++; },
    holds: (/** @type {string|null} */ room) => {
      const session = storedSession(storage);
      return !!session && reuse(room, session.secret, namedNow()) != null;
    },
  });

  let lineWait = /** @type {unknown} */ (null);
  async function mintFresh(/** @type {any} */ session, /** @type {string|null} */ named) {
    const answer = await mintIdentity({ fetch, base: serviceBase(storage), secret: session.secret }, named);
    lineWait = answer.ok ? null : /** @type {any} */ (answer).wait;
    if (answer.ok) {
      const token = typeof answer.data?.token === 'string' ? answer.data.token : null;
      if (token) {
        const who = { name: answer.data.name, kind: answer.data.kind, title: answer.data.title ?? null, ts: Array.isArray(answer.data.ts) ? answer.data.ts : null, glyphs: Array.isArray(answer.data.glyphs) ? answer.data.glyphs : [], level: Number.isSafeInteger(answer.data.level) ? answer.data.level : null,
          xp: Number.isSafeInteger(answer.data.xp) && answer.data.xp >= 0 ? answer.data.xp : null,
          ...(Number.isSafeInteger(answer.data.legend) && answer.data.legend >= 0 ? { legend: answer.data.legend } : {}),
          ...('guild' in answer.data ? { guild: typeof answer.data.guild === 'string' ? answer.data.guild : null } : {}),
          ...(Array.isArray(answer.data.glyphsOff) ? { glyphsOff: answer.data.glyphsOff } : {}),
          ...('aura' in answer.data ? { aura: typeof answer.data.aura === 'string' ? answer.data.aura : null } : {}),
          ...('icon' in answer.data ? { icon: typeof answer.data.icon === 'string' ? answer.data.icon : null } : {}),
          ...('ribbon' in answer.data ? { ribbon: Array.isArray(answer.data.ribbon) ? answer.data.ribbon : null } : {}),
          ...('house' in answer.data ? { house: answer.data.house && typeof answer.data.house === 'object' ? answer.data.house : null } : {}),
          ...(typeof answer.data.accountName === 'string' && answer.data.accountName ? { accountName: answer.data.accountName } : {}),
          ...(answer.data.nameAs === 'account' || answer.data.nameAs === 'character' ? { nameAs: answer.data.nameAs } : {}),
          ...(typeof answer.data.nameWhy === 'string' && answer.data.nameWhy ? { nameWhy: answer.data.nameWhy, ...(typeof answer.data.nameWord === 'string' ? { nameWord: answer.data.nameWord } : {}) } : {}),
          ...('conduct' in answer.data ? { conduct: answer.data.conduct === true } : {}),
          ...(answer.data.hidden === 1 ? { hidden: true } : {}) };
        adoptIdentity(storage, { ...who, name: who.accountName ?? who.name, secret: session.secret });
        try { onIssued?.(who); } catch { }
      }
      minter.lastWhy = token ? null : 'refused';
      return token;
    }
    // Only auth forgets the session: every other refusal is a bad minute, and signing out over a 503 would make
    // an outage permanent.
    if (answer.error === 'auth') forgetSession(storage);
    minter.lastWhy = answer.error ?? 'refused';
    console.warn(`[account] no identity token: ${answer.error ?? 'refused'}${answer.status ? ` (${answer.status})` : ''}`);
    return null;
  }
  return minter;
}

export function accountPlayBeat({ fetch, storage }) {
  return async () => {
    const session = storedSession(storage);
    if (!session) return null;
    return beatPlay({ fetch, base: serviceBase(storage), secret: session.secret });
  };
}

export const claimDuelReceipt = (io, receipt) => call(io, '/v1/duel/claim', { receipt });
export const readDuelRecord = (io, id) => call(io, '/v1/duel/record', { id });

export function accountDuels({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt) => { const i = io(); return i ? claimDuelReceipt(i, receipt) : { ok: false, error: 'no-session' }; },
    record: async (id) => { const i = io(); return i ? readDuelRecord(i, id) : { ok: false, error: 'no-session' }; },
  };
}

export function accountStaffChat({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    read: async (/** @type {number} */ after = 0) => { const i = io(); return i ? call(i, '/v1/staff-chat/read', { after }) : { ok: false, error: 'no-session' }; },
    send: async (/** @type {string} */ text) => { const i = io(); return i ? call(i, '/v1/staff-chat/send', { text }) : { ok: false, error: 'no-session' }; },
  };
}

export const wildFallAsk = (io, body) => call(io, '/v1/wild/fall', body);
export const wildCollectAsk = (io, body) => call(io, '/v1/wild/collect', body);
export const wildReclaimAsk = (io, body) => call(io, '/v1/wild/reclaim', body);
export const wildEscrowsAsk = (io, body) => call(io, '/v1/wild/escrows', body);
export function accountWild({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  const on = (/** @type {(io: any, body: any) => Promise<any>} */ ask) => async (/** @type {any} */ body) => { const i = io(); return i ? ask(i, body) : { ok: false, error: 'no-session' }; };
  return { fall: on(wildFallAsk), collect: on(wildCollectAsk), reclaim: on(wildReclaimAsk), escrows: on(wildEscrowsAsk) };
}

export const claimGateReceipt = (io, receipt, extra = null) => call(io, '/v1/gate/claim', { receipt, ...(extra ?? {}) });

export function accountGates({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, extra = null) => { const i = io(); return i ? claimGateReceipt(i, receipt, extra) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const claimRaidReceipt = (io, receipt, character, name = null, cid = null) => call(io, '/v1/raid/claim', { receipt, character, name, ...(cid ? { cid } : {}) });

export function accountRaids({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character, name = null, cid = null) => { const i = io(); return i ? claimRaidReceipt(i, receipt, character, name, cid) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const claimSerpentReceipt = (io, receipt, character, name = null, cid = null) => call(io, '/v1/serpent/claim', { receipt, character, name, ...(cid ? { cid } : {}), stones: SERPENT_EMBERS });

export function accountSerpents({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character, name = null, cid = null) => { const i = io(); return i ? claimSerpentReceipt(i, receipt, character, name, cid) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const claimEventReceipt = (io, receipt) => call(io, '/v1/event/claim', { receipt });

export const claimEngineReceipt = (io, receipt, cid = null) => call(io, '/v1/engine/claim', { receipt, ...(cid ? { cid } : {}) });
export const readEngineCinders = (io) => call(io, '/v1/engine/cinders');

// BUNNYFALL (2026-12-06, bestiary kit): a hidden boss's kill receipt (bestiary/bossWiring.js) and the bosses' plaques.
export const claimBossReceipt = (io, receipt) => call(io, '/v1/bestiary/claim', { receipt });
export const readBossPlaques = (io, bosses) => call(io, '/v1/bestiary/plaques', { bosses });
export const BOSS_REFUSALS = Object.freeze({
  get 'no-gate-key'() { return t('bestiary.refusal.noGateKey', 'The account service cannot check your kill right now. It will try again.'); },
  get receipt() { return t('bestiary.refusal.receipt', 'That kill could not be verified, or it has expired.'); },
  get 'not-yours'() { return t('bestiary.refusal.notYours', 'That kill belongs to another account.'); },
  get bosses() { return t('bestiary.refusal.bosses', 'The plaques could not be read.'); },
});

export function accountBestiary({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    bossClaim: async (receipt) => { const i = io(); return i ? claimBossReceipt(i, receipt) : { ok: false, error: 'no-session' }; },
    bossPlaques: async (bosses) => { const i = io(); return i ? readBossPlaques(i, bosses) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export function accountEngine({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claimEngine: async (receipt, cid = null) => { const i = io(); return i ? claimEngineReceipt(i, receipt, cid) : { ok: false, error: 'no-session' }; },
    engineCinders: async () => { const i = io(); return i ? readEngineCinders(i) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

// ROYAL WAGON (2026-12-02): tiers and balances (GET), a tier sale (POST, in the realm) and the homing stamp (POST).
// The service counts homingAt / readyAt in whole seconds since the epoch, like the relay clock; royalState keeps that unit.
export const readRoyal = (io) => call(io, '/v1/wagon/royal');
export const buyRoyalTier = (io, body) => call(io, '/v1/wagon/royal/buy', body);
export const useHoming = (io) => call(io, '/v1/wagon/royal/homing', {});

export function accountRoyal({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    read: async () => { const i = io(); return i ? readRoyal(i) : { ok: false, error: 'no-session' }; },
    buy: async (body) => { const i = io(); return i ? buyRoyalTier(i, body) : { ok: false, error: 'no-session' }; },
    homing: async () => { const i = io(); return i ? useHoming(i) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

// BUNNYFALL (2026-12-20, Duty Finder): the queue at a Hunters' Lodge, the runs it forms and entering one (server-account/src/duty.js).
export function accountDuty({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  const go = (path, body = {}) => { const i = io(); return i ? call(i, path, body) : Promise.resolve({ ok: false, error: 'no-session' }); };
  return {
    state: () => go('/v1/duty/state'),
    queue: (duty, members, fill) => go('/v1/duty/queue', { duty, members, fill }),
    leave: () => go('/v1/duty/leave'),
    goNow: () => go('/v1/duty/go'),
    enter: (run) => go('/v1/duty/enter', { run }),
    me: () => storedSession(storage)?.id ?? null,
  };
}

// BUNNYFALL: Dusk Dungeons (server-account/src/dusk.js): the open run, a burn, an entry.
export function accountDusk({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  const go = (path, body = {}) => { const i = io(); return i ? call(i, path, body) : Promise.resolve({ ok: false, error: 'no-session' }); };
  return {
    state: () => go('/v1/dusk/state'),
    burn: (site, members) => go('/v1/dusk/burn', { site, members }),
    enter: (run) => go('/v1/dusk/enter', { run }),
    me: () => storedSession(storage)?.id ?? null,
  };
}

// BUNNYFALL (2026-12-22, Daily Road): the day's three errands, their pay and the day's swap (server-account/src/dailyRoad.js)
export function accountDailyRoad({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  const go = (path, body = {}) => { const i = io(); return i ? call(i, path, body) : Promise.resolve({ ok: false, error: 'no-session' }); };
  return {
    state: () => go('/v1/daily/state'),
    claim: (slot) => go('/v1/daily/claim', { slot }),
    reroll: (slot) => go('/v1/daily/reroll', { slot }),
  };
}

export const claimSdReceipt = (io, receipt) => call(io, '/v1/sd/claim', { receipt });

export function accountSds({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt) => { const i = io(); return i ? claimSdReceipt(i, receipt) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const claimKetchReceipt = (io, receipt, cid) => call(io, '/v1/ketch/claim', { receipt, cid });
export function accountKetch({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, cid) => { const i = io(); return i ? claimKetchReceipt(i, receipt, cid) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

export function accountMine({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character) => { const i = io(); return i ? call(i, '/v1/mine/haul', { receipt, character }) : { ok: false, error: 'no-session' }; },
    // BUNNYFALL (2026-12-03, cavern boss): Vaskarra's receipt (b1.), paid at her own route
    claimWidow: async (receipt, character) => { const i = io(); return i ? call(i, '/v1/mine/widow', { receipt, character }) : { ok: false, error: 'no-session' }; },
    claimFind: async (receipt, character) => { const i = io(); return i ? call(i, '/v1/mine/find', { receipt, character }) : { ok: false, error: 'no-session' }; },   // BUNNYFALL (2026-12-12, mine situations)
    me: () => storedSession(storage)?.id ?? null,
  };
}

export function accountLamp({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    claim: async () => { const r = await post('/v1/lamp/claim', {}); if (r?.error === 'auth') forgetSession(storage); return r; },
    account: () => storedSession(storage)?.id ?? null,
  };
}

// BUNNYFALL: Legend ranks - a finished chapter of The Legend of the Bay raises the character's rank (server-account/src/legend.js).
export const legendChapter = (io, character, chapter) => call(io, '/v1/legend/chapter', { character, chapter });
export function accountLegend({ fetch, storage }) {
  return {
    chapter: async (/** @type {string} */ character, /** @type {number} */ chapter) => {
      const s = storedSession(storage);
      if (!s) return { ok: false, error: 'no-session' };
      const a = await legendChapter({ fetch, base: serviceBase(storage), secret: s.secret }, character, chapter);
      if (/** @type {any} */ (a)?.error === 'auth') forgetSession(storage);
      return a;
    },
  };
}

export function accountQuestlines({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    claim: async (body) => { const a = await post('/v1/ql/claim', body); if (a?.error === 'auth') forgetSession(storage); return a; },
    account: () => storedSession(storage)?.id ?? null,
    guest: () => (storedSession(storage)?.kind ?? null) === 'guest',
  };
}

// BUNNYFALL (quest files): shared moments (server-account/src/moments.js). An answer that is not a moment's comes back
// null, which src/quests/moments.js reads as "try again later".
export function accountMoments({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    list: async () => { const a = /** @type {any} */ (await post('/v1/moments/list', {})); return a?.ok && Array.isArray(a.data?.moments) ? a.data : null; },
    set: async (body) => { const a = /** @type {any} */ (await post('/v1/moments/set', body)); return a?.ok && typeof a.data?.set === 'boolean' ? a.data : null; },
    account: () => storedSession(storage)?.id ?? null,
  };
}

export function accountEg({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    keys: () => post('/v1/eg/keys', {}),
    open: (rq, rh = false, { ew = 0, wg = [], again = false } = {}) => post('/v1/eg/open', { rq, ...(rh ? { rh: 1 } : {}), ...(ew > 0 ? { ew } : {}), ...(wg?.length ? { wg: [...wg] } : {}), ...(again ? { again: 1 } : {}) }),
    starts: (subs) => post('/v1/eg/starts', { subs: [...subs] }),
    admit: (b) => post('/v1/eg/admit', { b }),
    board: () => post('/v1/eg/board', {}),
    claim: (receipt, character = null) => post('/v1/eg/claim', { receipt, ...(typeof character === 'string' && character ? { character } : {}) }),
    sink: (piece, rid = null) => post('/v1/eg/sink', rid ? { piece, rid } : { piece }),
    find: (tier) => post('/v1/eg/find', { tier }),
    first: (bits) => post('/v1/eg/first', { bits }),
    me: () => storedSession(storage)?.id ?? null,
    guest: () => (storedSession(storage)?.kind ?? null) === 'guest',
  };
}

export function accountFestival({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    mine: () => post('/v1/festival/mine', {}),
    find: (source) => post('/v1/festival/find', { source }),
    buy: (ware, rid) => post('/v1/festival/buy', { ware, rid }),
    town: (mapId) => post('/v1/festival/town', { mapId }),
    set: ({ mapId, buildingKey, character }) => post('/v1/festival/offering/set', { mapId, buildingKey, character }),
    fill: ({ mapId, buildingKey, character }) => post('/v1/festival/offering/fill', { mapId, buildingKey, character }),
    takeIn: ({ mapId, buildingKey, character }) => post('/v1/festival/offering/take-in', { mapId, buildingKey, character }),
    take: ({ mapId, buildingKey }) => post('/v1/festival/offering/take', { mapId, buildingKey }),
    me: () => storedSession(storage)?.id ?? null,
    guest: () => (storedSession(storage)?.kind ?? null) === 'guest',
  };
}

export function accountArena({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    claim: (receipt, character = null, name = null) => post('/v1/arena/claim', { receipt, ...(character ? { character } : {}), ...(name ? { name } : {}) }),
    board: () => post('/v1/arena/board', {}),
    team: (banner) => post('/v1/arena/team', { banner: banner ?? null }),
    attempt: (tier, bout, room) => post('/v1/arena/attempt', { tier, bout, room }),
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const reportRenownXp = (io, character, xp, name = null, rid = null, region = null) => call(io, '/v1/renown/xp', { character, xp, name, ...(rid ? { rid } : {}), ...(region != null ? { region } : {}) });

export function accountRenown({ fetch, storage }) {
  const report = async (character, xp, name = null, rid = null, keepalive = false, region = null) => {
    const s = storedSession(storage);
    return s ? reportRenownXp({ fetch, base: serviceBase(storage), secret: s.secret, keepalive }, character, xp, name, rid, region) : { ok: false, error: 'no-session' };
  };
  return {
    report: (character, xp, name = null, rid = null, region = null) => report(character, xp, name, rid, false, region),
    leave: (character, xp, name = null, rid = null, region = null) => report(character, xp, name, rid, true, region),
  };
}

function sessionPost({ fetch, storage }) {
  // An act asked for one account is sent under that account's session or not at all. The session is read once, so
  // another tab's sign-in cannot redirect the act.
  return async (path, body, as = null) => {
    const s = storedSession(storage);
    return s && (as == null || s.id === as) ? call({ fetch, base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
}

export function accountHomes({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    towns: (mapIds, character = null) => post('/v1/homes/towns', { mapIds, ...(character ? { character } : {}) }),
    town: (mapId, character = null) => post('/v1/homes/town', { mapId, ...(character ? { character } : {}) }),
    mine: () => post('/v1/homes/mine', {}),
    claim: ({ mapId, buildingKey, region, character, price, realm = null, layout = null }) => post('/v1/homes/claim', { mapId, buildingKey, region, character, price, ...(realm ? { realm } : {}), layout: layout || null }),
    layouts: () => post('/v1/homes/layouts', {}),
    release: (mapId, buildingKey, realm = null) => post('/v1/homes/release', { mapId, buildingKey, ...(realm ? { realm } : {}) }),
    transfer: (body) => post('/v1/homes/transfer', body),
    owners: (body) => post('/v1/homes/owners', body),
    entry: (mapId, buildingKey, entry) => post('/v1/homes/entry', { mapId, buildingKey, entry }),
    rooms: (mapId, buildingKey, character = null) => post('/v1/homes/rooms', { mapId, buildingKey, ...(character ? { character } : {}) }),
    offerRoom: ({ mapId, buildingKey, character, room, anchor, price }) => post('/v1/homes/rooms/offer', { mapId, buildingKey, character, room, anchor, price }),
    withdrawRoom: ({ mapId, buildingKey, character, room }) => post('/v1/homes/rooms/withdraw', { mapId, buildingKey, character, room }),
    rentRoom: ({ mapId, buildingKey, character, room, days, price, realm = null }) => post('/v1/homes/rooms/rent', { mapId, buildingKey, character, room, days, price, ...(realm ? { realm } : {}) }),
    collectRent: ({ mapId, buildingKey, character, realm = null }) => post('/v1/homes/rooms/collect', { mapId, buildingKey, character, ...(realm ? { realm } : {}) }),
    look: ({ mapId, buildingKey, character, look = null }) => post('/v1/homes/look', { mapId, buildingKey, character, look }),
    vote: ({ mapId, buildingKey, vote, owner }) => post('/v1/homes/vote', { mapId, buildingKey, vote, owner }),
    guestbookSign: ({ mapId, buildingKey, name, text }) => post('/v1/homes/guestbook/sign', { mapId, buildingKey, name, text }),
    guestbookRead: (mapId, buildingKey) => post('/v1/homes/guestbook/read', { mapId, buildingKey }),
    venueSet: (b) => post('/v1/venue/set', b),   // BUNNYFALL RP: venues (server-account/src/venues.js)
    venueDrop: (mapId, buildingKey) => post('/v1/venue/drop', { mapId, buildingKey }),
    venueOpen: (mapId, buildingKey, hours) => post('/v1/venue/open', { mapId, buildingKey, hours }),
    venueStaff: (mapId, buildingKey, to, role) => post('/v1/venue/staff', { mapId, buildingKey, to, role }),
    venueList: (region = null) => post('/v1/venue/list', region == null ? {} : { region }),
    venueGet: (mapId, buildingKey) => post('/v1/venue/get', { mapId, buildingKey }),
    festivalHost: ({ mapId, town, host, name, text }) => post('/v1/festivals/host', { mapId, town, host, name, text }),
    festivalList: () => post('/v1/festivals/list', {}),
    arenaMove: ({ mapId, from, to, character, realm = null }) => post('/v1/homes/arena-move', { mapId, from, to, character, ...(realm ? { realm } : {}) }),
    arenaMoves: (character) => post('/v1/homes/arena-moves', { character }),
    arenaSeen: (mapId, from) => post('/v1/homes/arena-seen', { mapId, from }),
    deed: ({ mapId, buildingKey, region, character, layout = null }) => post('/v1/homes/deed', { mapId, buildingKey, region, character, layout: layout || null }),
    releaseDeed: (mapId, buildingKey) => post('/v1/homes/release', { mapId, buildingKey, deed: true }),
    inherit: ({ mapId, buildingKey, character, from }) => post('/v1/homes/inherit', { mapId, buildingKey, character, from }),
    decorators: (body) => post('/v1/homes/decorators', body),
    caravanDecorators: (body) => post('/v1/homes/caravan/decorators', body),
    caravanTemplates: (body) => post('/v1/homes/caravan/templates', body),
  };
}

export const DECOR_LIST_WAIT_MS = 10_000;

export function accountDecor({ fetch, storage, listWaitMs = DECOR_LIST_WAIT_MS }) {
  const post = sessionPost({ fetch, storage });
  const waited = waitedPost({ fetch, storage }, listWaitMs);
  return {
    list: (mapId, buildingKey, seat = false, yard = false) => waited('/v1/homes/decor', { mapId, buildingKey, ...(seat ? { seat: true } : {}), ...(yard && !seat ? { yard: true } : {}) }),
    rev: (mapId, buildingKey, seat = false, yard = false) => waited('/v1/homes/decor', { mapId, buildingKey, revOnly: true, ...(seat ? { seat: true } : {}), ...(yard && !seat ? { yard: true } : {}) }),
    place: ({ mapId, buildingKey, character, piece, realm = null, yard = false, seat = false, honorProofs }) => post('/v1/homes/decor/place', { mapId, buildingKey, character, piece, ...(honorProofs ? { honorProofs } : {}), ...(realm ? { realm } : {}), ...(yard ? { yard: true } : {}), ...(seat ? { seat: true } : {}) }),
    yards: (mapId) => waited('/v1/homes/yards', { mapId }),
    move: ({ mapId, buildingKey, character, id, place, realm = null, seat = false }) => post('/v1/homes/decor/move', { mapId, buildingKey, character, id, place, ...(realm ? { realm } : {}), ...(seat ? { seat: true } : {}) }),
    remove: ({ mapId, buildingKey, character, id, realm = null, seat = false }) => post('/v1/homes/decor/remove', { mapId, buildingKey, character, id, ...(realm ? { realm } : {}), ...(seat ? { seat: true } : {}) }),
    batch: ({ mapId, buildingKey, character, rev, txn, put, drop, realm = null, yard = false, honorProofs }) => post('/v1/homes/decor/batch', { mapId, buildingKey, character, rev, txn, put, drop, ...(honorProofs ? { honorProofs } : {}), ...(realm ? { realm } : {}), ...(yard ? { yard: true } : {}) }),
    use: (body) => post('/v1/homes/decor/use', body),
    draft: ({ mapId, buildingKey, character, draftRev, put, drop, yard = false }) => post('/v1/homes/decor/draft', { mapId, buildingKey, character, draftRev, put, drop, ...(yard ? { yard: true } : {}) }),
    accept: ({ mapId, buildingKey, character, name, draftRev, txn, paid, realm = null }) => post('/v1/homes/decor/accept', { mapId, buildingKey, character, name, draftRev, txn, paid, ...(realm ? { realm } : {}) }),
    hidden: ({ mapId, buildingKey, character, keys }) => post('/v1/homes/decor/hidden', { mapId, buildingKey, character, keys }),
    campsNear: (px, py) => waited('/v1/camps/near', { px, py }),
    campsMine: () => waited('/v1/camps/mine', {}),
    campPitch: ({ character, rec, px, py, at, yaw }) => post('/v1/camps/pitch', { character, rec, px, py, at, yaw }),
    campStrike: (id) => post('/v1/camps/strike', { id }),
    campRename: (id, name) => post('/v1/camps/rename', { id, name }),
    campPlace: ({ id, character, piece }) => post('/v1/camps/place', { id, character, piece }),
    campMove: ({ id, character, pieceId, place }) => post('/v1/camps/move', { id, character, pieceId, place }),
    campRemove: ({ id, character, pieceId }) => post('/v1/camps/remove', { id, character, pieceId }),
    // COUNTER C: the market stall's reads and its pack-up (trade/counter/counterStall.js); its acts that checkpoint go
    // through the realm door with the same body.
    counterStall: (body) => waited('/v1/counter/stall', body),
  };
}

export function accountVaultDoor({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    read: () => post('/v1/account/vault', {}),
    put: ({ character, realm, pick, item, count }) => post('/v1/account/vault/put', { character, realm, pick, item, count }),
    take: ({ character, realm, slot, count = null, at = null }) => post('/v1/account/vault/take', { character, realm, slot, ...(count == null ? {} : { count }), ...(at == null ? {} : { at }) }),
    gold: ({ character, realm, gold, kind, region = null, letter = false }) => post('/v1/account/vault/gold', { character, realm, gold, kind, ...(region == null ? {} : { region }), ...(letter ? { letter: true } : {}) }),
  };
}
export function accountGuilds({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    mine: (character) => post('/v1/guilds/mine', { character }),
    invites: () => post('/v1/guilds/invites', {}),
    found: ({ character, name, tag, realm = null, region = null }) => post('/v1/guilds/found', { character, name, tag, ...(realm ? { realm, region } : {}) }),
    invite: (character, handle) => post('/v1/guilds/invite', { character, handle }),
    answer: ({ character, guild, accept }) => post('/v1/guilds/answer', { character, guild, accept }),
    leave: (character) => post('/v1/guilds/leave', { character }),
    remove: (character, member) => post('/v1/guilds/remove', { character, member }),
    rank: (character, member, rank) => post('/v1/guilds/rank', { character, member, rank }),
    ranks: (character, ranks) => post('/v1/guilds/ranks', { character, ranks }),
    deposit: (character, gold, realm = null, region = null) => post('/v1/guilds/deposit', { character, gold, ...(realm ? { realm, region } : {}) }),
    withdraw: (character, gold, realm = null, letter = false) => post('/v1/guilds/withdraw', { character, gold, ...(realm ? { realm, letter: letter === true } : {}) }),
    handOver: (character, member) => post('/v1/guilds/handover', { character, member }),
    disband: (character) => post('/v1/guilds/disband', { character }),
    hallBuy: ({ character, mapId, buildingKey, region, price, layout = null }) => post('/v1/guilds/hall/buy', { character, mapId, buildingKey, region, price, layout: layout || null }),
    hallSell: (character, at = null) => post('/v1/guilds/hall/sell', { character, ...(at ? { mapId: at.mapId, buildingKey: at.buildingKey } : {}) }),
    hallEntry: (character, entry) => post('/v1/guilds/hall/entry', { character, entry }),
    heraldry: (character, heraldry, rid = null) => post('/v1/guilds/heraldry', { character, heraldry, ...(rid ? { rid } : {}) }),
    rename: (character, name, tag) => post('/v1/guilds/rename', { character, ...(name ? { name } : {}), ...(tag ? { tag } : {}) }),
    vault: (character) => post('/v1/guilds/vault', { character }),
    vaultPut: ({ character, realm, pick, item, count }) => post('/v1/guilds/vault/put', { character, realm, pick, item, count }),
    vaultTake: ({ character, realm, slot, count = null, at = null }) => post('/v1/guilds/vault/take', { character, realm, slot, ...(count == null ? {} : { count }), ...(at == null ? {} : { at }) }),
    vaultGrant: (character, member, level, limit = null) => post('/v1/guilds/vault/grant', { character, member, level, limit }),
  };
}

export const ACCOUNT_ACT_WAIT_MS = 15_000;
function waitedPost({ fetch, storage }, ms) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);
  return sessionPost({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), storage });
}

// Every act carries its own request id, so an answer lost and asked again is answered again, never charged twice.
export function accountMarks({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    balance: () => post('/v1/marks/balance', {}),
    exchange: (marks, rid) => post('/v1/marks/exchange', { marks, rid }),
    gearUpgrade: (service, tier, rid, account, character = null) => post('/v1/marks/gear-upgrade', { service, tier, rid, ...(typeof character === 'string' ? { character } : {}) }, account),
    guildDeposit: (character, marks, rid) => post('/v1/marks/guild/deposit', { character, marks, rid }),
    guildWithdraw: (character, marks, rid) => post('/v1/marks/guild/withdraw', { character, marks, rid }),
    report: () => post('/v1/marks/report', {}),
    find: (kind, rid, account = null) => post('/v1/marks/find', { kind, rid }, account),
  };
}

/** @param {{ fetch: typeof globalThis.fetch, storage: any, waitMs?: number }} deps */
export function accountSeals({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    balance: () => post('/v1/seals/balance', {}),
    spend: (rid, character = null) => post('/v1/seals/spend', character ? { rid, character } : { rid }),
  };
}

export function accountRoll({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    read: (character, lease, seed = null) => post('/v1/chapters/roll', { character, lease, ...(seed ? { seed } : {}) }),
    claim: (character, lease, rid, deltas, members) => post('/v1/chapters/claim', { character, lease, rid, deltas, members }),
    witness: (hall) => post('/v1/chapters/witness', { hall }),
    halls: (region) => post('/v1/chapters/halls', { region }),
    strike: (key) => post('/v1/chapters/strike', { key }),
    list: () => post('/v1/chapters/list', {}),
    focus: (character, faction, region, focus) => post('/v1/chapters/focus', { character, faction, region, focus }),
    history: (region) => post('/v1/chapters/history', { region }),
    back: (character, faction, region, side) => post('/v1/chapters/back', { character, faction, region, side }),
    patron: (character, faction, region, marks, rid) => post('/v1/chapters/patron', { character, faction, region, marks, rid }),
  };
}

export function accountTowns({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    econ: () => post('/v1/towns/econ', {}),
    witness: (town, receipt) => post('/v1/towns/witness', { town, receipt }),
    strike: (map) => post('/v1/towns/strike', { map }),
    audit: (region) => post('/v1/towns/audit', { region }),
    watch: (receipts, sea = []) => post('/v1/towns/watch', sea.length ? { receipts, sea } : { receipts }),
    me: () => storedSession(storage)?.id ?? null,
  };
}

export function accountBoard({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    read: (map) => post('/v1/board/read', { map }),
    pin: ({ map, subject, body, days, button = null, character = null, kind = null, starts = null }, rid) => post('/v1/board/pin', { map, subject, body, days, button, character, rid, ...(kind ? { kind } : {}), ...(starts != null ? { starts } : {}) }),   // RP9: a listing's category and start
    takeDown: (id) => post('/v1/board/take-down', { id }),
    report: (id) => post('/v1/board/report', { id }),
    modRemove: (id) => post('/v1/board/mod/remove', { id }),
    modRestore: (id) => post('/v1/board/mod/restore', { id }),
    notice: ({ subject, body, days }, rid) => post('/v1/board/notice', { subject, body, days, rid }),
    noticeRemove: (id) => post('/v1/board/notice/remove', { id }),
    guildRead: (character) => post('/v1/guilds/board', { character }),
    guildPin: ({ character, subject, body, days }, rid) => post('/v1/guilds/board/pin', { character, subject, body, days, rid }),
    guildTakeDown: (character, id) => post('/v1/guilds/board/take-down', { character, id }),
  };
}

export function accountSeats({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    me: () => storedSession(storage)?.id ?? null,
    list: () => post('/v1/seats/list', {}),
    witness: (seat) => post('/v1/seats/witness', { seat }),
    strike: (key) => post('/v1/seats/strike', { key }),
    voidSiege: (key) => post('/v1/seats/siege/void', { key }),
    standings: (key, character) => post('/v1/seats/standings', { key, character }),
    records: (key) => post('/v1/seats/records', { key }),
    pledge: (character, key, region = null) => post('/v1/seats/pledge', { character, key, ...(region != null ? { region } : {}) }),
    watch: (character, receipts) => post('/v1/seats/watch', { character, receipts }),
    tribute: (character, key, marks, rid) => post('/v1/seats/tribute', { character, key, marks, rid }),
    relinquish: (character, key) => post('/v1/seats/relinquish', { character, key }),
    tithe: (character, key, pct) => post('/v1/seats/tithe', { character, key, pct }),
    edict: (character, key, edict, setAside = 0) => post('/v1/seats/edict', { character, key, edict, ...(edict === 'bounty' ? { setAside } : {}) }),
    bounty: (character, site, region) => post('/v1/seats/bounty', { character, site, region }),
    window: (character, key, day, hour) => post('/v1/seats/window', { character, key, day, hour }),
    sign: (character, key) => post('/v1/seats/siege/sign', { character, key }),
    unsign: (key) => post('/v1/seats/siege/unsign', { key }),
    hire: (character, key, handle, fee = 0) => post('/v1/seats/siege/hire', { character, key, handle, fee }),
    withdrawHire: (character, key, handle) => post('/v1/seats/siege/withdraw', { character, key, handle }),
    pass: (key, field) => post('/v1/seats/siege/pass', { key, ...(field ? { field } : {}) }),
    claimSiege: (receipt, character) => post('/v1/seats/siege/claim', { receipt, character }),
    royalPass: (key, field, watch) => post('/v1/seats/royal/pass', { key, ...(field ? { field } : {}), ...(watch ? { watch: true } : {}) }),
    claimRoyal: (receipt) => post('/v1/seats/royal/claim', { receipt }),
    forts: (key) => post('/v1/seats/forts', { key }),
    fortFund: (character, key, work, rid, port = false) => post('/v1/seats/fort/fund', { character, key, work, rid, ...(port ? { port: true } : {}) }),
    fealty: (character, tag, as) => post('/v1/seats/fealty', { character, tag, as }),
    fealtyAccept: (character, tag) => post('/v1/seats/fealty/accept', { character, tag }),
    fealtyBreak: (character, tag) => post('/v1/seats/fealty/break', { character, ...(tag ? { tag } : {}) }),
    pact: (character, tag) => post('/v1/seats/pact', { character, tag }),
    pactBreak: (character, tag) => post('/v1/seats/pact/break', { character, tag }),
    orcCamp: (character, site, region) => post('/v1/seats/orc-camp', { character, site, region }),
  };
}

// Every act carries its own request id, so an answer lost and asked again is answered again, never credited
// twice.
export function accountProf({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/prof/state', { character }),
    pixels: (character, pixels, dungeons = []) => post('/v1/prof/pixels', { character, pixels, dungeons }),
    harvest: (req) => post('/v1/prof/harvest', req),
    spec: (character, profession, rank, spec, from, rid, trial = false) => post('/v1/prof/spec', { character, profession, rank, spec, from, rid, ...(trial ? { trial: true } : {}) }),
    withdraw: (character, material, qty, rid, carry = null) => post('/v1/stores/withdraw', { character, material, qty, rid, ...(carry ? { carry: true, held: carry.held, ...(carry.seen == null ? {} : { seen: carry.seen }) } : {}) }),
    deposit: (character, material, qty, held, order, rid, seen = null) => post('/v1/stores/deposit', { character, material, qty, held, order, rid, ...(seen == null ? {} : { seen }) }),
    smelt: (character, recipe, count, rid, clean = false) => post('/v1/prof/smelt', { character, recipe, count, rid, ...(clean === true ? { clean: true } : {}) }),
    craft: (character, recipe, clean, name, rid, heartwood = false, dye = null, seat = null, cracked = false) => post('/v1/prof/craft', { character, recipe, clean, name, rid, heartwood, ...(dye == null ? {} : { dye }), ...(seat == null ? {} : { seat }), ...(cracked === true ? { cracked: true } : {}), mint: MINT_VERSION }),
    make: (character, form, picks, clean, name, rid, dye = null, seat = null, cracked = false, look = null, inspired = 0) => post('/v1/prof/make', { character, form, picks, clean, name, rid, ...(dye == null ? {} : { dye }), ...(look == null ? {} : { look }), ...(inspired > 0 ? { inspired } : {}), ...(seat == null ? {} : { seat }), ...(cracked ? { cracked: true } : {}) }),
    focus: (character, crafts, rid) => post('/v1/prof/focus', { character, crafts, rid }),
    craftwork: (character, profession, rid) => post('/v1/prof/craftwork', { character, profession, rid }),
    provState: (character) => post('/v1/prov/state', { character }),
    provMake: (character, body, rid) => post('/v1/prov/make', { ...body, character, rid }),
    provPrepare: (character, prep, count, rid) => post('/v1/prov/prepare', { character, prep, count, rid }),
    stock: (character, material, qty, rid) => post('/v1/prof/stock', { character, material, qty, rid }),
    brew: (character, potion, keys, rid, seat = null) => post('/v1/prof/brew', { character, potion, keys, rid, ...(seat == null ? {} : { seat }) }),
    temper: (character, recipe, quality, provenance, rid) => post('/v1/prof/temper', { character, recipe, quality, rid, ...(provenance ? { provenance } : {}) }),
    runes: (character) => post('/v1/prof/runes', { character }),
    rune: (character, provenance, pick) => post('/v1/prof/rune', { character, provenance, pick }),
    soulbind: (character, uid, soul) => post('/v1/prof/soulbind', { character, uid, soul }),
    master: (character, recipe, lines, name, rid, dye = null) => post('/v1/prof/master', { character, recipe, lines, name, rid, ...(dye == null ? {} : { dye }) }),
    reforge: (character, tier, rid) => post('/v1/prof/reforge', { character, tier, rid, choose: true }),
    disenchant: (character, provenance, rid, realm = null) => post('/v1/prof/disenchant', { character, provenance, rid, ...(realm ? { realm } : {}) }),
    salvage: (character, pieces, rid, commit = null, realm = null, picks = null) => post('/v1/prof/salvage', { character, pieces, rid, ...(commit?.length ? { commit } : {}), ...(realm ? { realm, picks } : {}) }),
    upgrade: (character, recipe, rid) => post('/v1/prof/upgrade', { character, recipe, rid }),
    writs: (character, region, climate = null) => post('/v1/writs/list', { character, region, ...(Number.isSafeInteger(climate) ? { climate } : {}) }),
    deliver: (character, id, rid) => post('/v1/writs/deliver', { character, id, rid }),
    craftWrit: (character, id, rid, realm, pieces = null) => post('/v1/writs/craft', { character, id, rid, realm, ...(pieces ? { pieces } : {}) }),
    motherlodes: (character) => post('/v1/prof/motherlodes', { character }),
  };
}

export function accountHunt({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/hunt/state', { character }),
    clear: (character, id, region = null) => post('/v1/hunt/clear', { character, id, ...(Number.isSafeInteger(region) ? { region } : {}) }),
  };
}

export function accountFirmament({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/firmament/state', { character }),
    set: (character, tree, rid) => post('/v1/firmament/set', { character, tree, rid }),
    respec: (character, rid, realm = null, region = null, free = false) => post('/v1/firmament/respec', { character, rid, ...(realm ? { realm } : {}), ...(Number.isSafeInteger(region) ? { region } : {}), ...(free ? { free: true } : {}) }),
  };
}

export function accountMarket({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    read: (req) => post('/v1/market/read', req),
    list: (req) => post('/v1/market/list', req),
    buy: (req) => post('/v1/market/buy', req),
    cancel: (character, listing, rid) => post('/v1/market/cancel', { character, listing, rid }),
    order: (req) => post('/v1/market/order', req),
    fill: (req) => post('/v1/market/fill', req),
    unorder: (order, rid) => post('/v1/market/unorder', { order, rid }),
    vendor: (vendor) => post('/v1/market/vendor', { vendor }),
    vendors: (region, character = null) => post('/v1/market/vendors', { region, ...(character ? { character } : {}) }),
    myVendors: (character) => post('/v1/market/myvendors', { character }),
    collect: (character, delivery, rid, realm = null, { landed = false } = {}) => post('/v1/market/collect', { character, delivery, rid, ...(realm ? { realm } : {}), ...(landed ? { landed: true } : {}) }),
    road: (character) => post('/v1/market/road', { character }),
    report: (listing) => post('/v1/market/report', { listing }),
    remove: (listing) => post('/v1/market/remove', { listing }),
    auction: (req) => post('/v1/market/auction', req),
    bid: (req) => post('/v1/market/bid', req),
    gold: (req) => post('/v1/market/gold', req),
  };
}

export function accountCards({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    stake: (req) => post('/v1/cards/stake', req),
    cashout: (req) => post('/v1/cards/cashout', req),
  };
}

// RP8: clue documents (server-account/src/clues.js).
export function accountClues({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    write: (title, body) => post('/v1/clue/write', { title, body }),
    read: (id) => post('/v1/clue/read', { id }),
    give: (id, to) => post('/v1/clue/give', { id, to }),
    cast: (id, to, on = true) => post('/v1/clue/cast', { id, to, on }),
    reveal: (id) => post('/v1/clue/reveal', { id }),
    mine: () => post('/v1/clue/mine', {}),
  };
}

export function accountTips({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return { tip: (req) => post('/v1/tavern/tip', req) };
}

export function accountSeaBounty({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    board: (req) => post('/v1/sea/bounty/board', req),
    post: (req) => post('/v1/sea/bounty/post', req),
    collect: (req) => post('/v1/sea/bounty/collect', req),
  };
}

export function accountSeaWreck({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    wreck: (req) => post('/v1/sea/wreck', req),
    collect: (req) => post('/v1/sea/prize/collect', req),
    reclaim: (req) => post('/v1/sea/prize/reclaim', req),
  };
}

export function accountSeaSeason({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return { board: (req) => post('/v1/sea/season/board', req) };
}

export function accountCrewSigns({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    hall: (req) => post('/v1/crew/hall', req),
    sign: (req) => post('/v1/crew/sign', req),
    release: (req) => post('/v1/crew/release', req),
  };
}

export function accountIliac({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    deck: (req) => post('/v1/cards/deck', req),
    claim: (receipt) => post('/v1/iliac/claim', { receipt }),
    board: () => post('/v1/iliac/board', {}),
    me: () => storedSession(storage)?.id ?? null,
    guest: () => storedSession(storage)?.kind === 'guest',
  };
}

export function accountGambit({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    claim: (receipt) => post('/v1/gambit/claim', { receipt }),
    board: () => post('/v1/gambit/board', {}),
    me: () => storedSession(storage)?.id ?? null,
  };
}

export const ILIAC_REFUSALS = Object.freeze({
  get 'ranked-needs-account'() { return REFUSALS['ranked-needs-account']; },
  'cards-realm': 'Ranked games need a realm character, because the realm keeps its cards.',
  'cards-closed': 'The realm cannot check decks right now. Try again later.',
  get 'bad-deck'() { return REFUSALS['bad-deck']; },
  get 'deck-short'() { return REFUSALS['deck-short']; },
  'no-data': 'The realm could not read this character\'s record. Save, then try again.',
  receipt: 'That game\'s result could not be verified, or it has expired.',
  'not-yours': 'That game\'s result belongs to another account.',
  offline: 'The realm is not answering. Try again.',
  busy: 'The realm is busy with something else. Try again in a moment.',
});
export function iliacRefusalText(error, card = null) {
  const said = ILIAC_REFUSALS[error] ?? accountRefusalText(error);
  if (error !== 'deck-short' || typeof card !== 'string' || !card) return said;
  return `${said.replace(/\.$/, '')} (${cardById(card)?.name ?? card}).`;
}

export function accountWrits({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    post: (req) => post('/v1/writs/post', req),
    supply: (req) => post('/v1/writs/supply', req),
    withdraw: (req) => post('/v1/writs/withdraw', req),
    budget: (req) => post('/v1/writs/budget', req),
    commission: (req) => post('/v1/writs/commission', req),
    fulfil: (req) => post('/v1/writs/fulfil', req),
    cancel: (commission, rid) => post('/v1/writs/cancel', { commission, rid }),
    decline: (commission, rid) => post('/v1/writs/decline', { commission, rid }),
    goldPost: (req) => post('/v1/commission/gold/post', req),   // RP16: commissions paid in gold (goldCommissions.js)
    goldFill: (req) => post('/v1/commission/gold/fill', req),
    goldWithdraw: (commission) => post('/v1/commission/gold/withdraw', { commission }),
    goldDecline: (commission) => post('/v1/commission/gold/decline', { commission }),
    stores: (character) => post('/v1/stores/guild', { character }),
    deposit: (req) => post('/v1/stores/guild-deposit', req),
    withdrawStores: (req) => post('/v1/stores/guild-withdraw', req),
    contract: (req) => post('/v1/writs/contract', req),
    withdrawContract: (req) => post('/v1/writs/contract-withdraw', req),
  };
}

export function serviceBase(storage) {
  try {
    const v = storage?.getItem?.(SERVICE_KEY);
    return (typeof v === 'string' && /^https:\/\/\S+$/.test(v)) ? v : DEFAULT_ACCOUNT_SERVICE;
  } catch { return DEFAULT_ACCOUNT_SERVICE; }
}
