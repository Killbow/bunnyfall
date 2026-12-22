// @ts-check
import { t } from './textManager.js';
import { ROLL_GAIN_DAY_MAX, ROLL_BOOK_RANK_MAX, SEAT_RANK } from '../net/npcChapterLaw.js';
import { ETHER_WORD } from '../world/ethericSea.js';
import { contentOn } from '../mods/contentOff.js';
import { CAMPS_MAX } from '../net/campLaw.js';
import { ED_REWARD_ARGENTS, ED_BATCH_S } from '../net/eliteDungeonLaw.js';
import { EF_EVERY_MS, EF_OMEN_MS, EF_OPEN_MS, EF_WAVES, EF_CINDERS_WAVE, EF_CINDERS_BOSS } from '../net/engineFall/engineFallLaw.js';
import { SERPENT_EVERY_DAYS, SERPENT_OMEN_MINUTE, SERPENT_RISE_MINUTE, SERPENT_SOUND_MINUTE } from '../net/serpentLaw.js';
import { TERRITORY_YIELD_PCT } from '../net/territoryLaw.js';
import { CHARTER_COMPANIES_MAX } from '../net/charterLaw.js';

// `content` names a switch in mods/contentOff.js: while it is off the page is left out, and flipping it brings the
// page back. Numbers a page states are read from the rule modules, so a page cannot drift from the game.
/** @typedef {{ id: string, group: string, title: string, trigger: string, body: ReadonlyArray<string>, points?: ReadonlyArray<string>, content?: string }} Tutorial */

export const TUTORIAL_GROUPS = Object.freeze([
  Object.freeze({ id: 'basics', title: 'Getting Started' }),
  Object.freeze({ id: 'combat', title: 'Combat & Magic' }),
  Object.freeze({ id: 'character', title: 'Your Character' }),
  Object.freeze({ id: 'world', title: 'Exploring' }),
  Object.freeze({ id: 'travel', title: 'Travel & Mounts' }),
  Object.freeze({ id: 'towns', title: 'Towns, Trade & Guilds' }),
  Object.freeze({ id: 'quests', title: 'Quests & Bounties' }),
  Object.freeze({ id: 'loot', title: 'Loot & Gear' }),
  Object.freeze({ id: 'livelihood', title: 'Professions & Survival' }),
  Object.freeze({ id: 'sea', title: 'Ships & the Sea' }),
  Object.freeze({ id: 'challenges', title: 'Challenges' }),
  Object.freeze({ id: 'legacy', title: 'Family & Legacy' }),
  Object.freeze({ id: 'vampire', title: 'Vampirism' }),
  Object.freeze({ id: 'online', title: 'Playing Online' }),
]);

export const MENU_ONLY = 'Menu only.';
const TOUR = 'Part of the welcome tour.';

// A page's words may be getters read through the text core when shown, so descriptors are copied, never spread.
/** @param {Tutorial} p */
const page = (p) => {
  /** @type {any} */ const d = Object.getOwnPropertyDescriptors(p);
  const list = (/** @type {'body'|'points'} */ k) => (d[k]?.get
    ? { get: () => Object.freeze([...(d[k].get.call(p) ?? [])]), enumerable: true }
    : { value: Object.freeze([...(p[k] ?? [])]), enumerable: true });
  return /** @type {Readonly<Tutorial>} */ (Object.freeze(Object.defineProperties({}, { ...d, body: list('body'), points: list('points') })));
};

const hour = (/** @type {number} */ minute) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** @type {ReadonlyArray<Readonly<Tutorial>>} */
export const ALL_TUTORIALS = Object.freeze([
  page({
    id: 'welcome', group: 'basics', title: 'Welcome to Campfire: Embertales', trigger: TOUR,
    body: [
      'You awaken in a small cave. Take what you need from your pack, find the way out and make for the nearest town.',
      'When you meet something new, a short note like this one explains it. You can read them all again under Menu > Tutorials.',
    ],
  }),
  page({
    id: 'movement', group: 'basics', title: 'Moving Around', trigger: TOUR,
    body: [
      '{MoveForwards} {MoveLeft} {MoveBackwards} {MoveRight} move you and the mouse turns your head. Hold {Run} to run. {Jump} jumps and {Crouch} crouches.',
    ],
    points: [
      'Jump at a ledge to pull yourself up, or walk into a wall to climb it.',
      '{FreeMouse} frees the cursor. Press it again to look around.',
      '{TogglePerspective} changes between first and third person.',
    ],
  }),
  page({
    id: 'interacting', group: 'basics', title: 'Using Things', trigger: TOUR,
    body: [
      'Look at a door, chest, lever or person and press {ActivateCenterObject} or {Interact}. The text under your crosshair says what will happen.',
      'Hold {ModeWheel} to choose Steal, Grab, Info or Talk. Info names a building from a distance.',
    ],
  }),
  page({
    id: 'hud', group: 'basics', title: 'The Bars and the Compass', trigger: TOUR,
    body: [
      'The three bars are your health, fatigue and magicka. The compass points toward the quest you are following, and the hotbar at the bottom holds items and spells.',
    ],
    points: [
      '{Inventory} inventory, {CharacterSheet} character, {LogBook} quest log, {AutoMap} map.',
      '{Status} tells you where you are and the date.',
    ],
  }),
  page({
    id: 'menu', group: 'basics', title: 'The Menu and Saving', trigger: TOUR,
    body: [
      '{Escape} opens the menu. Saving, loading and settings are under the System tab.',
      '{QuickSave} saves your game at once and {QuickLoad} loads that save. Save often.',
    ],
    points: [
      'Every feature Embertales adds can be turned off under Settings > Features.',
      'Online, the world goes on while the menu is open.',
    ],
  }),

  page({
    id: 'interface', group: 'basics',
    get trigger() { return t('tutorials.interface.trigger', 'When you first change the interface theme.'); },
    get title() { return t('tutorials.interface.title', 'Interface Themes'); },
    get body() {
      return [
        t('tutorials.interface.body1', 'The game has one interface and four looks for it: Classic, Enhanced Plus, GrimoireUI, and Embertales Grimoire. Open the menu, choose Overhauls, and pick one under Interface Theme.'),
        t('tutorials.interface.body2', 'The whole game changes at once. Nothing reloads, and any window you have open stays open. A theme changes only how things look, never what they do.'),
      ];
    },
    get points() {
      return [
        t('tutorials.interface.colors', 'Item rarity, health, Magicka, fatigue, and warning colors mean the same thing in every theme.'),
        t('tutorials.interface.escape', 'Escape, or the back button on a controller, closes the window on top.'),
        t('tutorials.interface.layout', 'Buttons and panels stand in the same place in every theme. Under Overhauls, Inventory layout sets your pack centered or side by side, whatever theme you wear.'),
      ];
    },
  }),
  page({
    id: 'accessibility', group: 'basics', trigger: MENU_ONLY,
    get title() { return t('tutorials.access.title', 'Motion and Danger Colors'); },
    get body() {
      return [
        t('tutorials.access.body1', 'Settings has a Reduced motion switch. With it on, windows, menus, and the HUD stop sliding, pulsing, and shaking. The game also follows your system’s reduced-motion setting.'),
        t('tutorials.access.body2', 'Danger colors changes the colors of incoming attack outlines, safe ground, and hazards. Danger fill sets how strongly attack areas are filled in. The outline always stays visible.'),
      ];
    },
  }),

  page({
    id: 'combat', group: 'combat', title: 'Fighting', trigger: 'When you first draw a weapon.',
    body: [
      '{ReadyWeapon} draws your weapon and {SwingWeapon} attacks. How you move the mouse decides the swing.',
      'If you keep missing, your skill or weapon is too weak for that enemy. You can always run.',
      'Raising a weapon skill to 25, 50, 75 and 100 teaches that weapon\'s abilities. Find them on the Abilities page of your spellbook and put them on your hotbar.',
    ],
    points: [
      '{SwitchHand} changes hands, or which hand leads when both are armed.',
    ],
  }),
  page({
    id: 'death', group: 'combat', title: 'Dying', trigger: 'When you first die.',
    body: [
      'Online, you wake at the nearest temple, town or graveyard, and lose a tenth of the gold you were carrying. Gold in the bank is safe.',
      'Offline, it depends on your family. An Enduring family rises again, a little older. In a Bloodline family death is final and your heir carries on. With Project Legacy off, load a save.',
    ],
  }),
  page({
    id: 'spellbook', group: 'combat', title: 'Casting Spells', trigger: 'When you first open your spellbook.',
    body: [
      '{CastSpell} opens your spellbook. Choose a spell, then aim and cast it with {ActivateCenterObject}. With a one-handed weapon drawn and your other hand empty, the spell waits in that hand and {SwingWeapon} still swings the weapon.',
      '{RecastSpell} casts your last spell again and {AbortSpell} cancels it. The Mages Guild sells spells and lets you make your own.',
    ],
  }),
  page({
    id: 'spellmaker', group: 'combat', title: 'Making Spells', trigger: 'When you first open the spellmaker.',
    body: [
      'Pick up to three effects and set their duration, chance and magnitude. Then pick who the spell hits and its element.',
      'The stronger the spell, the more gold it costs to make and the more magicka to cast.',
    ],
  }),
  page({
    id: 'magic-items', group: 'combat', title: 'Magic Items', trigger: 'When you first use a magic item.',
    body: [
      'Some enchanted items work while you wear them. Others must be used: press {UseMagicItem} and choose one.',
      'Every use wears the item down, so have it repaired.',
    ],
  }),
  page({
    id: 'daedra-summoning', group: 'combat', title: 'Summoning Daedra', trigger: 'When you first ask to summon a Daedra Prince.',
    body: [
      'For a fee, summoners at the Mages Guild, some temples and the witch covens will call up a Daedra Prince, but only on the right days.',
      'Do what the Prince asks and you\'ll get one of their artifacts.',
    ],
  }),
  page({
    id: 'quickslots', group: 'combat', title: 'The Hotbar', trigger: 'When you first use the hotbar.',
    body: [
      '{QuickUse1}, {QuickUse2}, {QuickSpell}, {QuickOffHand} and {Hotbar5} to {Hotbar10} use the items and spells on your hotbar.',
      'To fill a slot, drag an item from your inventory or a spell from your spellbook onto it.',
    ],
  }),

  page({
    id: 'inventory', group: 'character', title: 'Inventory', trigger: 'When you first open your inventory.',
    body: [
      '{Inventory} opens your inventory. Place items on your figure to equip them. Wear armor wherever you can and carry a weapon you are skilled with.',
      'Carrying too much slows you down. Sell what you don\'t need.',
    ],
  }),
  page({
    id: 'wallet', group: 'character', title: 'Your Wallet', trigger: 'When you first open your wallet.',
    body: [
      'Your wallet holds your gold, letters of credit, Deadlands Embers and Welkynd Shards. Online, it also shows your account\'s Imperial Argents.',
    ],
  }),
  page({
    id: 'character-sheet', group: 'character', title: 'Your Character', trigger: 'When you first open your character sheet.',
    get body() {
      return [
        t('tutorials.characterSheet.intro', 'Here are your attributes, your skills and your standing with each faction. Skills improve with use, and when your class skills have risen far enough you gain a level.'),
        t('tutorials.characterSheet.skillRaiseStats', 'A skill you’ve used goes up when you rest or travel, at most once every 6 hours. Your Stats page shows how close each one is.'),
      ];
    },
  }),
  page({
    id: 'level-up', group: 'character', title: 'Gaining a Level', trigger: 'When you first level up.',
    body: [
      'You gained a level. Open your character sheet to spend your bonus points on your attributes.',
    ],
  }),
  page({
    id: 'rest', group: 'character', title: 'Resting', trigger: 'When you first rest.',
    body: [
      '{Rest} lets you rest to recover, or wait until a certain hour, like when a shop opens. You can\'t rest with enemies nearby.',
      'Sleeping in the open is dangerous. A room at an inn is safer.',
    ],
  }),
  page({
    id: 'reputation', group: 'character', title: 'Reputation', trigger: MENU_ONLY,
    body: [
      'Guilds, temples, knightly orders and the people of each region remember what you do. Quests raise your standing and crimes lower it. Bad standing recovers slowly.',
      'Good standing brings better prices and higher rank.',
    ],
  }),
  page({
    id: 'afflictions', group: 'character', title: 'Disease and Curses', trigger: 'When you first get sick.',
    body: [
      'Bites and filth can bring disease, and a disease grows worse with time. Temples, potions and spells can cure it.',
      'Vampirism and lycanthropy are curses. Here a vampire doesn\'t burn in sunlight, but is weaker by day and stronger at night.',
    ],
  }),

  page({
    id: 'automap', group: 'world', title: 'The Map', trigger: 'When you first open the map.',
    body: [
      '{AutoMap} shows a map of your surroundings: the parts of a dungeon you have explored, or the streets and buildings of a town.',
      'Drag to move it and scroll to zoom. Right-click to set a marker.',
    ],
  }),
  page({
    id: 'dungeons', group: 'world', title: 'Dungeons', trigger: 'When you first enter a dungeon.',
    body: [
      'Dungeons are big and easy to get lost in. Check your map often and look for levers and secret doors. The way out is the way you came in.',
    ],
  }),
  page({
    id: 'searchables', group: 'world', title: 'Searching', trigger: 'When you first search something.',
    body: [
      'You can search coffins, shelves, gravestones, chests and crates. You might find gold, nothing at all, or something that wakes up.',
    ],
  }),
  page({
    id: 'torches', group: 'world', title: 'Torches', trigger: 'When you first light a torch.',
    body: [
      'Carry a torch or lantern in your off hand to see in the dark. {TorchToggleLight} lights it or puts it out, {TorchDrop} drops it and {TorchThrow} throws a torch.',
      'Drawing a two-handed weapon puts out your torch.',
    ],
  }),
  page({
    id: 'camps', group: 'world',
    get title() { return t('tutorials.camps.title', 'Camps'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.camps.body1', 'Online, a tent pitched outdoors with the camping kit stays as a camp until you pack it up. You can have up to {max} camps at once.', { max: CAMPS_MAX }),
        t('tutorials.camps.body2', 'Under Holdings > Camps you can mark a camp on your map or pack it up.'),
      ];
    },
  }),
  page({
    id: 'crime', group: 'world', title: 'Crime', trigger: 'When the law first catches up with you.',
    body: [
      'Theft, trespassing and attacking innocent people are crimes. When a guard stops you, you can pay the fine, stand trial or resist.',
      'Murder and treason get you banished from the region for 30 days. The region\'s temple sells pardons.',
    ],
  }),

  page({
    id: 'travel-map', group: 'travel', title: 'The Travel Map', trigger: 'When you first open the travel map.',
    body: [
      '{TravelMap} opens the map of the whole land. Choose a place to travel there. The journey takes days in the game but only a moment for you.',
      'You choose how fast to go, how to travel and whether to camp or stay at inns. Online, overland journeys follow the roads instead.',
    ],
  }),
  page({
    id: 'travel-view', group: 'travel', title: 'The Overworld', trigger: 'When you first open the Overworld.',
    body: [
      'Open it with the Overworld button at the foot of the map. Click a town to travel there by road, or open ground to go straight there. You can stop and step out anywhere.',
      '{FollowPaths} follows the road ahead.',
    ],
  }),
  page({
    id: 'carriages', group: 'travel', title: 'Carriages', trigger: 'When you first hire a carriage.',
    body: [
      'Carriage drivers wait outside the gates of walled cities. Talk to one to ride to another town. You pay a daily fare, plus the inns on the way.',
    ],
  }),
  page({
    id: 'horse', group: 'travel', title: 'Horses', trigger: 'When you first choose how to travel.',
    body: [
      'Every town has a stable that sells horses. {Transport} chooses how you travel: on foot, on horseback or by cart.',
      '{HorseMount} mounts and dismounts. Your horse walks, and holding {Run} makes it gallop. Don\'t gallop into people in town: trampling them is a crime. {HorseSummon} calls your horse and wagon to you.',
    ],
  }),
  page({
    id: 'wagon', group: 'travel', title: 'Wagons', trigger: 'When you first use a wagon.',
    body: [
      'Wagon yards sell carts and wagons for hauling goods. The Open Wagon and the Caravan need two horses.',
      'Never leave a wagon standing on a town road. After ten minutes the watch tows it out of town, cargo and all.',
    ],
  }),
  page({
    id: 'portal-stone', group: 'travel', title: 'Portal Stones', trigger: 'When you first use a portal stone.',
    body: [
      'Use a portal stone and choose any place on the map. A portal stays open for 30 seconds, and online anyone near you may follow. Each stone works only once.',
      'They don\'t work indoors, in dungeons or with enemies nearby.',
    ],
  }),

  page({
    id: 'talk', group: 'towns', title: 'Talking', trigger: 'When you first talk to someone.',
    body: [
      'Ask people for directions, news or work. Your manner, their mood and your reputation decide what they tell you.',
      'Ask about a building more than once and they may mark it on your map.',
    ],
  }),
  page({
    id: 'shops', group: 'towns', title: 'Shops', trigger: 'When you first trade with a shopkeeper.',
    body: [
      'Each shop buys certain goods. Pawnbrokers take nearly anything. Smiths buy weapons and armor and make repairs.',
      'Prices depend on your Mercantile skill. Most shops close at night.',
    ],
  }),
  page({
    id: 'bank', group: 'towns', title: 'Banks', trigger: 'When you first visit a bank.',
    body: [
      'Banks keep your gold safe and write letters of credit, which weigh nothing. They also lend money and sell houses and ships. Each region\'s bank keeps its own accounts.',
    ],
  }),
  page({
    id: 'guilds', group: 'towns',
    get title() { return t('tutorials.guilds.title', 'Guilds'); },
    get trigger() { return t('tutorials.guilds.trigger', 'When you first visit a guild.'); },
    get body() {
      return [
        t('tutorials.guilds.body1', 'Join a guild for its services and its work. Do the work and train the skills it teaches to rise in rank.'),
        t('tutorials.guilds.body2', 'You can join one temple, one knightly order, and as many guilds as will take you.'),
      ];
    },
    get points() { return [t('tutorials.guilds.online', 'Online, reviews only promote you up to rank {cap}. Ranks {officer} and {master} are chapter chairs (see Guild Chapters).', { cap: ROLL_BOOK_RANK_MAX, officer: SEAT_RANK.officer, master: SEAT_RANK.master })]; },
  }),
  page({
    id: 'tavern', group: 'towns', title: 'Taverns', trigger: 'When you first visit a tavern.',
    body: [
      'Taverns sell food, drink and rooms. A rented room is the safest place to sleep, and the regulars are a good source of news and work.',
    ],
  }),
  page({
    id: 'tavern-cards', group: 'towns', title: 'Card Games', trigger: 'When you first sit at a card table.',
    body: [
      'Play Texas Hold\'em, Iliac Hand or The King\'s Gambit against the locals, and the first two against other players too. Online, one table plays for real gold.',
      'Cards you collect go into your Card Binder, kept under Menu > Holdings > Collections.',
    ],
  }),
  page({
    id: 'kings-gambit', group: 'towns',
    get title() { return t('tutorials.kingsGambit.title', 'The King\'s Gambit'); },
    get trigger() { return t('tutorials.kingsGambit.trigger', 'When you first sit down to The King\'s Gambit.'); },
    get body() {
      return [
        t('tutorials.kingsGambit.body1', 'A war game of armies and kings, played on a board laid over a tavern’s card table. Pick a regular to play against, put down your stake and raise your army.'),
        t('tutorials.kingsGambit.body2', 'On your turn, move your pieces, attack and drink potions. Take the enemy king to win, and don’t lose yours.'),
      ];
    },
  }),
  page({
    id: 'holdings', group: 'towns', title: 'Houses', trigger: 'When you first look at buying or renting a house.',
    body: [
      'Offline, banks sell houses. Online, you can buy up to three empty houses at their front doors and choose who can enter.',
      'A house is a safe place to sleep, to keep your belongings and to furnish as you like.',
    ],
  }),
  page({
    id: 'notice-board', group: 'towns', title: 'Notice Boards', trigger: 'When you first read a notice board.',
    body: [
      'Online, a town\'s notice board carries notices from other players, work orders, the market, player stalls and guild news.',
    ],
  }),

  page({
    id: 'quests', group: 'quests', title: 'Quests', trigger: 'When you first get quest news or open your log.',
    body: [
      '{LogBook} and the Quests tab of the menu keep track of your quests. Read them carefully, since they tell you who to find and where.',
      'Many quests have a time limit. Turning down work costs you nothing, except in the main story.',
    ],
  }),
  page({
    id: 'questlines', group: 'quests',
    get title() { return t('tutorials.questlines.title', 'Questlines'); },
    get trigger() { return t('tutorials.questlines.trigger', 'When you first take a quest with objectives.'); },
    get body() {
      return [
        t('tutorials.questlines.body1', 'The Quests tab lists what each quest wants and ticks off each step. Some quests make you choose, and each choice ends differently.'),
        t('tutorials.questlines.gearBody', 'Some quests let you pick a piece of gear when you finish them. The quest’s page says so. Questlines are longer stories told over several quests, and the same tab lists them.'),
      ];
    },
  }),
  page({
    id: 'quest-guide', group: 'quests', title: 'Tracking Quests', trigger: 'When you first track a quest.',
    body: [
      'A quest you follow is shown at the top right, and its goal is marked on your compass and map. Settings > Features sets how exact the marks are.',
    ],
  }),
  page({
    id: 'bounties', group: 'quests', title: 'Bounties', trigger: 'When you first read a bounty board.',
    body: [
      'Bounty boards list four hunts. Take one and head for the middle of its black circle on your map, or the dungeon it names. There your target shows itself, or you\'re told which way to go, and the Quests tab keeps track. The final kill pays gold and an item, and raises your standing in the region.',
    ],
  }),
  page({
    id: 'notebook', group: 'quests', title: 'Notebook', trigger: 'When you first open your notebook.',
    body: [
      '{NoteBook} opens your notebook. It holds your own notes and a record of the quests you have finished.',
    ],
  }),

  page({
    id: 'loot', group: 'loot', title: 'Loot', trigger: 'When you first loot something.',
    body: [
      '{QuickLootAll} takes everything from a body or pile. {QuickLootOpen} opens the full window.',
      'The color of an item\'s name shows its rarity. From lowest to highest: Common, Magic, Rare, Legendary, Aetheric, Artifact, and Gilded. Rarer items have more powers, and better ones.',
    ],
  }),
  page({
    id: 'materials', group: 'loot', title: 'Materials Bag', trigger: 'When you first gather a crafting material.',
    body: [
      'Online, a Materials Bag holds up to 300 kg of crafting materials without adding to your burden. General stores sell them, one to each player.',
    ],
  }),
  page({
    id: 'reforge', group: 'loot', title: 'Reforging', trigger: 'When you first visit the Reforge.',
    body: [
      'At the Mages Guild, spend Welkynd Shards and gold to choose a replacement bonus, raise a bonus to its maximum, or raise an item’s rarity and choose new bonuses.',
      'Salvage breaks gear you don\'t need into crafting materials, and magic gear into Welkynd Shards as well.',
    ],
  }),
  page({
    id: 'gem-sockets', group: 'loot', title: 'Gems', trigger: 'When you first set a gem.',
    body: [
      'Weapons have one to three sockets, depending on their size. Armor has one. Setting a gem costs nothing and lends its power to the item.',
    ],
  }),
  page({
    id: 'sigil-sets', group: 'loot', title: 'Sigil Sets', trigger: 'When you first look at a set item.',
    body: [
      'Items that bear the same sigil form a set. Wear 2, 4 or 6 pieces to gain the set\'s powers, which grow with your Renown and with your weakest piece.',
      'Sets work only online and never in duels. The Sigil Broker sells set pieces for Deadlands Embers.',
    ],
  }),

  page({
    id: 'foraging', group: 'livelihood', title: 'Gathering', trigger: 'When you first gather something.',
    body: [
      'With the right tool you can gather herbs, ore, wood, fish and game. Look at something you can gather and choose what to do. {ActChoice} switches between the choices.',
    ],
  }),
  page({
    id: 'professions', group: 'livelihood', title: 'Professions', trigger: 'When you first gather something.',
    body: [
      'Online, gathering, crafting and selling improve your professions. {Professions} opens them, and your stored goods are under Holdings > Stores in the same window.',
    ],
  }),
  page({
    id: 'crafting', group: 'livelihood',
    get title() { return t('tutorials.crafting.title', 'Crafting'); },
    get trigger() { return t('tutorials.crafting.trigger', 'When you first gather something.'); },
    get body() { return [t('tutorials.crafting.body', 'Online, stand at a station and press {Professions} to open its Crafting page. You can cook at any fire.')]; },
    get points() {
      return [
        t('tutorials.crafting.shops1', 'Forge: Weaponsmiths, Armorers. Loom: Clothing Stores. Workbench: Furniture Stores, joineries.'),
        t('tutorials.crafting.shops2', 'Jeweler\'s bench: Pawn Shops, Gem Stores. Mason\'s bench: General Stores. Alchemy: Alchemists, Mages Guilds. Enchanting: Mages Guild halls.'),
        t('tutorials.crafting.more', 'Your home can have stations too. Each crafting profession under {Professions} explains more.'),
      ];
    },
  }),
  page({
    id: 'survival', group: 'livelihood', title: 'Hunger and Cold', trigger: 'When a need first shows on your screen.',
    body: [
      'You need food, water, warmth and sleep. Signs at the left edge of the screen show what you lack, and on Boons what you have earned.',
      'Survival can be Off, Boons (the default), Casual or Hard, set under Settings > Features. On Boons, needs that are met give bonuses. On Hard, neglected needs hurt you and can make you ill.',
    ],
  }),

  page({
    id: 'ships', group: 'sea', title: 'Sailing', trigger: 'When you first board a boat.',
    body: [
      'Shipyards in port towns sell ships. A rowboat comes in parts that you put together at any water. A bigger ship stays where you bought it, until you send for it from the shipyard\'s Your fleet page.',
      'At the helm, {BoatToggleSail} raises or lowers the sail and {BoatSailUp} and {BoatSailDown} trim it. {BoatDisembark} leaves the helm.',
    ],
  }),
  page({
    id: 'shipyard', group: 'sea', title: 'Shipyards', trigger: 'When you first visit a shipyard or a shipwright.',
    body: [
      'Port towns have a shipyard by the water. The shipmaster sells ships and buys yours, and repairs and refits any ship of yours in port.',
      'Its crew hall has new sailors for hire each day. You can also hail the shipwright from the helm in a port\'s harbor.',
    ],
  }),
  page({
    id: 'lighthouse', group: 'sea', title: 'Lighthouses', trigger: 'When you first climb a lighthouse.',
    body: [
      'Port towns have a lighthouse, lit from dusk till dawn. Speak with the keeper or use the tower door to climb to the gallery.',
      'The hatch on the gallery takes you back down.',
    ],
  }),
  page({
    id: 'naval-combat', group: 'sea', title: 'Fighting at Sea', trigger: 'When you first take a ship\'s cargo.',
    body: [
      'Turn broadside to a ship, hold {SwingWeapon} to aim and let go to fire. Batter a ship until it surrenders, then board it and take its cargo.',
      'Piracy is a crime.',
    ],
  }),
  page({
    id: 'sea-serpent', group: 'sea', content: 'seaSerpent',
    get title() { return t('tutorials.serpent.title', 'The Sea Serpent'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.serpent.body1', 'Online, a sea serpent comes every {days} days. The weather turns at {omen}, it rises at {rise}, and it dives again at {dive}, by the game’s clock.', { days: SERPENT_EVERY_DAYS, omen: hour(SERPENT_OMEN_MINUTE), rise: hour(SERPENT_RISE_MINUTE), dive: hour(SERPENT_SOUND_MINUTE) }),
        t('tutorials.serpent.body2', 'A teal ring on the map marks its waters, out on a shipping lane. Sail there with others. Everyone who fights it earns their own share.'),
      ];
    },
  }),

  page({
    id: 'arena', group: 'challenges', title: 'The Arena', trigger: 'When you first visit the arena.',
    body: [
      'The arena stands in the province\'s capital. Speak with the Herald at the gate to fight. The Red and Blue Banner recruiters will sign you up, and the bookmaker takes bets.',
      'There are ten ranks to climb, and the purse reaches 10,000 gold. One defeat ends your run, and potions are forbidden.',
    ],
  }),
  page({
    id: 'oblivion-gate', group: 'challenges', content: 'dagonBreaches', title: 'Dagon\'s Breach', trigger: 'When you first go through Dagon\'s Breach.',
    body: [
      'Online, Dagon\'s Breach opens every two hours for ten minutes. About fifteen minutes before, the sky turns red and the map marks the place. Go through to face its master alongside everyone else.',
      'Each fighter wins their own spoils: gold, gear, a Deadlands Ember and perhaps a piece of Ruhn\'s Regalia.',
    ],
  }),
  page({
    id: 'abyss', group: 'challenges', content: 'abyssDungeons', title: 'The Abyss Dungeon', trigger: 'When you first enter the Abyss Dungeon.',
    body: [
      'Online, there is one Abyss Dungeon at a time, near a city in the busiest region. Look for the pillar of light, or listen to the talk in that city\'s taverns.',
      'The Rift at its end leads to the Shattered Hour and the Brass Remnant. You have only one life in there.',
    ],
  }),
  page({
    id: 'sky-ketch', group: 'challenges', content: 'skyKetch',
    get title() { return t('tutorials.skyKetch.title', 'The Sky-Ketch'); },
    get trigger() { return t('tutorials.skyKetch.trigger', 'When you first ride the anchor-lift up to the Sky-Ketch.'); },
    get body() {
      return [
        t('tutorials.skyKetch.body1', 'Every ten hours the Sky-Ketch hangs over the fields east of the capital for seven hours. Ride its anchor-lift up with your party, up to eight players.'),
        t('tutorials.skyKetch.body2', 'Carry aether cells to the engine. If you’re hit, you drop the cell. Nets catch you if you fall, and only death sends you back to the fields below.'),
      ];
    },
  }),
  page({
    id: 'ocean-holes', group: 'challenges', title: 'Ocean Holes', trigger: 'When you first dive into an Ocean Hole.',
    body: [
      'Black holes in the seabed under purple mist lead down to flooded dungeons. Watch your breath.',
    ],
  }),
  page({
    id: 'elite-dungeons', group: 'challenges', content: 'eliteDungeons',
    get title() { return t('tutorials.elite.title', 'Elite Dungeons'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.elite.body1', 'Online, a few dungeons at a time are held by Cromwark’s creatures, and then by Sifrit. New ones are chosen every {hours} hours, and your map marks them.', { hours: ED_BATCH_S / 3600 }),
        t('tutorials.elite.body2', 'Clear out the guardians, then defeat Sifrit to cleanse the dungeon. A cleanse pays {argents} Imperial Argents.', { argents: ED_REWARD_ARGENTS }),
      ];
    },
  }),
  page({
    id: 'engine-fall', group: 'challenges', content: 'engineFall',
    get title() { return t('tutorials.engineFall.title', 'Engine Fall'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.engineFall.body1', 'Online, an engine falls from the sky every {hours} hours. A red star crosses the sky {omen} minutes before, and the map marks where it lands.', { hours: EF_EVERY_MS / 3_600_000, omen: EF_OMEN_MS / 60_000 }),
        t('tutorials.engineFall.body2', 'Step into its red circle to fight. {waves} waves come, then the Orrery Heart. The circle goes cold {open} minutes after the fall.', { waves: EF_WAVES, open: EF_OPEN_MS / 60_000 }),
      ];
    },
    get points() {
      return [
        t('tutorials.engineFall.cinders', 'Each wave pays {wave} Star Cinders and the Heart pays {boss}. The Heart sometimes leaves a Heart Cinder.', { wave: EF_CINDERS_WAVE, boss: EF_CINDERS_BOSS }),
        t('tutorials.engineFall.guest', 'A guest keeps Cinders only by adding a username within a week.'),
      ];
    },
  }),

  page({
    id: 'legacy', group: 'legacy', title: 'Family', trigger: 'When your heir first takes over.',
    body: [
      'Befriend someone, court them in conversation and marry at their town\'s temple. Children may follow.',
      'In an Enduring family you rise again after death. In a Bloodline family death is final and your heir carries on. {LegacyFamily} opens your family tree.',
    ],
  }),
  page({
    id: 'revenants', group: 'legacy', title: 'Revenants', trigger: 'When you first meet a revenant.',
    body: [
      'An elite foe that kills you or escapes may return as a revenant: named, stronger and better armed.',
      'Defeat it and it kneels. Then you decide whether to kill it or spare it.',
    ],
  }),
  page({
    id: 'companions', group: 'legacy', title: 'Companions', trigger: 'When a revenant first kneels to you.',
    body: [
      'Spare a revenant and it swears to follow you. You can keep six, with three at your side. Manage them under Menu > Holdings.',
    ],
  }),

  page({
    id: 'vampire-bitten', group: 'vampire', title: 'Bitten: Choosing a Bloodline', trigger: 'When the fever first calls you to a bloodline, or when you first wake as a vampire.',
    body: [
      'A vampire\'s bite starts a fever, and a few days later you turn. The turning waits until a bloodline claims you.',
      'To be claimed, go by night to a clan\'s Court, in the back room of a tavern in its seat city. Each bloodline has its own strength and its own bane.',
      'Once you turn, a Clan Elder of your bloodline writes to you and names a tavern to meet in, after dark. Meeting them awakens the Beast. Until then you are an ordinary vampire.',
    ],
  }),
  page({
    id: 'vampire-awakened', group: 'vampire', title: 'Vitae and the Beast', trigger: 'When the Elder awakens the Beast in you.',
    body: [
      'Vitae is how full of blood you are, from 0 to 100. It drains about 12 a game day, faster for the Haarvenu, and gently while you rest, loiter, or fast travel. The Kiss, thralls, and your powers spend it.',
      'As Vitae falls, the Beast rises: Sated from 70, Thirsty from 45, Hungry from 25, Ravenous from 10, and Starving below 10. Starving vampires cannot rest or use powers, and Ravenous ones are strong but hard to talk to.',
      'Feed to fill it. A drink gives about 30 Vitae and a drain about 60. For most bloodlines, blows that draw blood from an enemy give a few Vitae, even when Starving, so a fight can pull you back.',
    ],
  }),
  page({
    id: 'vampire-blood', group: 'vampire', title: 'Blood Types and Quality', trigger: 'When the Elder awakens the Beast in you.',
    body: [
      'Everyone has a blood type: Scholar, Warrior, Rogue, Noble, Worker, or Beast. Priests and clerks are Scholars, guards and smiths Warriors, couriers and minstrels Rogues, and merchants and innkeepers Nobles. Most others are Workers.',
      'Blood and Vitae are two different numbers. Vitae is how full you are. Blood quality is how good the last blood you drank was, and it drops 10 points a day.',
      'Quality is a percentage: thin under 25, fair from 25, good from 50, rich from 75, and potent from 95. Fair blood or better gives resonance, a few points to the stats and skills of its type.',
      'The T on your blood chip is the tier, from T1 for fair blood to T4 for potent. Scholar blood helps spells, Warrior blood helps blades, and Rogue blood helps stealth.',
      'Point at anyone to see their blood type and quality under their name. Merchants, nobles, and guildsmen usually have the richest blood. Stale blood from prisoners or vials is capped at 65 percent and cannot calm a Ravenous Beast.',
    ],
  }),
  page({
    id: 'vampire-feeding', group: 'vampire', title: 'Feeding: Kiss, Drink, Drain', trigger: 'When you first lean over someone to feed.',
    body: [
      'Switch to Steal mode and use a person or a sleeper\'s bed. Each person can be fed on once a day, and only a feed that goes through counts.',
      'The Kiss costs a little Vitae and clouds their memory, so no one suspects. Even with no Vitae left it still works, but the hungrier the Beast, the more likely it is to fail.',
      'Drink gives more and leaves them weak, but they may call the watch. Drain kills them, giving the most blood for the worst crime.',
      'Fighting also feeds you: a landed blow on a foe that bleeds gives a few Vitae. Undead and constructs give none. In Steal mode, a blow that would kill a person takes them alive instead and sends them to your Haven as a prisoner.',
      'Being seen is a crime: any bite in view of others is Assault, and a kill is Murder. Each breach makes the region warier, and a wary region may hide watchers you cannot see.',
      'Houses are full at night. A house can hold several sleepers, and each can be fed on once a day. Prisoners in your Haven are safe blood too.',
    ],
  }),
  page({
    id: 'vampire-thralls', group: 'vampire', title: 'Prisoners and Thralls (Work in Progress)', trigger: 'When you first take a prisoner or enthrall someone.',
    body: [
      'Prisoners, thralls and enthralling are still a work in progress. They work, but expect rough edges, and they may change.',
      'Kiss someone unseen and take them to your Haven. A prisoner can be tapped for stale blood, bottled into a vial, tended, or bound as a servant.',
      'A servant costs a little Vitae a day, and so does a social thrall such as a loyal innkeeper or watchman. Unpaid thralls lose loyalty. A rest, a loiter, or fast travel costs them one day of upkeep at most.',
    ],
  }),
  page({
    id: 'vampire-court', group: 'vampire', title: 'Courts, Penance and the Masquerade', trigger: 'When the Elder awakens the Beast in you.',
    body: [
      'Every clan keeps a Court in the back room of each tavern in its seat city. After dark, the tavern door shows an extra choice: "The (clan) Court (back room)". Use it to open the Court window, which shows each region\'s heat and your strikes.',
      'Each region keeps a heat from 0 to 100 and cools 10 a day. A bite someone saw, a victim crying for the watch, a drained body, a missing person, a thrall breaking free, and a power cast in view all raise it. Hot regions send witch hunters at night and put hidden watchers at feeds.',
      'The clan that holds the region also counts a strike for a bite seen, a drained body, a murder or a thrall breaking free, and wants a tithe of 100 gold a strike. Three strikes, or a death someone saw, start a Blood Hunt: assassins at night, and your own clan withholds its strength and Disciplines.',
      'To end a hunt, ask the Court for penance in its back room. It gives you a quest, and finishing it lifts the hunt. You can pay the tithe in gold or in Vitae, and do the Court\'s work to forgive a strike. A Court left in peace for seven days forgives one strike by itself.',
    ],
  }),
  page({
    id: 'vampire-gift', group: 'vampire', title: 'The Clan Gift', trigger: 'When the Elder awakens the Beast in you.',
    body: [
      'Your bloodline gives you three things: a strength, a bane, and two Disciplines of its own on top of the three every vampire has. The Court window lists them. Hold the Discipline key for the wheel.',
      'Your stats also shift with day and night, the Beast\'s stage, and your blood\'s resonance, so the changes are not random.',
      'A clan\'s Court may hunt you after a breach. Then its strength and Disciplines are withheld until you do penance.',
    ],
  }),

  page({
    id: 'online', group: 'online', title: 'Playing Online', trigger: 'When you first play online.',
    body: [
      'Online, everyone shares one world, with the same time, weather and events. The game does not pause while the menu is open.',
    ],
  }),
  page({
    id: 'chat', group: 'online', title: 'Chat', trigger: 'When you first open chat.',
    body: [
      '{ActivateCursor} opens chat. The tabs choose who hears you: World, Region, Local, and Party or Guild if you belong to one.',
    ],
  }),
  page({
    id: 'party', group: 'online', title: 'Other Players', trigger: 'When you first interact with another player.',
    body: [
      'Look at a player and press {SocialInteract} to befriend them, invite them to your party, trade with them or inspect them. With nobody in front of you, it opens your friends list.',
    ],
  }),
  page({
    id: 'player-trade', group: 'online', title: 'Trading', trigger: 'When you first trade with a player.',
    body: [
      'You each put up your offer. Nothing changes hands until you both accept.',
    ],
  }),
  page({
    id: 'duel', group: 'online', title: 'Duels', trigger: 'When you are first challenged to a duel.',
    body: [
      'Challenge a player from their Inspect card. A duel does not touch your true health: no one dies and no law is broken.',
    ],
  }),
  page({
    id: 'wild-zone', group: 'online', title: 'The Open Zone', trigger: 'When you first enter the open zone.',
    get body() {
      return [
        t('tutorials.wildZone.body1', 'Players can fight in the Wrothgarian Mountains and on the open {word} Ocean, where monsters are tougher and the loot is better.', { word: ETHER_WORD }),
        t('tutorials.wildZone.body2', 'If a player kills you there, you drop a bag with a tenth of your gold (and your cart, if it’s with you). They can take one item you’re wearing. Other deaths cost the usual tenth.'),
      ];
    },
  }),
  page({
    id: 'chapters', group: 'online',
    get title() { return t('tutorials.chapters.title', 'Guild Chapters'); },
    get trigger() { return t('tutorials.chapters.trigger', 'When you first come online as a member of a guild, temple or order.'); },
    get body() {
      return [
        t('tutorials.chapters.body1', 'Online, standing with a guild grows more slowly than offline: each rank takes 75% more work.'),
        t('tutorials.chapters.body2', 'Reviews promote you up to rank {cap}. Ranks {officer} and {master} are chapter chairs, won by Merit at each Sunday’s Turning. Any notice board explains chapters.', { cap: ROLL_BOOK_RANK_MAX, officer: SEAT_RANK.officer, master: SEAT_RANK.master }),
      ];
    },
  }),
  page({
    id: 'player-guilds', group: 'online', title: 'Player Guilds', trigger: MENU_ONLY,
    body: [
      'Players can found guilds with a shared vault and guild chat. A guild can claim a palace town as its seat, but has to hold it against sieges.',
    ],
  }),
  page({
    id: 'company-lands', group: 'online',
    get title() { return t('tutorials.company.title', 'Company Lands'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.company.body1', 'A player guild is a Company. Its territory spreads around its hall and grows with its members’ Renown in that region. The held map draws it, and gathering inside your own territory yields {pct}% more.', { pct: TERRITORY_YIELD_PCT }),
        t('tutorials.company.body2', 'Up to {n} Companies can hold a regional capital together under a City Charter. The Company page has a Charter section for it.', { n: CHARTER_COMPANIES_MAX }),
      ];
    },
    get points() {
      return [
        t('tutorials.company.garrison', 'Garrisons and patrols guard a territory. Their daily upkeep comes out of the Company Stores.'),
        t('tutorials.company.farms', 'A Company can buy farms inside its territory. Each day’s harvest goes into the Company Stores, and members can do chores at the farmhouse door.'),
      ];
    },
  }),
  page({
    id: 'roleplay', group: 'online', content: 'rpRolls',
    get title() { return t('tutorials.roleplay.title', 'Roleplay Rolls'); },
    trigger: MENU_ONLY,
    get body() {
      return [
        t('tutorials.roleplay.body1', 'Type /check and a skill or attribute to roll d100 against your own value. Those nearby see the result. A roll of 1 to 5 always succeeds, and 96 to 100 always fails.'),
        t('tutorials.roleplay.body2', 'Type /contest, a player’s name, and a skill for an opposed roll with someone nearby, if they accept. /fortune shows today’s cards from a temple priest or tavern keeper. None of these change the game’s rules.'),
      ];
    },
  }),
  page({
    id: 'world-events', group: 'online', title: 'Raids and Caravans', trigger: MENU_ONLY,
    body: [
      'Every day, raiders attack a town somewhere. Drive them off to raise your standing. Caravans travel the roads, and you can attack them, guard them or trade with them.',
    ],
  }),
]);

/** The pages of content that is switched on (mods/contentOff.js). */
export const TUTORIALS = Object.freeze(ALL_TUTORIALS.filter((p) => !p.content || contentOn(/** @type {any} */ (p.content))));

export const TUTORIAL_TOUR = Object.freeze(['welcome', 'movement', 'interacting', 'hud', 'menu']);
