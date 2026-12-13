// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, the Bounty Warden (FortBounty.cs). In the mod she stands in a Fighters Guild hall;
// here (owner, 2026-12-12) she stands in Bunnyfall's Hunters' Lodge, as her own person beside the Lodge's clerk. She buys
// the heads of fort lords (fortHeads.js): headPrice by the head's fort and the player's Mercantile, then the Lodge's
// rank share (lodgeBountyGold) and +2 Lodge standing a head, as the bounty board pays (bunnyServices.js).
// The contract part (heads promised to a quest) waits for the quests phase: `promised(head)` is its hook.
// She is drawn with a classic Daggerfall person flat (WARDEN_FLAT), not the mod's sprite: the mod's warden frames are
// 111-132 px tall with no record scale, so as an interior flat she stood 1.4 to 1.7 times a classic person (classic
// people flats are about 128 px with scale -100, about 78 px drawn), and the frames are pre-rendered, unlike the
// hand-painted people around her.
import { t } from '../../../ui/textManager.js';
import { SKILLS, skillValue } from '../../../characters/skills.js';
import { addGoldPieces, addItem } from '../../../items/inventory.js';
import { welkyndShards } from '../../../worldEvents/gateSpoils.js';
import { lodgeBountyGold, lodgeBountyPaid } from '../../../guilds/bunnyServices.js';
import { headPrice, headShards } from './fortPeopleLaw.js';
import { headsIn, headSeed } from './fortHeads.js';
import { modSetting } from '../../modSettings.js';
import { FORT_VENDOR } from '../fortSites.js';

/** The hall key she stands in, or null: a Hunters' Lodge, with the forts on. @param {string | null | undefined} guild @param {number} buildingKey */
export const bountyWardenHall = (guild, buildingKey) => (guild === 'hunters' && modSetting(FORT_VENDOR, 'Enabled') === true ? (buildingKey >>> 0) || 1 : null);

/** The idle record of a fort kind's archive (records 15-19 are the five idle facings; 15 faces the viewer). */
export const WARDEN_IDLE_RECORD = 15;
/** Her flat: TEXTURE.182 record 45, "adventuresome woman" in FLATS.CFG. */
export const WARDEN_FLAT = Object.freeze({ archive: 182, record: 45 });
export const wardenName = () => t('forts.warden.name', 'Bounty Warden');

/**
 * Stands the Warden in a Lodge's hall, a pace from its clerk (or at its first free spot).
 * @param {any[]} people the interior's people @param {number[][]} spots free standing spots @param {number} _hallKey the building's key
 */
export function seatBountyWarden(people, spots, _hallKey) {
  if (people.some((pn) => pn.bountyWarden)) return people.find((pn) => pn.bountyWarden);
  const clerk = people.find((pn) => pn.bunnyClerk === 'hunters') ?? people[0] ?? null;
  const at = clerk ? [clerk.x - 1.1, clerk.y, clerk.z + 0.4] : spots[1] ?? spots[0] ?? null;
  if (!at) return null;
  const warden = {
    ...(clerk ?? {}), x: at[0], y: at[1], z: at[2], textureArchive: WARDEN_FLAT.archive, textureRecord: WARDEN_FLAT.record,
    drawArchive: undefined, drawRecord: undefined, factionID: 0, questBehaviour: null, active: true,
    bunnyClerk: undefined, bountyWarden: true, editorPerson: { name: wardenName(), lines: [] },
  };
  people.push(warden);
  return warden;
}

/**
 * What she says and offers (a ChoiceWindow view).
 * @param {any} entity the player
 * @param {{ promised?: (head: any) => boolean, done: (note: string) => void }} o
 */
export function bountyWardenView(entity, { promised = () => false, done }) {
  const all = headsIn(entity.items), heads = all.filter((h) => !promised(h)), held = all.length - heads.length;
  if (!heads.length) {
    return { lines: [held
      ? t('forts.warden.promised', 'The warden shakes her head. "Someone hired you for that head. Take it to them. The Lodge won\'t pay for it twice."')
      : t('forts.warden.ask', '"Kill a bandit leader or an orc warchief and bring me the head. I\'ll pay you the Lodge\'s bounty for it. If someone hired you for that head, take it to them instead."')],
    options: [{ code: 'Escape', label: undefined, action: () => {} }] };
  }
  const merc = skillValue(entity, SKILLS.Mercantile);
  const total = lodgeBountyGold(heads.reduce((sum, h) => sum + headPrice(headSeed(h), merc), 0));
  const shards = heads.reduce((sum, h) => sum + headShards(headSeed(h), !!h.typeDependentData), 0);
  const names = heads.map((h) => h.name).join(', ');
  return {
    lines: [t('forts.warden.offer2', 'The warden looks over {heads}. "{worth} {total} gold and {shards} Welkynd Shards."', {
      heads: names, worth: heads.length === 1 ? t('forts.warden.thatOne', "That one's worth") : t('forts.warden.those', 'Those are worth'), total: String(total), shards: String(shards) })],
    options: [
      { code: 'KeyH', label: heads.length === 1 ? t('forts.warden.handOne', 'H - Hand over the head') : t('forts.warden.handAll', 'H - Hand over the heads'),
        // Paid at once; her line is deferred a tick so this window has left its slot first (bunnyHall.js does the same).
        action: () => { const note = payHeads(entity, heads, total, shards); Promise.resolve().then(() => done(note)).catch(() => {}); } },
      { code: 'Escape', label: undefined, action: () => {} },
    ],
  };
}

/** FortBounty.Pay: the heads leave the pack, the gold and the standing come in. Returns the line she says. */
export function payHeads(/** @type {any} */ entity, /** @type {any[]} */ heads, /** @type {number} */ total, /** @type {number} */ shards = 0) {
  for (const h of heads) {
    const i = entity.items.indexOf(h);
    if (i >= 0) entity.items.splice(i, 1);
    lodgeBountyPaid(entity);
  }
  addGoldPieces(entity, total);
  if (shards > 0) addItem(entity.items, welkyndShards(shards));
  return shards > 0
    ? t('forts.warden.paidShards', 'The Bounty Warden pays you {total} gold and {shards} Welkynd Shards.', { total: String(total), shards: String(shards) })
    : t('forts.warden.paid', 'The Bounty Warden pays you {total} gold.', { total: String(total) });
}
