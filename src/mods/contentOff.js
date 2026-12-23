// @ts-check

// Owner switches for content: false turns a piece off. The client and the relay both read this one list.
// Switching content off never edits saves: its progress and items stay in the save and lead nowhere.
// It imports nothing, so any rules file can read it without a cycle.

export const CONTENT = Object.freeze({
  // Off: a new game starts no main quest (systems/quest/questBridge.js GAME_START_QUESTS, mainSpine.js).
  mainQuest: true,
  // Off: The Curse of Daggerfall is not the first quest of a new game (systems/quest/questBridge.js).
  curseOfDaggerfall: true,
  // Off: no Sky-Ketch voyage comes (net/ketch/ketchLaw.js ketchVoyageAt).
  skyKetch: false,
  // Off: no serpent day (net/serpentLaw.js isSerpentDay).
  seaSerpent: true,
  // Off: no new Hollow rises, and one already open ends on its own clock (net/sdLaw.js).
  abyssDungeons: false,
  // Off: the relay treats the Elite Breach as draining and shuts the arch (server/src/world/eg.js _egDraining).
  eliteBreach: false,
  // Off: no gate day (net/gateLaw.js isGateDay).
  dagonBreaches: false,
  // Off: the Witches' Festival never opens (net/festivalLaw.js festivalAt).
  witchesFestival: false,
  // Off: not offered at creation, and every character levels Daggerfall's way (characters/oblivionLeveling.js).
  oblivionLeveling: false,
  // Off: a death never ends a character, and Daggerfall's own respawn applies (systems/legacy/legacyHost.js).
  permadeath: false,
  // Off: one report from an account a day old confirms a map pixel or dungeon (net/nodeLaw.js WITNESS).
  witnessedGround: false,
  // Off: a chat line is sent as typed (net/wire.js); names, guild names, notes, and letters keep the filter.
  chatFilter: false,
  // On: in a town with two taverns or more, one picked by map id opens the shared hall (systems/magicTavern.js).
  magicTaverns: true,
  // Off: Envoy Valenis opens no portal and the Bazaar Betwixt cannot be entered (systems/bazaarBetwixt.js).
  bazaarBetwixt: true,
  // Off: no daily elite dungeons are picked and the game shows none (systems/eliteDungeons/edBook.js).
  eliteDungeons: true,
  // Off: no Company farm holds a market day (net/farm/marketLaw.js marketToday).
  farmMarkets: true,
  // Off: no Clan Elder summons comes, and a vampire lives by Daggerfall's rules (systems/vampire/vitae.js).
  vampireBlood: true,
  // Off: combat abilities (weapon, combination, racial and utility) leave the game, online and offline: the hotbar greys
  // them, the spellbook hides its Abilities page and learned abilities stay in the save (combat/abilities/progress.js).
  // On for the playtest week (fix plan R6.4, D14e). Weapon techniques are retired either way (R6.2), so off leaves plain
  // swings (and martial paths while they last).
  combatAbilities: true,
  // Off: no typing dots, voices, or spoken languages; bubbles go back to plain ones and the relay drops the talk fields
  // (net/talk/talkLaw.js talkOn).
  rpTalk: true,
  // Off: no RP profile, Story tab, RP status or relationships; the account service refuses their routes and the wire
  // drops the pose's status (net/rpProfileLaw.js, rp/rpProfileHost.js).
  rpProfile: true,
  // Off: /check and /contest say so and the relay rolls neither (rp/rolls/rpRolls.js, server/src/message/frames/rpr.js).
  rpRolls: true,
  // Off: no "Have your fortune read" row at temples and taverns, and /fortune says so (rp/rolls/fortunes.js).
  fortunes: true,
  // Off: no blank journals in shops, journals and players' books stay shut, no /note, and NPCs repeat no players' deeds
  // (src/written/, src/net/writtenLaw.js). Books, notes and rumours stay on the account service.
  writtenWorld: true,
  // Off: /chalk says so and no chalk is drawn (src/written/chalk.js). The marks stay on the account service.
  chalk: true,
  // Off: the RP suite's storyteller tools stand down: /npc, /scene, /sound, /music, /handout and /beacon answer that they
  // are switched off, and the game draws no beacon and plays no scene music (src/rp/storyteller/storytellerHost.js).
  storyteller: true,
  // Off: no Engine Fall omen, wave fight or Royal Wagon boss comes (net/engineFall/engineFallLaw.js engineFallRuns). On since
  // 2026-12-02.
  engineFall: true,
  // Off: no Royal Wagon sale, Star Reader menu or wagon upgrades (net/royalWagon/royalWagonLaw.js royalRuns). The relay
  // reads it too (server/src/world/royalDeed.js royalRelayRuns). On since 2026-12-02 (the Royal Caravan, phases A to D).
  royalWagon: true,
  // Off: a mine that is opened or turns over gets the old dome layout; on, a deep cavern (net/mine/mineResets.js). A mine
  // already open keeps its layout until its own next reset either way.
  deepCaverns: true,
  // Off: no Vaskarra in a cavern's den, which then stays empty (net/mine/mineWidowOps.js mineWidowFor). The relay reads it
  // too. On since 2026-12-03 (the cavern boss).
  cavernBoss: true,
  // Off: the Mining Society sells no upgrades (net/mine/mineLadder.js) - the desk hides its Upgrades tab, the account
  // service refuses a buy and mints no rung (`mk`), so the relay judges every miner at rung 0. On since 2026-12-04.
  kitLadder: true,
  // Off: no mech (net/mine/mineMech.js) - the desk hides its Mech tab, the account service refuses a step, the mech is
  // not stood with its maker and no `cm` goes to peers. On since 2026-12-04.
  mechCompanion: true,
  // Off: mines have no traits (net/mine/mineTraits.js) - no Brittle, Echoing, Infested, Haunted, Orc-held or Settled
  // mine and no trait line at an entrance; the relay, the page and the account service all read it.
  mineTraits: true,
  // Off: caverns have no situations (net/mine/mineSituations.js) - no old Society drill, geode, rival prospectors or
  // survey post; the relay, the page and the account service all read it.
  mineSituations: true,
  // Off: nothing wakes in a cavern's deep (net/mine/mineBig.js), however loud it gets.
  mineBigWakes: true,
  // Off: no Merchant's Counter shifts: the account service refuses them and the home trader offers none (net/counterLaw.js counterRuns).
  merchantCounter: true,
  // Off: "Past the Reeds", the ferrywoman of Wayrest (src/quests/files/FERRY01.js), is not offered and does not load.
  'quests.ferry01': true,
  // Off: the Legend of the Bay's chapters (src/quests/files/LG*.js) do not load, so the Legend host starts none and no
  // Legend rank can be earned. On since 2026-12-10, with chapter 1.
  'quests.legend': true,
  // Off: a new character starts in Privateer's Hold as before, not at Daggerfall's Nowhere Tavern with "A Name in the
  // Ledger" (src/quests/files/OPEN01.js, src/quests/openingLaw.js).
  'quests.opening': true,
  // Off: Embertales Chapter III (src/quests/files/ET*.js) does not load: no courier at Sentinel's post, no Last Watch.
  'quests.embertales': true,
  // Off: the regional quests of the Daggerfall region (src/quests/files/RQDF*.js), ten givers in ten of its towns, are
  // not offered and do not load. One switch per region.
  'quests.daggerfall': true,
  // Off: the regional quests of Sentinel (RQSE*.js), Wayrest (RQWR*.js) and the Alik'r Desert (RQAK*.js).
  'quests.sentinel': true,
  'quests.wayrest': true,
  'quests.alikr': true,
  // Off: the regional quests of Glenpoint (RQGP*.js), Dwynnen (RQDW*.js), Satakalaam (RQSK*.js) and the Ilessan Hills
  // (RQIH*.js).
  'quests.glenpoint': true,
  'quests.dwynnen': true,
  'quests.satakalaam': true,
  'quests.ilessan': true,
  // Off: the 46 questline quests (src/quests/files/QL*.js) do not load, so none of them is offered or started.
  'quests.questlines': true,
  // Off: that batch of Daggerfall's quests (src/quests/files/, tools/questBatches.mjs) does not load, so none of it is
  // offered or started. A batch goes by its quest list group.
  'quests.fighters': true,
  'quests.mages': true,
  'quests.thieves': true,
  'quests.brotherhood': true,
  'quests.temples': true,
  'quests.knights': true,
  // Merchants, commoners and nobility.
  'quests.folk': true,
  // Witches, vampires, and the cures for vampirism and lycanthropy.
  'quests.covens': true,
  // The Daedric princes' summons.
  'quests.daedra': true,
  // Foraging, Roleplay & Realism and Warm Ashes Ships.
  'quests.mods': true,
  // The main quest and Daggerfall's own starters (S*, _BRISIEN, the tutorial).
  'quests.main': true,
  // Off: Forts of Daggerfall's quests (src/quests/files/FOD*.js, mods/forts/quests/) do not load: no Marshal stands in a
  // palace, no fort quest joins a giver's pool and Duke Vocco has no work. Needs the mod's Enabled setting as well.
  'quests.fortsofdaggerfall': true,
  // Off: the guild jobs written for this game (src/quests/files/GW*.js, src/quests/guildwork/) do not load, and the
  // classic guilds hand out only Daggerfall's own quests at every rank.
  'quests.guildwork': true,
  // Off: no critters wander the wilderness, and none can be fed (world/critters/critterHost.js).
  critters: true,
  // Off: no mugging, no protection money, and moon sugar can't be sold or stirred into a keg (justice/street/).
  streetCrimes: true,
  // Off: no critter asks to come along, none is out, and no harvest gets a companion's help (world/critters/pals.js).
  critterPals: true,
  // Wayside finds (world/wayside/): broken carts, fallen travellers, camps, caches and graves beside the roads, and
  // waymarkers at junctions.
  wayside: true,
  // Off: the Hunters' Lodge clerk offers no Duty Finder, and nobody can queue for a duty (net/duty/dutyLaw.js).
  dutyFinder: true,
  // Off: no Pray row at temples or Witches' Covens, the household shrine is only furniture, and no blessing holds
  // (systems/devotion/, net/devotionLaw.js).
  devotion: true,
  // Off: no enemy runs from a fight: the classic coward's flight when alone and nearly dead and a broken pack's rout
  // (ai/tactics.js), a marked foe's or revenant's run at low health (revenants/revenant.js revenantFleeStep), and a
  // revenant's band scattering when it runs, kneels or falls (enemiesFlee). Every enemy fights to the end; revenants are
  // still made by their other deeds. Not fights, and kept: the leashes that walk a foe back (mines, wild giants), the
  // watch running from a werebeast, an arena ring-out and the Tithe-bearer.
  enemiesFlee: false,
});

export const contentOn = (/** @type {keyof typeof CONTENT} */ key) => CONTENT[key] === true;

// The bestiary kit (src/bestiary/): one switch per enemy file, `bestiary.<slug>`, and one for every hidden boss.
// Off: the enemy never swaps into a slot, no boss wakes, and the relay grants neither. A slug missing here is on.
/** @type {Readonly<Record<string, boolean>>} */
export const BESTIARY = Object.freeze({
  'bestiary.magebreaker-sentinel': true, 'bestiary.rattler': true, 'bestiary.sir-aldric-the-drowned': true,
  'bestiary.bosses': true,
  // the Duty Finder's bosses (net/duty/dutyLaw.js)
  'bestiary.duty-grave-warden': true, 'bestiary.duty-weeping-bride': true, 'bestiary.duty-ossric-unburied': true, 'bestiary.duty-gutrak-ironjaw': true, 'bestiary.duty-shaman-vrask': true, 'bestiary.duty-warlord-brugash': true, 'bestiary.duty-cinder-matron': true, 'bestiary.duty-ashen-seducer': true, 'bestiary.duty-kragh-lord-of-embers': true,
  // the shadow hunts round Cromwark (systems/shadowHunts/): the three hunters and their shades
  'bestiary.shadow-hunter-ysolde': true, 'bestiary.shadow-hunter-harrow': true, 'bestiary.shadow-hunter-maudrey': true, 'bestiary.lightless-shade': true,
  // the Breach's bosses (net/duty/dutyLaw.js `breach`)
  'bestiary.breach-wall-warden': true, 'bestiary.breach-lampless-abbess': true, 'bestiary.breach-long-shadow': true,
});
/** @param {string} slug */
export const bestiaryOn = (slug) => BESTIARY[`bestiary.${slug}`] !== false;
