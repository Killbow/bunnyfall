# Bunnyfall changelog

Newest first. One line a change, in plain words, for players. The desktop app's patch notes show the lines added since
the last release (scripts/changelogNotes.mjs).

## 2026-12-16

- Fixed: "Read the guestbook" in your home now shows who signed it. Before, it always said the game could not reach the server.
- New: Moderators have one list of reported player books, notes, places and adventures, and can take one down, put it back or dismiss the reports.
- New: A note on a town notice board can be listed as an Adventure or an Event, with a start time. The board shows the category and how long until it starts.
- Changed: Inspecting another player now opens on their story, with a picture of their character at the top; their stats and gear are on the Card tab.
- Fixed: A player you blocked can no longer read your roleplay profile, and you no longer appear to them in the Looking for RP list.
- New: Chairs, benches and thrones you place in your home can be sat on, by you and by your guests, the same way as the house's own chairs.
- New: /sit and /kneel now pose your character for the players around you: they see you sitting on the ground or kneeling until you move, attack, cast, get hit or leave.
- Fixed: Blocking a player now also hides their /contest challenges and results from you, including contests between two other people where one of them is someone you blocked.

## 2026-12-15

- New: You can raise your shield. Hold the Guard key (the mouse's back side button; change it in Controls) with a shield and your weapon drawn. A raised shield takes most of a blow, but holding it tires you, and heavy blows can break your guard for a moment. Raise it just before a blow lands to parry: the blow does nothing and the attacker is staggered. The red hatched attacks cannot be parried. Two bars beside the crosshair show the guard is up.
- New: Enemy spellcasters now show their spells before casting: a line appears on the ground from the caster to you for a moment first. Hit a caster hard or knock it back during that moment and the spell is cancelled; step back from a touch spell and it misses. Applies when Enhanced AI is on.
- New: A drawn bow now tells you when it reaches full power: the string creaks and the crosshair flashes. Before, the bow looked ready well before its shot did full damage.
- Changed: Your shield now jolts and rings when it softens a blow, so you can see and hear it working. Before, this was switched off unless you turned it on yourself (Settings, Mods, Shield Widget, Recoil).
- Changed: Every creature now shows its heavy attacks before they land, the same way. Rats, imps, zombies, ghosts, liches, atronachs and all the Enemy Expansion monsters (wolves, goblins, lizard men, minotaurs, ogres and the rest) used to just swing; now they wind up with a shape on the ground you can step out of. Beasts and brutes do this from level 1 and armed foes from level 5 (before, only from level 10), and below level 5 their wind-ups are a little slower, so new characters can learn to read them.

## 2026-12-14

- New: You can choose who may send you each kind of request: trades, duels, marriage proposals, party invites, friend requests, dice contests, touch gestures (such as a hug or a kiss) and journal pages. Each can come from everyone, from friends only, or from nobody (Roleplay tab, Friends and chat, "Who may ask me"). While your RP status is Busy or AFK, requests no longer pop up; the chat lists who asked once you are back. Trades and duels already under way carry on.
- Changed: The chat box now opens on the Local tab, so a line you type goes to the players near you rather than to everyone online, and after that it opens on whichever tab you picked last.
- Fixed: A character's whole name (first and last name together) must now fit in 24 letters, the most other players can be shown. Before, character creation and the name window took longer names, and online you were then shown to others under your account name instead without being told why. Both now show how many letters are left and will not take a longer name.
- Fixed: Tipping a performing bard now really pays them. Before, both players were told gold changed hands but nobody's purse moved. The tip leaves your purse at once and reaches the bard as a letter in their mailbox, with the gold to claim; you can send up to 20 tips a day. The mailbox now shows gold sent this way and puts it in your purse when you claim it.
- Changed: A Company now holds up to 10 members (was 6).
- Fixed: A place built in the world editor can no longer freeze the game of anyone who visits it with events that start each other many times over. Saving now refuses an event that would start more than 64 others at once, or events that restart each other through an encounter, and events waiting on a delay are limited to 32 at a time.
- Fixed: Blocking a player now also stops their touch emotes (such as a kiss) from showing hearts, a caption or a sound over you, and stops their dice contests from opening a challenge card on your screen.
- Fixed: A new game's opening text ("You wake and look around the room...") no longer appears over character creation before your character exists, where it covered the race descriptions and swallowed the first key presses. It now appears once your character is made.
- Fixed: Character creation can be done from the keyboard or a controller again. The confirm key now presses the highlighted button on the race card ("I am one of them"), on the class card ("Play as a ...", including the class your answers suggest, where it used to say no) and on the face page ("That's me"), and in the classic window it picks the sex the arrow keys point at. Before, those steps could only be passed with the mouse.
- New: Dodging (tapping a direction twice) now makes a soft whoosh, and it can be switched off under Settings, Controls, Moving ("Double-tap to dodge").
- Fixed: Dodging (a double tap) right after a blow lands no longer skips the rest of the swing. Before, dodging straight after each hit let you attack about two and a half times as fast with a sword, and loose arrows about ten times as fast with a bow. Dodging still moves you at any moment; it just no longer brings your next attack forward. Switching loadouts mid-swing follows the same rule.
- Fixed: Spell damage on an enemy now shows as a plain number, like a weapon hit. Before, it showed as "+12", the same way healing does.
- Fixed: The compass now shows the diamond that points to a world event's boss. It was worked out every frame but never reached the compass.
- Fixed: The Occupied Town: the soldiers now actually hold the town. Before, they never appeared, so the quest could not be finished. They now come for you on the streets when you arrive, return if you leave and come back, say how many are left each time one falls, and once his men are dead their captain comes out to face you. The Nervous Man had the same fault and now hides in his town as intended.

## 2026-12-13

- Fixed: Soldiers, raider leaders, prisoners, nobles and Marshals from the forts are now the same height as everyone else. Before, soldiers stood a head taller than you, and raider leaders and orc warchiefs well over half again your height.
- Fixed: The Bounty Warden in the Hunters' Lodge is now the same height as the people around her. Before, she stood up to almost twice your height. Her lines are also easier to read.
- Fixed: Swinging at the nailed planks over a fort's dungeon entrance now breaks them, a blow at a time. Before, one swing took you straight into the dungeon through the planks, and coming back out left you standing inside them, where every swing sent you back down. Clicking the planks now pulls them off (Grab), draws the nails (Steal) or describes them (Info), and the way out of a fort's dungeon puts you in front of the entrance.
- Fixed: Fort roads are clear again. Grass and the tall forest undergrowth no longer grow through the paving, and the undergrowth stays out of fort yards, which keep their grass and flowers.
- Fixed: Travelling into a mine (or through any door) mid-journey no longer leaves the travel bar stuck on screen with an Exit button that does nothing. The bar now goes away as you step inside.
- Fixed: Reforging a line no longer offers the same line back as a choice, which spent a reforge and changed nothing.
- Changed: Several settings descriptions, credits entries and the Dungeon Systems demo plaques are shorter and plainer. The Forts of Daggerfall credit no longer says the mod is off.
- Changed: A shop's Buy window now keeps like goods together: armor with armor, swords with swords, books with books, in the order the shop is known for (an armorer's armor first), cheaper materials before better ones. Before, each shelf's goods simply followed the last shelf's, so the same kinds of item turned up in several places down the list.
- Fixed: Finishing a Legend chapter or a regional quest no longer shows an old message from earlier in the quest again (such as "The last Echo falls apart" at the end of The Unfinished Song). A quest's own story messages are also no longer repeated around town as rumours once it is done.
- Fixed: The Unfinished Song: Odile's rhythm duel now plays on a press of your attack button (right click by default), judged the moment you press it, with your weapon drawn or not. Before, only the hit of a full weapon swing counted, which lands too late to ever be on the beat. The song's panel now shows from the moment you arrive, says which button to press, and lights the line when it is time to press it.
- Fixed: Picking "From the top" with Odile (and the "try again" answers in the other Legend chapters) now takes you back into the fight. Before, it did nothing once you had left.
- Fixed: While an old Society drill runs in a mine, pressing it (or anyone mining nearby) no longer calls a new wave of creatures every time. The drill now draws its crowds at a steady pace for its two minutes, as intended, and no longer wakes the big hunter early.
- Changed: The Abandoned dig mine trait now says that the old crew's packs are lying about and that its ore is good, which it already was.
- New: Forts of Daggerfall is switched on, online too. 224 forts now stand across High Rock and western Hammerfell, with their garrisons, raider leaders and prisoners, the Bounty Warden in the Hunters' Lodge, the Marshals' fort quests in every palace, Duke Vocco's quest, and the fort traps, back ways in and ladders. Soldiers walking city streets stay off for now.
- Changed: Texture-state resets between render passes now reuse existing state instead of creating new objects each time.
- Changed: Grass patches now keep their own vertex layout and decode point-light colors once instead of twice.
- Changed: Grass, resource glints, and window panes no longer query the graphics driver for state each frame.
- Changed: The game now reads the canvas size only when the window or canvas changes instead of every frame.
- Changed: Scenes with no lanterns or torches lit now skip per-light grid updates.
- Changed: The main game canvas is now opaque, allowing the system to present it without blending it with the page.
- Fixed: Fast travel no longer mistakes plank steps on sloped mountain bridges for walls, which caused travelers to steer into the side rail and stop.
- Fixed: Walking under big rock formations in the mountains no longer lifts you into the rock, and edge rocks now sit on the neighboring ground.
- New: Forts of Daggerfall traps (off for now, each group with its own setting). Turned on, raider forts can have murder holes over the gate, rotten wall walks and floorboards, caltrops, barrels rolled down the wall stair, dart plates, hanging logs and powder kegs you can use against the garrison, and a hidden cache behind a false wall. Forts get back ways in (posterns, ropes, breaches), styled cellar entrances that may be boarded shut, a portcullis worked from winches, and ladders that can snap. Hidden plates can be noticed when near, and disarmed in Steal mode.

## 2026-12-12

- New: The town map has a find box. Type a name or a kind of place, like "smith", "inn" or "temple", and every match is ringed on the map and listed nearest first, including shops you have not been into yet. Pick one (or press Enter) to walk there or track it. A legend under the map now explains the colours of temples, shops, taverns and houses and the map's marks.
- New: Click a name on the town map to walk there or track it. Tracking rings the place on the map, draws the way through the streets, puts a marker with the distance on the compass and a teal line on the street ahead. Walk there makes your character follow the streets to the door at your own pace, while you can still look around; press any movement key to take over. The tracking ends when you reach the place, pick another one, or leave the town.
- New: A new quest window, in the pause menu and on the logbook key. Quests are sorted into Active, Questlines and Finished, with a search box and a dot on anything new since you last looked. Each quest shows its next step, which way to go and how long it takes on foot and by horse, its timer, who gave it to you with their face, and how far your party members have got. The journal reads newest first, in whole paragraphs, and Show on map, Track, Share and Abandon sit at the top of each quest.
- New: A Society surveyor can be trapped behind a cave-in deep in a mine. Shore it up with planks (the digging draws attention), then lead them back to the entrance; they follow in your footsteps. Keep the creatures off them: if they make it out alive, everyone in the mine gets ore, Survey Seals and mining experience.
- New: Two more kinds of mine. Frozen mines (in the mountains) are iced over, and below the upper workings the cold hurts you unless you stay near a lit lamp. Flooded mines have water in some of their deep chambers: you swim through it, and in the deepest one the water is over your head. Both pay more ore.
- Fix: Setting off a gas pocket can no longer bring a whole section of the mine down at once.
- New: Something big sleeps in the deep. Every crowd you draw in the Deep or the Abyss brings it closer to waking, and once it wakes it hunts you through the cavern until it is dead: a giant, an atronach or a gargoyle in the Deep, a daedra or worse in the Abyss, far tougher than usual. You will hear its footsteps when it is close. Killing it pays everyone in the mine ore, Survey Seals and mining experience.
- New: Something is usually going on in a cavern now, and it changes each time the mine turns over. You might find an old Society drill in the Deep workings that runs again once three planks go into it, very loudly, and gives everyone who held the hall a share of ore, Survey Seals and mining experience when it stops. You might find a glinting geode in the deepest part of the mine for each of you to chip out, rival prospectors who will not share their hall but have a camp worth looting, or a Society survey post that pays everyone once every hall of the cavern has been reached.
- New: Three more mine traits. A Gassy mine has pockets of gas in its deep chambers: you smell them first, and a fire or lightning spell or a lit torch sets them off, hurting everyone nearby and shaking the rock (a lantern is safe). A Lava-veined mine, found in the desert, has magma vents in its deep halls that glow and then spit fire every few seconds. An Abandoned dig still has its old crew's rotten shoring, which gives way once the rock weakens unless you replace it, and the remains of three miners with whatever they carried. Orc-held mines now have a camp chest in the Deep workings, and the dead in Haunted mines can drop ectoplasm. Which traits a mine can get now depends on the land it stands in.
- New: Caverns now go down in three tiers. The Upper workings are open to everyone. The Deep workings sit behind a Society seal that opens for a miner with the Iron braces upgrade, and the Abyss behind one that opens for a miner with Rockbreaker; once someone opens a seal it stays open for everyone until the mine turns over. Each tier down calls bigger crowds, wears the rock faster and holds better ore: the Abyss always has platinum and sometimes a rare ore. Vaskarra can still be reached by anyone through an old Society shaft in the last Upper cavern.
- New: Every mine now has one or two traits, and they change each time the mine collapses or turns over. A Brittle mine crumbles fast but gives more ore; an Echoing mine draws bigger crowds but you hear them coming; Infested and Haunted mines are full of vermin or the dead, who keep out of lamplight; Orc-held mines start on edge; Settled mines are quiet but thin; a Motherlode has a rich seam. You hear what kind of mine it is when you walk in, and the entrance shows it once you know.
- Changed: Shops show everything they sell in one window. Click any shelf, or choose the new Buy button when you talk to the shopkeeper, and every shelf's goods are listed together. The shop's side of the window has its own Weapons & Armor, Magic Items, Clothing & Misc and Ingredients pages; click the page that is on again to see everything.
- Changed: The World Map (V) now opens on what is happening. The left side lists events in three parts: your quests first, then what is near you, then the rest of the Bay, each with its place and time. Chips at the top (All, Quests, Trouble, Trade, People) filter the list and the map pins together. Quest pins carry the quest's name, and pins that crowd one spot join into one numbered pin that zooms in when clicked. Clicking a pin or a row opens one card with the event, the travel times and the road there. Typing in the search box lists matching places, best match first. The layer switches moved behind a Map layers button, and villages, homes, temples and graveyards start hidden. The map follows the interface theme you picked.
- Changed: Journeys are much easier on your stamina. While a journey walks you, running costs no more than walking, and a full stamina bar lasts at least a day on the road (16 hours, 12 off-road), so you stop about once a day instead of every short stretch. Stronger characters whose walk already lasted longer keep that. Carrying too much no longer drains stamina on top of the walk while you travel; it shortens your travel day instead.
- New: When a journey stops because you are worn out (reckless journeys now stop too, instead of walking on until you collapse), it asks whether to make camp on the spot. Yes pitches your Campfire (or tent, Ember Jar or Bedroll) and opens the rest. The Camp button on the journey panel now pitches camp too, instead of only stopping. Sleeping a night at your own camp in the wilds leaves you road-rested: the next 16 hours of travel cost a quarter less stamina.
- New: Fishing NPCs. Townsfolk now fish at the ponds, lakes and docks inside towns. They walk in with a rod on their shoulder in the morning, cast, fish through the day with a line and float out on the water, and pack up and walk home in the evening. Each spot has a different person each day, picked from the region's people. They are ordinary townsfolk: talk to them, ask for directions and rumours, or pick their pockets; killing one is murder. A mod by makotojo10. Switch it off under Settings, Mods.
- Changed: Picking Daggerfall files in the browser now reads and stores folders or zips in small batches instead of all at once. A failed or cut-off import never leaves partial data marked as complete.
- Changed: Item icons in the inventory and other slots now draw directly at their display size, and the icon cache is capped so memory does not grow without limit.
- Changed: Sailing hull collisions now check only nearby boats and piers instead of every piece in the harbor.
- Changed: The main menu now starts loading its parts together, while towns, scenery, and enemy spacing skip redundant per-frame work.
- Fixed: F7, F10, right Alt, and Ctrl or Alt with single-bound keys (when pointer-locked and bound alone) no longer trigger browser shortcuts during play.
- Changed: The desktop app now caches build file lookups per run and sends cache headers, while still checking ARENA2 files on each request.
- Changed: In the desktop app with VSync off, frame pacing no longer uses a timer on every frame, and the Frame Rate Cap is read only when changed.
- New: Forts of Daggerfall quests (off for now, with the forts). A Marshal in each palace of High Rock and Hammerfell sends you after warbands, raider leaders, captives and spies, and can lead a band to take a raider fort for your region. Guilds and other givers sometimes offer a fort quest when a fort is near. Duke Vocco, at a hidden fort, has a long quest of his own about his missing daughter, ending with a unique sword.
- Changed: Bounty boards pay ten times as much gold (500 to 1,900 a bounty, by tier and pack size) and now add 2 to 6 Welkynd Shards. Hunter's Mark purses rise with them.
- New: Forts of Daggerfall forts now have people. Town forts are held by soldiers of their region, with archers on the walls and crews on the tower ballistas. Bandit and orc forts are held by their raiders and a named leader; kill the leader and the fort is clear, and his head can be sold to the Bounty Warden in a Hunters' Lodge for 800 to 1,600 gold and some Welkynd Shards. Prisoners can be freed from their cages. A separate setting lets soldiers walk city streets (off by default).
- New: Forts of Daggerfall (a mod, off by default and not yet online). Turned on, 224 forts stand across High Rock and western Hammerfell: walled keeps over dungeons, fortified towns, desert forts and orc holds, with curtain walls, towers, gatehouses and keeps. A dungeon fort's way down is the cellar entrance by its keep. Their quests come later.
- New: The people walking around towns have been redrawn in a new, more detailed hand-drawn style. Every townsman and townswoman of all three peoples (Bretons, Nords and Redguards) keeps their clothes and colours, and walks with the same steps as before.
- New: A new intro and main theme. The intro is filmed in the game itself: dawn over Wayrest with travellers on the road, the busy streets of Daggerfall with adventurers walking through the market, the Wrothgarian Mountains, Cromwark under its barrier while red eyes open in the sky, and a tavern at dusk with adventurers heading inside, where the title lands and the main menu stays. The new theme, "Across the Morning Tide", plays under the intro and loops under the menu. The old story of the Emperor's mission is gone from the intro.

## 2026-12-11

- New: Long blades build Edge, up to three. Swings that change direction build it (a longsword's thrust counts double), and so do kills, hitting an enemy as it winds up a blow, a katana's or dai-katana's first cut on an unhurt enemy, and three saber hits in a row on one enemy. Your next long blade ability spends it all: 20% more damage for each point, and a line of light along the cut that bursts a moment later on every enemy it crosses. A finishing ability at full Edge lights up every enemy it hits.
- New: Riposte. For a moment after a long blade ability, the next blow you take does 70% less damage and staggers whoever struck you, and you gain a point of Edge.
- New: Axes Rend. Each axe hit adds a stack of Rend to the enemy, up to five, and every stack bleeds it a little each second. Rend also lets the axe's finishing bonus start earlier on a wounded enemy. Hit an enemy with five stacks down to a sliver of health and the Headsman ends it at once (never a boss, champion or elite).
- New: Fury and Bloodrush for axes. Fury fills as you deal and take blows (twice as fast from blows taken with a war axe); when full, your next axe ability heals you for part of the damage it deals. Each kill with an axe gives a stack of Bloodrush, up to three: a few seconds of extra speed, and every axe ability's recovery shortens.
- Changed: The war axe's guards (Brace and Hew, Iron Root, Mountainfall) no longer raise a shield. They Hold the Line instead: while you keep landing hits, enemy blows deal a quarter less.
- New: Blunt weapons Daze. Each hit fills a bar on the enemy, faster with heavier weapons and twice as fast while it winds up a blow. A full bar holds the enemy in place for a moment and shatters its armor, so your blows get through more of it for a few seconds (longer with a mace). Hitting a dazed enemy sends an Aftershock that hurts and dazes the enemies around it, and a staff ability knocks a dazed enemy flat. Killing a dazed enemy sets off an Earthshaker that dazes everything nearby, and kills on those can chain.
- New: While you swing a two-handed blunt weapon or use one of its abilities, blows you take do 20% less damage.
- New: Bows build Focus, up to three: a hit on the head, a hit from 20 meters or more, a hit on an unaware enemy, or holding a full draw still. A blow you take costs one point. At full Focus your next hit is a trick shot. Short bow: the target loses sight of you. Long bow: the arrow pierces every enemy in a line behind it. Crossbow: three bolts split off to the nearest enemies. Ballista: the ground breaks, knocking down and dazing the enemies around.
- New: Quarry. The first arrow or bolt you land on an enemy marks it for 12 seconds, and it takes 10% more damage from you while marked.
- New: Tumble. Shoot while an enemy is within three meters and you hop back out of reach. It can happen once every four seconds.
- New: Fighting bare-handed builds Momentum, up to ten: each punch adds one and each blow that glances off you adds two. A blow you take costs two, and it drains after five seconds without a punch. Each point makes punches hit and swing a little faster. From five, punches give back a little fatigue. At ten you enter Flow for six seconds and every punch also hits a second enemy nearby. Moving while bare-handed, Momentum also helps blows glance off you.
- New: Rising Dragon. A Hand-to-Hand ability used at full Momentum ends by launching its target into the air and staggering the enemies around it.
- Changed: The broadsword's Adaptive Guard and Perfect Form, and the staff's Sweeping Ward, raise a guard instead of a shield: it stops the next two blows (three for Perfect Form) outright.
- New: Edge, Fury, Bloodrush, Daze chains, Focus and Momentum show under the crosshair while you have any, with your current weapon's first. An enemy's Daze bar shows on its health bar.
- Fixed: Weapon abilities now deal the extra damage their descriptions promise from behind, against badly hurt enemies, on a weak point, during an enemy's wind-up or on an enemy you marked. On the strongest abilities that bonus was swallowed and added nothing: One Perfect Stroke, Execution Stance, Relentless Pursuit, Shatter Dominion, Final Verdict, Kidney Step and Vaulting Riposte gained none of it, and Fatal Opening, Champion's Answer, Arrow-to-Axe and No Escape only a small part.
- Fixed: Fast travel through snowy, rocky mountains stalls for less time while the land ahead is built.
- Changed: Status tiles over the quick slots and the hover label skip per-frame checks when nothing has changed.
- Changed: Crossing into a new world tile updates collision data in place on most crossings instead of rebuilding it from scratch.
- Changed: The main loop reuses temporary memory across frames instead of allocating new objects every frame.
- Changed: Crossing into new land no longer pauses the terrain builder to load ground erosion tiles, so travel hitches less.
- Changed: The river map now loads in the background, so the window no longer freezes for over a second at startup.
- Fixed: The Council Stone's forge now names the goods each Work takes (for example, stone, planks, and logs for The Mountain), so players know gold does not count.
- Fixed: Clock towers and the market hall clock now show the current game time instead of fixed hands, and the twelve marks sit on the hours.
- Fixed: Male Orc heads floated above the shoulders in character creation and on the paperdoll, and now sit on the neck.
- Fixed: Many mountain roads and tracks that ended at sheer gorge walls now cross on stone arch bridges, and highway bridges are as wide as the road.
- Fixed: Street lamp heads in towns no longer cast shadows onto themselves and the street.
- Fixed: Market halls and townhouses in Grand Cities no longer clip into classic buildings.
- Changed: Grand City terraces now keep small moat islands at ground level, smooth jagged steps, keep trees and rocks off stairs and walls, and raise snow with the ground.
- Fixed: Stone kerbs next to terrace steps in Grand Cities no longer jut up as tall spikes.
- Fixed: Grand City roofs, towers, and raised ground are no longer invisible when you log in at a home inside the city.
- Fixed: The calling door could not be placed (Place did nothing). The Merchant League pieces (coin piles, scales, strongbox, tapestry, charter frame, gilded counter) could not be placed either and could show up as calling doors. They had shared the same model numbers.
- New: Company callings. Each of the six story Companies (TACC, TWC, FRAT, STAR, ORC and HOS) now has its own calling, shown on the Company page. A calling is bound to the Company's tag, so those six tags can no longer be changed (the name still can).
- New: Calling rooms. Each story Company's hall offers a calling door in the decorator's new Calling tab, free and one per hall. Set it against a wall and it opens on the Company's own room. In the House of Spiders' parlour where the Loom shows a red thread from the hall to every region where a member earned Renown in the last two weeks, and Rena Telvayn, the House's contact, talks about the House and passes on rumours from those regions. Anyone who walks into the hall can use the door.
- New: The Alik'r Crimson Company's room, the Crimson Ledger. Hessa Varn, the Company's Factor, posts three contracts a day: escorts and ambush camps on Hammerfell's roads, and food for Sentinel's camp on the Cromwark border. Name a fair, high or ruinous price; a higher price pays more and asks more, but the client may walk away. Finished contracts pay the Company treasury and raise the Company's Word, which makes later contracts pay more. A contract left unfinished at the day's end lowers the Word.
- New: The Wrothgarian Coalition's room, the Violet Laboratory. Renown members earn in the Wrothgarian Mountains brings back jars of haze residue for the bell; Corvane Ilith studies up to 20 jars a day, and research climbs through findings. The second finding, Steady Breath, makes Cromwark's creatures deal a tenth less harm to Coalition members past the Passes. Let more than 120 jars pile up unstudied and the bell cracks until it is sealed with reagents from the Company Stores. Specimen Seven sits in its cage and changes as the research goes on.
- New: The Fraternity's map room. Place Eyes (informants) in regions of the Bay from the Company treasury, up to eight. Their reports come in daily, and now and then a Mageslayer signature: earn Renown in that region within three days and it becomes a lead toward the Suthar Laboratory. Eyes are sometimes found out, and their candle on the map goes black. Saren Vey, the School's Knight Mentor, runs it.
- New: House Dioran's room, the Hearth of the Star. Each day Mother Ilyse reads three pleas from people in need around the Bay. Help in their region and bring them home: they take a bed by the hearth and stay while the Company Stores can feed them. Healers, priests and cooks among them serve any visitor once an hour: healing and curing disease, restoring drained attributes and magicka, or a meal against fatigue.
- New: The Orsinium-Reytry Council's room at Reytry. Every member lays a hammer on the Council Stone for next week's Work (the Forge, the Hunt, the Hearth, the Shield or the Mountain), and the Work is filled from the Company Stores at the forge. Each finished Mountain adds a stage to the model of Reytry. Councilor Ura Magog keeps the count.
- New: Every calling room's keeper is drawn with the game's own paperdoll, dressed in real clothes and armour.
- New: Anyone with a character can do the daily chore at the House of Spiders' farms, not only its members. A visitor gets the plain chore, not Farming Mode.
- Fixed: The clock towers in city squares no longer show their tall window running up into the clock face, where the two flickered through each other as a checked patch. The window now stands below the clock.
- Fixed: In a party, enemies run by another player's game can now be caught unaware: sneak attacks and every "unaware" bonus land on them when they face away from you, fight someone else or cannot see through your invisibility. Before, only enemies your own game ran could ever be unaware, so a party member almost never saw a sneak attack.
- Changed: Short blades' Opportunist bonus replaces their "unaware enemies take half as much again": every backstab and sneak attack with a short blade now hits 25% harder on top of the sneak attack limit, and so does a hit on an unaware enemy.
- New: Vanish. A backstab that kills with a short blade makes the enemies within 8 meters lose sight of you for 2 seconds, so you can pick the next one. Veil Cut now does the same within 6 meters before it lands, so its cut counts as a strike on an unaware enemy (it used to blend you for a moment).
- New: Seals. Hitting with a short blade builds seals, up to three: with two short blades each blow from your other hand builds one, with one short blade every second blow does. They fade after 6 seconds without a hit. Your next short blade ability spends them all: it hits 15% harder for each seal, and its last strike sets off your weapon's seal. Dagger: smoke, and the enemies around you lose sight of you. Tanto: fire, which burns the enemies around your target for part of the blow. Shortsword: lightning, which jumps to the two nearest enemies. Wakizashi: caltrops, which slow the enemies around you.
- New: Seals and afterimages show under the crosshair while you hold any: a diamond for each seal (out of three, lit up when full) and a mark for each afterimage.
- Changed: Veil Cut, Kidney Step and Vaulting Riposte each leave an afterimage behind (up to four held) that stops one enemy blow.
- Changed: Edge Ritual's crouching side now makes its three strikes land as if the enemy had not seen you, and each still wins back a third of the ritual's fatigue cost. Its description used to promise 2% of maximum fatigue a hit.
- Changed: the text of The Legend of the Bay, chapters 1 to 10, reads more naturally: plainer dialogue, clearer goals in the quest log and the fight panels, and a few lines that contradicted each other fixed.
- Fix: quest enemies that go missing before you kill them (left in a room you walked out of, or not brought back after a reload) now come back after a short while if the quest still needs them. A quest can no longer get stuck waiting on them, as The Last Plea could at the Dead Letters.
- New: The Legend of the Bay, chapter 4, "What the Miners Woke" (Legend 4, opens at Renown 40). A Cartographers' Society surveyor, a seam to dig for, and Hulda Grimsbane, the Seam-Eater, in the deep hall of her mine. Weapons cannot reach her in the rock: shore the bays with planks, call her out with ore, keep the lamps lit against her brood, and strike while the timbers pin her. Three bays caved and the hall comes down.
- New: The title Shorer of the Deep, for finishing chapter 4 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 5, "The Lost Staff" (Legend 5, opens at Renown 50). A Mages Guild ledger with one name not crossed out, an elite dungeon to cleanse, and Sifrit's rift into a grey hall where Aldous Vane holds the Wabbajack. The staff decides what he is, in a new order each attempt: herd a swarm of rats into the sigil, trip a giant on the hall's chains, outwit a copy of yourself that answers every swing a beat late, and keep Sifrit's mummies off a frightened man for thirty seconds.
- New: The title Who Found the Wabbajack, for finishing chapter 5 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 6, "Two Winters" (Legend 6). A Fighters Guild quartermaster with the roll of a lost garrison, a raiding party to turn back so the blight falls away from the road, and Hale's Post in the snow. Edrin Hale's dead garrison tests you at the gate: beat his crossbowmen until they kneel, and never strike a man who kneels. Then hold the gate beside him until dawn, keeping the braziers on the road lit against Rodney's blight. What you did with James's badge in chapter 1 changes what Edrin says.
- New: The title Relief of the Garrison, for finishing chapter 6 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 7, "The Mageslayers" (Legend 7). A burned Mages Guild hall guarded by Magebreaker Sentinels, a demand Selantha refuses, and the causeway to the barrier, where Brannoc Veyl duels you inside a null circle where no spell can be cast. Wait for his blow to land, then strike; step out of the circle when your breath runs out. Partway through, the sky goes wrong, and things come out of the marsh at his men: keep them standing until the light comes back.
- New: The title Spellsworn, for finishing chapter 7 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 8, "The Veil of Nyxaratah" (Legend 8). Nyx's runner tells you what Dusk Tokens really are: slivers of the barrier. Bring ten, and Nyx weaves a door into it. Inside, Ysmay Arden, Cromwark's court mage, is bound at the barrier's heart, and the barrier fights for her with spirals of light, lanes, a flood and a verdict: stand in her gold, never in its violet. Cut the six threads that bind her, one bright thread at a time, and strike down what comes to mend them.
- New: The title Veilbreaker, for finishing chapter 8 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 9, "Those Who Stayed" (Legend 9). A Fighters Guild man with a plea James carried and never delivered, a walk into the Heart of Cromwark, and a square of boarded houses where nothing can be fought. Break the doors for lanterns and light the posts round the ring. Stand still beside the frightened people who come to put the light out, lead the creatures away from the cellars, and when every lantern burns, read her own plea back to Ilsabet Corrow, reeve of the dead city. Strike no one who is hers.
- New: The title Cromwark's Mourner, for finishing chapter 9 of The Legend of the Bay.
- New: The Legend of the Bay, chapter 10, "The Sorcerer of Cromwark" (Legend 10), the last chapter. Selantha gathers everyone you met, and what you chose with James's badge and at Hale's Post changes what they send. Ilsabet's people take you up the servants' stair to Rodney's throne room, which his staff keeps rebuilding into the places you fought through, each with its own danger and its own song. Only the Wabbajack can reach him through Nyxaratah's ward: take it from Selantha, loose it at him, and hand it on before it turns you, because nobody knows what it will do. When the staves meet, you decide what becomes of Rodney.
- New: The title Legend of the Bay, for finishing The Legend of the Bay.

## 2026-12-10

- Changed: Short blade guards give afterimages instead of a shield. Battle Prayer and Twin Guard give 2, Shared Resolve 3 and Hundredfold Blessing 4. Each afterimage stops one enemy blow whole, however hard it hits, and a blow that glances off brings one back. Recasting tops them up. Shared Resolve still gives your companions a shield.
- Fixed: A shield ability that adds no shield now says why. Ability shields share one shield: once it breaks, recasting gives no new shield until its time runs out, and a smaller shield cast over a bigger one only renews it. The cast used to show the shield effect anyway; now it reads "Shield spent: it returns in about 40 s" or "Shield already up".
- Fixed: The Abilities page shows a shield ability's size as a share of your maximum health (it read "{magnitude} points") and notes that a broken shield does not come back until it runs out, and shows a short blade guard's afterimages.
- New: Objective line, a new Quest help setting (off unless you switch it on). It draws a red line on the ground toward the place your quest compass points to, around walls and buildings, like the blue line that leads out of a dungeon. In a dungeon it shows with Exact quest guidance.
- Fixed: The Nowhere Tavern no longer shows glowing pink banners or a white carpet when entered from some towns.
- Fixed: Towns without a wall no longer raise their streets right up to their edge. Houses at the edge of towns such as Gothway Garden, Newtower and Ipsfort stood on posts over bare ground, with trees and walls hanging in the air.
- Fixed: A pond in a raised town no longer sits sunk in a walled pit with no way down, as ones in Chesterlech and Knightsmore did.
- Fixed: Stairs and ramps between raised streets no longer climb into a wall or end at a drop, as some in Chesterlech and Chesterwark did.
- Fixed: Street lanterns, the blue rune lanterns and the lanterns on walls no longer throw hard dark bands, wedges and squares across the walls and paving around them, and now light the street they stand in.
- Changed: Towns are livelier. Every town and hamlet now has neighbours talking on their doorsteps by day and a few people outside each tavern in the evening until past midnight, villages have people in their squares, and market crowds stay out an hour later.
- New: Thirty more hand-placed quests, ten in each of three regions, one to a town, each with its own giver, house and gossip.
- New: Sentinel: carry a captain's ashes by ship to two harbours, win arena bouts to learn a swordsinger's last song, test an old general's Kings' Gambit opening, keep a sea contract for a spice merchant, make a reaver ship strike its colours, bring back an Ansei's blade from a ruin, race a press-ganged boy's release to his ship before the tide, set a gem to judge two apprentices, carry a poet's song to three taverns, and gather hill herbs for a grandmother's funeral fire.
- New: Wayrest: bring one of your own revenants to its knees for a graveyard keeper, reforge a piece for an old smith's son, clear rats out of a town's grain, talk three objectors out of stopping a wedding, hold the Warway bridge against Orcs until the moon is down, hunt an outlaw who tries to buy his way out, carry a saint's relic to a sick town and use it there, catch fish for a harvest supper before the bell, win Kings' Gambit games in a dead friend's name, and find a widow's three keepsakes in her neighbours' houses.
- New: Alik'r Desert: hold a well-house full of children through a sandstorm of scorpions, mine ore for a town's well chain and choose who drinks first, win back a caravan's lead camel at cards, turn back a raiding party to keep an old dervish's oath, craft a blade for a bride's dowry, bring a founder's death mask out of a tomb past its guardian, find out who poisoned a cistern, ride a water treaty across the dunes before the full moon, free a caravan's drivers from nomads, and catch fish for a sacred oasis pool.
- Fixed: Picking a reply in a quest conversation (Orrin Vale, Hollis Grane and others) no longer opens the same conversation again behind it. A click on any window that holds the game, like this one, now stays in that window.
- Fixed: The Legend of the Bay now points you at every place it sends you, like other quests: the quest log names it, the map and compass mark it, and townsfolk can tell you where it is. In "The Last Plea", Hollis gives you the three houses one at a time, and the coaching inn and Odile's hall are marked on your travel map. A chapter that was already running starts again from its beginning so it picks this up.
- New: Ten new quests across the Daggerfall region, one in each of ten towns: Fontbury, Charing, Gothgate, Tunwich, Kirkley, Charening, Blackcart Hollow, Westhead Moor, Ripmore and Galloworth Heath. Each one plays differently: fish for a drowned man's ring, win at cards to take back an orchard, gather herbs for a fevered boy before a day and a night run out, hold an old soldier's door through the night of Cryngaine Field, find out who poisoned a brewer, bring back a chapel bell from a dungeon, cut timber for a burned barn, make a squire's first blade with your own hands, use a Glenmoril witch's charm in a haunted house, and mine ore to win a fair price for a miner's claim.
- New: Townsfolk gossip about these quests. Hearing the gossip marks the quest giver's house on the town map, the house carries its name on the door, and the door is open at any hour until you take the quest.
- New: People in Bunnyfall's own hand-written quests (these new quests, the Legend of the Bay and the ferrywoman of Wayrest) wear a pink exclamation mark with a sparkle over their heads, so you can tell them apart from ordinary quest work, which keeps the yellow one. The pink mark shows over classic flat townsfolk too, not only with Morrowind People on.
- New: Spells light up the world. A flying spell carries a glow of its element, so a fireball lights the corridor it flies down and you can see a frost bolt coming in the dark. When several spells are in the air, each one lights its own way, and the landings light up too, even while your Light spell is on.
- New: Flying spells leave a trail: fire sheds embers, frost leaves sparkles and cold mist, poison drips, shock crackles with little arcs, and arcane spells trail motes.
- New: Casting flashes at your hands in the spell's colour with a burst of sparks, and each element now has its own whoosh on top of the classic cast sound. A flying spell hums, roars or crackles as it passes you.
- Fixed: Pressing a spell on the hotbar while your hands were still lowering from the last cast readied the spell but never cast it, and the hands stayed up until you clicked. The press now casts as soon as your hands are free.
- Changed: Casting a touch spell with nothing in reach now says "Nothing in reach to touch." instead of doing nothing silently. The spell stays readied, as before.
- Changed: The start menu shows sooner, and the Load and Online lists open quickly even with many saves.
- Changed: The Honor Shop is now in the Decorate window in a house you bought and on your ship too. The Wayfarer Lantern marks the travel map only from your online home or guild hall.
- Fixed: The Legend of the Bay's guides (Hollis Grane at the Fighters Guild, Wren Ashby at the tavern, Maudry Fenn at the Mages Guild) now stand where the chapter sends you. Clicking a quest character who stands in a building now opens their conversation, as it does for the building's own people. A chapter that was already running when this update arrives starts again from its beginning.
- New: The Legend of the Bay's boss fights open like the climax they are: the screen closes in, the chapter's title card names the boss, and each fight has its own music that changes as it goes. A boss bar shows how far along you are and what to do right now, and beating the boss ends on a victory card and fanfare.
- New: James's chase. James glows with a cold ghost-light and letters circle him. While he runs he flings letters at you, and you see on the ground where they will land. In the stable he makes a last stand with a storm of letters on the ground around him: read the floor, step to the gaps, and take the last letter when he kneels. Then he fades away.
- New: Odile's duel. Drums play under her song and a ring on the stage closes toward each beat, so you can see the rhythm as well as hear it. The hall's lights change with every verse: warm for the dance, cold blue while the crowd weeps, red when they rush the stage and nearly dark for the last verse. Rushers turn red and a warning shows over anyone about to reach you. When the song is finished, the crowd crumbles away.
- New: Corvin's orrery. The joins glow so you can find them, and a mark shows the twin of a join you just struck. Every ring that breaks crashes down in sparks and the music speeds up. Falling shards are marked on the floor before they land, and at the end Corvin looks up and rises into the sky in a trail of light.
- Changed: In the orrery, the darkening while something watches you no longer covers your health bars and hotbar, and the orrery's panel moved to the bottom of the screen.
- New: The wild critters can become your companions. At the door of your Company's farm, choose Critter treats to trade a pile of one crop from the Company Stores for a critter's favourite treat, then offer it to a wild critter of that kind and she comes along with you. Feeding a critter ordinary food still only makes her follow you for a while.
- New: A critter friend walks beside you outdoors (other players see her too) and helps you gather: Mosscap with herbs, Dumpling with foraging baskets, Puddle with fishing, Tritail with hunting, Fledge with logging and Puddling with mining, for a bit more of what you gather. Wooly just keeps you company. She never fights.
- New: Critter friends level up from 1 to 10, and help more as they do. Point at her to feed her food from your pack, or bring her a basket of her crop at your Company's farm. Choose who walks with you on the Companions page; she takes no companion slot.
- New: The Legend of the Bay begins. When a character reaches Renown 10, its first chapter, "The Last Plea", starts on its own: a Fighters Guild contract leads you to James, a messenger still carrying letters from a fallen city, and a chase across a town at night to take them from him. Party members can help, even below Renown 10.
- New: Chapter 2 of The Legend of the Bay, "The Unfinished Song", starts at Renown 20 after Legend 1. A tavern's master of songs asks you to play for the crowd or buy a round in three taverns, one a day, then you face Odile Thrane in an empty hall: she sings, her crowd tries to push you off the stage, and you answer five verses by striking on her beat. Finishing it gives Legend 2 and the title "Last Verse".
- New: Chapter 3, "Do Not Look Up", starts at Renown 30 after Legend 2. The Mages Guild sends you to hold an old star chart up to the night sky and to hold an Engine Fall, which leads to Corvin Ashgale's orrery: break its brass rings by striking both joins of each ring, and keep your eyes on the floor. Finishing it gives Legend 3, the title "Starbreaker" and the aura "Orrery's Turning", three slow brass rings around you.
- New: Finishing a chapter of The Legend of the Bay raises that character's Legend rank. Legend 1 gives the title "Unsealed".
- Changed: There is no longer a limit on how much Renown you can earn in an hour.
- New: Renown earned past Renown 50 is no longer lost. It is saved toward the coming Legend ranks, and at Renown 50 the Renown bar and your account page show it filling toward the next Legend rank (1,345,890 XP each). Renown earned past 50 before this change was not kept.
- Changed: Renown earned past Renown 50 now also counts toward seat influence and your Company's territory.
- Fixed: With the Light spell active in first person, a gray haze no longer covers dark areas or flickers as you move. Your candle still lights your surroundings.
- New: Town roofs. Each town lays its roofs by its size and land: villages keep their thatch and sod, market towns go to cedar shingle and red tile, cities and capitals to blue and dark slate. Mountain towns roof in dark slate, swamp towns in grey tile and the desert cities' flat roofs in lime plaster. Temples, palaces and guild halls take the finest, a street keeps a family look and snow lies on the roofs in winter. A roof you chose for your home stays yours. Turn it off with Town roofs in the settings.
- New: Roof dressing. Town houses get ridge caps along their roofs and chimney stacks with clay pots on the ridge, and smoke rises from the chimneys of houses with a fire in. Turn it off with Roof dressing in the settings.
- New: Settings, World has a Grand cities section with every city switch in one place: Town towers, Taller houses, Raised ground, Crowded streets, Street dressing, Gardens and yards, Outside stairs, Market crowds, Town paving, Town roofs and Roof dressing. Before, they could not be found there.
- New: City streets dress for their climate. Desert cities build in honey sandstone and whitewash, with a domed souk of pointed arches and blue glazed tiles for a market hall, little domes on the market crosses, desert-coloured bunting and striped canvas shades over the wall walks. Mountain towns use grey granite and straw thatch, swamp towns mossy stone and turf roofs. In winter, snow lies on the roofs of the halls, the town towers and the wall walks.
- New: Market crowds are the region's own people: mostly Redguards in the south, Nords in the mountains of the north.
- New: Desert cities build their townhouses their own way: flat roofs behind a parapet with merlons and water spouts, stair huts on the roofs and plain sandstone and mud-brick fronts, no timber framing. Their covered bridges are stone, and their gardens and yards are walled in stone.
- New: Outside stairs. A door that hangs a storey up a house wall with nothing under it gets a stone stair: a landing before the door and a flight down along the wall, with a parapet on its open side, in the house's own stone. Turn them off with Outside stairs in the settings.
- New: Squares get landmarks: a fountain, a bronze statue on a stepped plinth or a market cross in the middle, a pillory and banner poles round the edge of the market. Strings of coloured bunting hang across the streets between the houses. They come with Street dressing in the settings.
- New: A covered market hall stands in the largest square of each city and capital: open stone arches you can walk under, a timber-framed hall above, a tall tiled roof and a clock lantern on top. It comes with Street dressing in the settings.
- New: The long walls of towns and cities get covered wall walks: a timber hoarding on the outer parapet and a slate roof over the walk, from tower to tower. The walk stays open underneath. They come with Town towers in the settings.
- New: Market crowds. By day, customers stand before the market stalls and people talk in small groups in the squares, more in cities and capitals. They come out in the morning, are thickest at midday and are gone by nightfall. Turn them off with Market crowds in the settings.
- Fixed: A Travel Options journey no longer gets stuck going back and forth across a bridge or ford; it crosses once and goes on.
- Changed: With a two-handed weapon, only a fully charged leap (Jump held for about a second) cuts off the swing you are making. Tapping Jump or a shorter leap no longer cancels the swing, so you can't skip a heavy swing's recovery by hopping.
- Fixed: The Honor Shop tab now shows in the Decorate window in your home, your guild hall and your caravan rooms. It was missing because the window never received your Honor.
- Fixed: Setting "Who may use" on a placed piece to Friends or Party now lets your friends or party use it. Until now it was saved with nobody on the list.
- Changed: The Honor Shop is a page of its own: your Honor to spend, how you earn it, and each reward as a card with its picture, what it does, its cost and how much more Honor you need.
- Changed: The Decorate window is tidier. Close and Decorators sit beside the window's name, the views are tabs with their counts, the Sort, Size and Show only filters fold behind a Filters button, the favourite star sits in each picture's corner, and the room tools no longer overlap their labels.
- Fixed: With the Shift and Ctrl hotbar rows turned on, closing the pack or the spellbook (for example after changing weapons) no longer crashes the game.
- Fixed: In the pixel lettering (Classic and Enhanced Plus), C no longer reads as O, B as G or G as S, so words like "Create account", "Bracelets" and "Leg armor" read correctly.
- Fixed: In the book lettering, numbers use full-height figures, so a 0 no longer looks like the letter o in counts, prices and gold.
- Fixed: In the Bunnyfall Grimoire and GrimoireUI looks, choices you can't use (such as Horse or Ship when you own none) now look unavailable instead of like normal buttons.
- Fixed: The character sheet and the spellbook no longer cover the date and time or the Sign in mark at the edges of the screen.
- Fixed: The Overhauls page's choices are easier to read in the Bunnyfall Grimoire look, and the theme name "Bunnyfall Grimoire" is no longer cut off.
- Changed: In the Bunnyfall Grimoire and GrimoireUI looks, the red button is now each window's main action (such as Buy, Sell or Enchant), and Close, Cancel and Back are plain buttons. Buttons that cost you something, such as Steal, have a red outline instead.
- Changed: In the Bunnyfall Grimoire and GrimoireUI looks, a chosen tab, filter, setting or switch is marked the same way everywhere: framed and underlined in red on parchment, in gold on wood.
- Changed: The Rest window shows its four choices two by two in every look.
- Fixed: The pack's category tabs have edges, and each count sits next to its own name, so "0 Clothing" no longer reads as one tab.
- Fixed: The pack's Looks button now matches the rest of the interface in every look.
- Changed: New game asks only whether to start inside the first dungeon. The starting map square is still under Settings, now named "Starting Square, West To East" and "North To South", with a note on what the numbers mean.
- Changed: The main quest is listed as "The Emperor's Mission" instead of "Main Quest Backbone", in your quest list and in its notice, including in saved games.
- Changed: An empty spellbook says where spells come from: any Mages Guild sells them, and members can make their own.
- Fixed: On a phone, the main menu shows the whole tagline, and the mark in the corner says Sign in (or your name) instead of being a blank circle.
- Fixed: The menu's Save page says why you can't save (such as standing on a ship at sea, a card game in progress or an arena bout) instead of always telling you to step outside.
- Fixed: Your standing page no longer shows two "Guilds" headings: the guilds you belong to are now under "Memberships", and Zenithar's temple is no longer listed as "Zen".
- Fixed: The Storyteller page under Roleplay explains who can use its tools in a sentence that reads properly.
- Changed: The Character Reset window at the Bazaar Betwixt now looks like the rest of the interface in every look, with the same buttons, tabs and chosen marking.
- Changed: The Growth pages and the Firmament take their colours from the chosen look, so their badges, warnings and notes match the rest of the interface. The Master Skills warning is easier to read on parchment.

## 2026-12-09

- New: Town paving. Cities and capitals lay their streets in setts (cobbles set in rows across the street), edged with raised kerb stones and a gutter where the paving meets grass or dirt (a gutter alone along a wall), and their squares in large square flags; towns flag their squares; villages tread their paths to packed earth. Each climate's paving keeps its own stone and colour. Turn it off with Town paving in the settings.
- New: The townhouses' roofs vary: dormer windows, one or two chimney stacks with clay pots, clay or oak ridges, carved bargeboards on the gables, and a finial or an iron weather vane on top. Neighbouring houses no longer all share one roof. Smoke drifts up from the chimneys of houses with a fire in.
- New: Covered bridges: in cities and capitals, timber-framed galleries cross the street at the second floor between some tall townhouses that face each other. The street stays open underneath. They come with Crowded streets in the settings.
- New: Gardens and yards. The open grass behind the houses of towns and villages is put to use: kitchen gardens with rows of cabbages and greens, work yards with a woodpile under a lean-to, a washing line and crates, each fenced with woven wattle, white pickets or a drystone wall with stone piers, with a gate toward the street, and the odd well with its trough. Turn them off with Gardens and yards in the settings.
- Changed: Custom damage, healing and Shield spells you make in the Spellmaker are priced by how much they actually do. Most cost less to cast and to buy, and none cost more than before. Stock spells keep their old prices.
- Changed: Damage-over-time spells cost less for the damage they do than a direct bolt. They last at most 60 rounds (5 minutes), and Paralyze and Silence at most 24. Regenerate lasts at least 5 rounds.
- New: Spellmaker option "Ramp up" for damage-over-time spells: the damage starts at zero and builds to full strength, and the spell costs less. Recasting it on the same enemy keeps the build-up.
- Changed: The Spellmaker lets you make stronger spells, up to 500 points (for example 500 flat, or 100 plus 100 per level). In the spellbook you can pick a lower level for a spell that grows with you, to make it cheaper to cast.
- Changed: Necromancy spells are priced by the minion they raise: a Zombie costs far less than before, an Ancient Lich a little less.
- Changed: Custom Shield spells with fixed points cost far less than before. A spell can have only one Shield effect, and a Shield now also uses up to half of your own damage resistance.
- New: When your last Shield breaks, it also blocks the rest of that blow, up to twice its strength. This then rests for 10 seconds, shown by a Shield Gate icon. Enemy Shields work the same way.
- New: A purple Shield bar above your health bar shows how much damage your Shield can still take and how long it lasts.
- New: Your health, magicka and fatigue bars show how fast they are filling or draining, such as "+1.2/s".
- Changed: Enemies resist spell elements by their kind, elite enemies a little more, but no enemy blocks more than 70% of a spell. Enemies immune to an element stay immune.
- New: Daedra, elite Liches and enemy spellcasters resist an element more each time you cast it at them, up to three times. Switch elements or hit them with a weapon to wear it off.
- New: Liches, most Daedra and atronachs, and many spellcasters carry an Arcane Ward or a Flame, Frost or Iron Barrier that soaks up damage. Weapons break them twice as fast, and so do Frost spells on Flame, Fire on Frost, and Magic on Iron.
- New: An enemy's health bar shows icons for its Ward or Barrier and for the element it resists more. Hover or tap an icon to read what it does.
- New: Your hits show rising damage numbers, with how much was resisted, "Immune", "x2" against a Ward, "Shatter" when one breaks, and "Absorbed" when it takes the whole hit.
- New: Settings "Hit text" and "Enemy bar icons" (Interface, HUD) move or hide the damage numbers and the enemy icons. The Shield bar and the fill rates can also be switched off there.
- New: The chat window has a Combat tab listing your hits and spells, enemy Wards and resistances, your party's hits, and the damage you take.
- Fixed: Online, your damage numbers on an enemy another player's game is running now show what it really lost, not your roll.
- Fixed: A parked wagon that ended up inside one of the new rocks is moved to open ground nearby when you come back for it, with its cargo kept.
- Fixed: Fast travel can no longer drop you from high in the air when you arrive at the edge of a large town.
- Fixed: The ground you walk on now matches the ground you see. Near cliffs, such as those around Orsinium, you no longer walk up thin air beside a cliff face or get caught against the rocks there.
- Changed: Falling no longer hurts anywhere outdoors. Falls in dungeons and buildings still do.
- Fixed: Companions and summons now take damage from Vaskarra's charge and spit and from the Orrery Heart's shards.
- New: Companions and summons fight the Orrery Heart alongside you. Their blows count on their own small allowance and never use up yours.
- Fixed: The Clockwork Walker no longer bleeds; it throws sparks when hit.
- Changed: The Clockwork Walker no longer swings in melee. Up close it keeps shooting, and it steps back when it can.
- New: No Mercy key (Controls > Combat, Numpad 7 by default): while it is on, your language skills do not calm the enemies you meet, so your abilities can hit them straight away. A crossed-blades tile on your HUD shows it is on. Enemies already calm stay calm.
- New: Accessibility setting "One-press boss mining": mine Vaskarra's parts with one well-timed press as a ring closes, instead of a run of quick strikes. A hit does the same damage, and it is never faster than quick strikes.
- Changed: The ropes back up in caverns, including the one in Vaskarra's den, now hang all the way from the roof.
- Fixed: Ore veins in mines no longer stand on the spots where you shore a wall with planks, so both can be used from the front.
- New: Looking at an ore hole in a mine now shows which ore it holds before you set a drill, and the wall, lamp, loose-rock and Vaskarra hints show again.
- Fixed: The Deep hopper upgrade now says the hopper holds 90, which is the most a drill can fill.
- New: You can take your drill up before its shift ends: empty the hopper, then press it twice. Finished runs are hauled to you, the fuel is spent, and the rest of the ore stays in the seam.
- Fixed: Item cards: the comparison with what you wear no longer squeezes a row to one letter per line, and damage ranges and changes stay whole.
- New: With hotbar sets on Shift, Ctrl and Alt, holding the modifier shows the set it reaches until you let go.
- New: Option "Hotbar rows for Shift and Ctrl": shows those sets as rows above the bar, and the row of the modifier you hold lights up.
- Changed: The left-hand skill bank is gone. Your left weapon's skills now go in any hotbar slot of any set, like your other skills. They were moved onto your hotbar for you, and a message says where.
- Fixed: A burnt-down torch or candle in your hand no longer pulses faster when the frame rate is not capped.
- New: Inside an elite dungeon, a line at the top of the screen counts the defenders still to fall before Sifrit's rift opens ("12 defenders left to open Sifrit's rift (18 / 30)"), then says when the rift is open.
- Changed: Progress toward Sifrit's rift no longer slips back. A defender you have slain stays counted when it rises again, and when you leave the dungeon and come back later.
- Changed: Cleansing an elite dungeon pays 30 Dusk Tokens, straight into the pack, to every player who fought there, whether they stayed in Sifrit's court or not. The cleanser still gets the 5 Imperial Argents.
- New: Nyx trades Welkynd Shards for Dusk Tokens: 5 shards a token, up to 25 tokens a week for each account. The week turns on Monday.
- Changed: A weapon with several Cast When Strikes spells casts them in turn, one per swing, instead of all at once. A swing that hits several enemies casts the same spell on each, and wears the weapon once. The same spell listed twice counts once. The tooltip reads "Cast when strikes, in turn: ...".
- Changed: New weapons with Cast When Strikes carry a spell level: the level they dropped at, or the maker's level for the Item Maker. The spell casts at that level or yours, whichever is lower, so a high-level weapon no longer hits as hard in a low-level hand. Weapons you already own cast at your level, as before. Some rare weapons drop Attuned, and their spells always grow with you. The tooltip shows the level.
- Fixed: The creatures Sifrit summons (Judge, Horror Mite, Gazadar, Bishop) were all named "Orc" and never used their attacks. They now carry their own names, sizes and health, and attack as they do in the wild, with the marks on the floor that warn where each blow will land. They also step out of her rifts inside the room, never inside a wall or past the edge of the floor.
- Changed: Elite dungeons no longer appear in small dungeons. An elite dungeon open in one of them when this change goes live is retired, and a new one rises in its place.
- New: Small, harmless critters now live in the wilderness outside towns. Mosscap, Puddle, Wooly, Fledge, Dumpling and Puddling wander around their spot, and Tritail sits and watches you. Walk up close and they stop to look at you. They move to new places each day, and everyone finds them in the same places.
- New: You can feed the critters. Look at one and press to give it fresh food from your pack, once a day each. Every critter has a favourite food (try a mushroom, fish, bread, an apple or an orange), and a fed critter follows you around for a little while.

## 2026-12-08

- New: Combat chains now. Swings, skills, dodges and leaps can cut into one another, so you can string moves together instead of waiting for each one to finish.
- New: Dual short blades. With a short blade in each hand, alternating swings come out 30% faster, so a dagger and a tanto turn into a rapid flurry of cuts.
- New: Swing straight out of a skill. Press attack during a skill's wind-up to cancel it into a basic attack. If the skill is already hitting, it finishes and your swing comes out at the first opening. One press is enough: the attack waits for you, so there is no need to mash through recovery.
- New: One-handed dodges. With a one-handed weapon drawn, double-tap a direction to dash twice as far, twice as fast. Dodge out of your own swing or skill, then attack mid-dodge to cut it short and strike.
- New: Two-handed leaps. With a two-handed weapon drawn, hold Jump and let go: a tap jumps about as high as normal, and a full one-second charge launches you up to three times higher. Attack or dodge to break off the charge, and double-tap a direction mid-leap to dodge in the air.
- New: Midair combos. Leap skills now go off while you are airborne, and each one changes your course on the spot. Try it as a Lungaris with a Dai-Katana: charge a leap, use Falling Moon in the air, then Harebound before you land, and the last leap comes down as the landing strike. If a follow-up can't go off, your current leap carries on.
- Changed: Combat abilities are on in ordinary offline games too, not only online or with the Combat Preview character.

## 2026-12-07

- New: Controls can be bound to Shift, Ctrl or Alt plus another key or mouse button. Click a binding, hold the modifier and press the other key; press and let go of a modifier on its own to bind just that. A combination works with either the left or right modifier, and Shift + a key no longer clashes with Run on Shift: hold Shift first and only the combination fires.
- Fixed: Switch hand (H) changes hands again, as do the off-hand quickslot, the HUD hand and the controller's Swap hands. Switching weapon loadouts has its own key, Switch loadout (F1 by default), and stays on the equipment panel.

## 2026-12-06

- New: Towns, cities and capitals are no longer flat. Their ground climbs in terraces two storeys high, held up by stone retaining walls with a parapet along the top, toward the palace or great temple at the top of the town. Streets climb them by gentle ramps, or by stairs where there is no room. Castle Daggerfall now rises out of its moat on stone footings. Turn it off with Raised ground in the settings.
- New: Cities fill in. Rows of narrow, timber-framed townhouses, two to four storeys with overhanging upper floors, line the streets of cities and capitals between the old houses, built of the town's own plaster and roofs. Their doors stay shut. Streets are dressed too: lanterns along the kerbs (glowing blue rune lanterns in the great cities), flower tubs and benches, crates, barrels and handcarts outside shops, signs, awnings and lamps over doors, and market stalls in the squares. Turn them off with Crowded streets and Street dressing in the settings.
- New: Towns grow taller. About a third of the houses, shops and taverns in towns and half in cities are a storey or two higher, more of them toward the middle, so a town rises toward its heart. Doors, signs and the rooms inside stay as they were. Turn it off with Taller houses in the settings.
- New: Towns have skylines. Temples raise bell towers, palaces a keep, guild halls a cupola, and the biggest halls of cities a corner turret, each built of its own building's stone. Town walls get towers too: a pair beside each gate, more along the long walls of cities, and a spire on every corner. Northern cities raise a clock tower in their widest square. Desert towns raise whitewashed minarets instead, and crown their walls with sandstone domes. They never stand in a street, in front of a door or on the wall walk. Turn them off with Town towers in the settings.
- New: Storytellers and Dungeon Masters get a DM tab in the chat box. Pick a tool and press Enter: narrate to the players near you with no name attached, speak as a named NPC, set the scene, drop a note signed by an NPC, or write a handout in a letter form with a sender you choose (or none). The tab also plays sounds and music and lists the notes nearby, with buttons to read or remove them.
- New: /narrate tells the players near you what happens, with no name attached. /npcnote Name: words leaves a note signed by an NPC. /handout takes an optional from "Name" to choose who the letter is from, and from "" sends it unsigned.
- New: Dungeon Masters see who wrote each note left in the world, including unsigned and NPC-signed ones, and can remove any note.
- New: Every player can open and close chat tabs from the + button in the chat box, so tabs you never use stay out of the way. The last tab stays open, and your choice is remembered.

- Fixed: A spell blocked by an enemy's Spell Shield now shows "Spell was resisted." over the enemy, so daedroths no longer appear to dodge spells for no reason.
- Changed: The ferrywoman of "Past the Reeds" is Edda Fenwick, and her rival is Hask Morrow. Townsfolk in Wayrest tell of her when you ask for news, which marks The Ferrywoman's House on your map. Her door shows its name, and opens day and night until you take her quest.
- New: A quest in Wayrest, "Past the Reeds": walk into the ferrywoman's house by the north-west wall and she tells you three boats went out past the reeds and only two came back. Quests like it talk with you in a window of replies (some need a skill, like Streetwise), and a party plays them together: everyone nearby joins the talk, picks a reply, and a few choices need the whole party to agree.
- New: Some quest choices are shared by the whole world, and the first one made stands. In "Past the Reeds", the first party to let the ferryman go closes the ferry for everyone.
- New: A hidden boss for a group of friends: a drowned knight who wakes only for the right person at the right hour, with his own fight music and the sea rising round him. Listen to the rumours in Daggerfall, read the old books, and look for a carving in the wilds. The first to lay him to rest get his title, his helm and his sword, and their names on his stone.
- New: The Rattler, a blue skeleton that sometimes stands in for a Skeletal Warrior in dungeons and the wilds once you reach level 6. It keeps its distance, circling you, and hurls fans of orbs; step out of the lit lane on the ground. Close in on it and it sweeps at you.
- Fixed: The towers' own painted parts (copper and slate roofs, belfries, clock faces) and the raised ground's trim were invisible: they show now.
- Fixed: No cliff or river gorge walls a town in any more: cliffs keep back past the land a town levels, and a deep river near a town has gentle banks you can climb.
- Fixed: With Weeberfall or another attached art mod, the person standing beside a conversation or shop window shows their modded picture instead of the vanilla sprite.
- Fixed: Towns no longer stand on a sheer pillar above the carved land around them (Knightshead and others): the ground under a town settles with the valley, and you can walk in and out again.
- Fixed: An Engine Fall now lands on level ground where it can. Its crater no longer sits in a mountainside with the circle running up the slope.
- Fixed: Rock formations sit down on the ground instead of hovering a little above it, so you can no longer slip in under one and get stuck inside.
- Fixed: A mine entrance is no longer buried inside a rock formation: the rocks keep clear of it.
- Fixed: The Light spell no longer makes the walls shimmer in mines and dark dungeons. The little flame still bobs, but its light holds steady.
- Fixed: In first person, your own Light spell no longer shows its flame and halo flickering at the top of your view. Its light still fills the room, and other players and the third-person view still see the flame over your head.
- Fixed: Streets under snow no longer show blocky, coarse paving beside the fine paving around them. With Enhanced environments on, snowy ground now uses the winter textures of Vanilla Enhanced, so the ground has the same detail in and out of the snow.

## 2026-12-05

- New: Real cliffs across the land: terraced mountain faces, escarpments in the woods, stepped canyons in the Alik'r, crags and sinkholes in the haunted woods. Every wall leaves a pass through it, so you can always find a way on foot or on horseback.
- New: Rivers, streams and lakes with real water. Wade the shallows, swim the deep parts (the current carries you), and row or sail Come Sail Away's boats along them. Waterfalls tumble where rivers drop: a boat stops at the top or the pool below, and you carry it round on foot.
- New: Bridges and fords where roads and tracks meet water: stone arches, timber trestles, high arches over the great rivers, footbridges and stepping stones. Carts keep to bridges and fords; horses swim rivers but not the great ones.
- New: Rocks across the land: crags on the crests, slabs in the cliffs, boulders at their feet, tors in the woods, hoodoos in the desert, sea stacks off high coasts and rocks along the river banks.
- Changed: Journeys, raiding parties and foes chasing you find the passes and the crossings instead of walking into walls and rivers. The maps show the new rivers, and the far horizon shows the great rivers, lakes and tall waterfalls.
- Changed: Fewer, smaller rocks, each standing on its own instead of heaped together. Rivers no longer cut deep slots through cliffs: the cliffs stand back from them. No trees or ruins stand in the water, and rivers look like water in winter.
- Changed: Camps and things you left in the wilds may now stand on a cliff or in a river: go and check them.
- New: Woods follow the land. Valleys grow thick, old forest with the odd giant tree, ridges and steep slopes thin out, bare rock stays bare, and the edges fill with shrubs and saplings. Under the trees the ground goes dark with leaf litter and ferns, fallen trees and toppled giants with their roots in the air lie about, and now and then you step into a glade. Switch it off under Settings, World, Land, Wild forests.
- Added: Wonders stand in the wilds now: a giant sword in the Alik'r, the Gates of the Mountain Father, the Eternal Beacon and more. Ride to one and it goes on your map.
- Changed: Cliffs, slopes and fields no longer show the same patch of texture repeating like wallpaper: stone shifts and mirrors from place to place, rock layers come and go along a face, and the land drifts lighter, darker, warmer and cooler across wide stretches.
- Changed: Rock and ground catch the light in their own grain: cliffs show cracks and layered beds, and the ground's pebbles and tufts cast tiny shadows up close.

## 2026-12-04

- New: Rivers have carved the whole Iliac Bay: mountains rise in sharp ridges over branching valleys, foothills and woods roll more, deserts barely change, and the far horizon shows the same land you will ride into. Towns, roads and dungeon doors keep their ground; check camps you left in the wilds.
- Removed: The sun's god rays and the glowing shafts of light standing in the air outdoors.
- Changed: The giant dark stone pyramids in the wilderness (the World of Daggerfall rock fields) are now real rock formations: crags, spires, tors, sandstone buttes and basalt columns in the stone of the land around them, with sculpted, deep-looking rock surfaces up close.
- Added: Mountains show bare rock on their cliffs, with layered faces and loose scree below, each land with its own stone (grey granite, red sandstone in the Alik'r, black basalt in the haunted woods, pale limestone in the rainforest), snow that slides off the steep faces, and the same rock on distant peaks. Grass no longer grows on bare rock. Switch: Rocky mountains, under the world's features.
- Fixed: Killing the Ore-Widow banks her haul again, instead of "The haul was not banked. The account service had a problem." If you killed her and were not paid, step back into that mine before it resets and the haul is paid.
- Fixed: The world map's search finds the right place when several share a name (the three Burning Soul of Kynareth temples are listed by region), and part of a name now finds a place too.
- Fixed: The world map's trade rumour tags are readable again: dark words on yellow instead of pale on yellow.
- Fixed: Scrolling to zoom the world map works with the mouse over a place name, a tag or a pin.
- Added: The world map asks whether to resume an interrupted journey, as the parchment map does.
- Added: Your parked wagon has a pin on the world map and the parchment map, so you can walk back to it when it carries trade goods and cannot be summoned.
- Changed: The Company's member list shows each member's character name instead of their account name.
- Changed: In the Roleplay menu's language buttons, a language your skill is too low to speak is greyed out.
- Changed: The Lilmothit passive now reads "Run 15% faster while using a decoy."
- Added: The Mining Society builds you a clockwork walker. It follows you, shoots your foes and takes one companion place; when it falls apart it rebuilds itself after a while. Upgrade it eight times with ore you gathered yourself (the last two also need the mech parts Vaskarra sometimes leaves): each step makes it tougher and adds plates, barrels and more, and other players see it. Its strength grows only as far as your level allows.
- Added: The Mining Society's desk sells four upgrades, once each and in order, for ore you gathered yourself: Iron braces (each plank shores more), Bright lamps (your mine lamps light wider), Rockbreaker (your blows break cavern rock faster) and a Deep hopper (your drill gives more ore and holds 100). They count from the next mine you enter.

## 2026-12-03

- New: A fallen party member who can still be raised now lies under a golden pillar of light with a skull floating over the body, so you can find them from far off and bring them back. The pillar goes once they rise, or once no spell can raise them.
- Added: At the bottom of every cavern waits Vaskarra, the Ore-Widow, a spider-woman crusted with ore. Weapons glance off her: dodge her charges, and when she rams the wall and sticks, mine her apart. Her spiderlings go for whoever is mining. One kill per mine per reset; everyone who mined her or stood in the den is paid ore, and sometimes a mech part.
- Added: a rope down to the den once it is reached.
- Changed: Mines are now deep, winding caverns: big halls with side bays and rock pillars, ledges and ramps, and long tunnels that wind down from one cavern to the next, different every time a mine resets. A mine already open keeps its old layout until its next reset.
- Added: Loose rock blocks some cavern tunnels. Break it with any melee weapon (better metal breaks it faster); everyone in the mine sees it crack and fall, but smashing rock shakes the roof and draws attention like mining does.
- Added: Reach a cavern once and a rope at the mine's mouth takes everyone straight back down to it, and a rope in the cavern brings you back up, until the mine resets.
- Added: Caverns come in five shapes: round bubble halls, terraced halls stepping down in tiers, tall chimneys with shelves up the walls, long ravines with a walkway along a crack, and sinkholes you can drop into or climb out of. The rock is rough, with overhangs and stalactites, and a mine now runs 120 to 200 m down.
- Added: Cavern walls you can climb have resting ledges every few metres, and the deep shafts have them too. The best ore of the mine waits on ledges you can only climb to; the way to every other floor is a walk or a short jump.
- Changed: Big cavern halls get more torches, and the upper floors of a hall get their own.
- Changed: The ramps that wind down a cavern hall are smooth to walk all the way, with no step or ledge where a ramp passes over another.
- Fixed: A creature on your floor of a cavern keeps after you, even round a pillar or a bend; only one on a floor it cannot walk to backs off.
- Fixed: Every player now gets the very same cavern, whatever their browser.
- Fixed: A game left open from before an update is told to reload the page instead of working a cavern it would see differently.
- Changed: In a mine, a creature that cannot reach you where you stand (a ledge above it, or a floor below) gives up for a few seconds and backs off instead of pushing at the rock forever.
- Changed: Friends now ride inside the Royal Caravan instead of standing on its roof. Anyone in its room stays in when the owner hitches up and drives off, and when they use the door they step out wherever the caravan has stopped, even across the map. If it is still on the road, the door warns you first; use it again to jump off.
- Changed: The four interface looks (Classic, Enhanced Plus, GrimoireUI, and Bunnyfall Grimoire) are now four themes of one interface. Pick one in the menu under Overhauls > Interface Theme. Each tile shows a live preview, and the whole game changes at once: nothing reloads and no window closes. The look you already used carries over.
- Changed: Every window now follows the theme you picked, the newer ones and the staff panel included. Before, Classic and GrimoireUI drew some windows their own way and left others half dressed.
- Changed: Features that used to depend on the look you played (weather events, parkour, town layouts, horse care, and the rest) now follow their own switches under Features alone. If you played alone in the Classic look, they start at their usual defaults, and you can turn any of them off there.
- Changed: Yes-or-no questions, such as deleting a paperdoll or binding a book, now ask in a window of the game's own instead of the browser's box.
- Changed: Reduced motion now stills windows and menus as well as the HUD, and still follows your system's setting.
- Changed: Tutorials no longer list content that is switched off, and the loot page names all seven item rarities. New pages cover interface themes, motion and danger colors, camps, elite dungeons, Engine Fall, the sea serpent, Company lands, and roleplay rolls.
- Changed: A theme now only repaints the game. Buttons and panels stand in the same place and at the same size in every theme: a bar of buttons is even columns everywhere, where before only the Grimoire looks drew it that way.
- Added: Inventory layout, in the menu under Overhauls: Centered or Side by side. It is your choice and holds in every theme. Before, the theme decided it for you.
- Changed: The opening screen (Begin and Skip intro), the main menu, Notices of the Realm, the name screen, the Looks and paperdoll windows, the Company window, and the crafting and kitchen windows now follow the theme you picked instead of their own colors.
- Changed: The account window is tidier: it stands higher and takes the height it needs instead of scrolling in a short box, its buttons are an ordinary size with Close centered under them, it says what an account is for, and it wears your theme.
- Changed: The Roleplay tab is compact: cards stand two abreast where there is room, a field shares its row with its buttons, and the buttons are smaller and in plain case.
- Fixed: In the Grimoire looks, chat is easier to read (larger lines on a lighter page, bold names, and times that are not faded), and the Company window letters dark on its page instead of cream on parchment.
- Changed: Daylight outdoors looks real now. The sun is stronger and the sky's light softer, so houses, walls and trees cast clear shadows, sunlit walls stand out from shaded ones, and buildings sit on the ground with soft shade at their feet. The sun now crosses the southern sky: low in winter with long shadows, high in summer, and golden in the late afternoon. Only with Enhanced lighting on; night is unchanged.
- New: Blows have weight. A hit you land freezes the fight for a split second, longer for a big hit, a critical or a kill, and gives the view a quick nod. A hit you take jolts the view and flashes red on the side of the screen it came from, so you know where to turn. Below a third of your health the screen edges pulse red and you hear your heartbeat, faster as you weaken. Camera shake from hits now lands at once instead of building up. Switch it off under Settings, Combat, Combat impact.
- New: The air outdoors is alive: flocks of birds cross the sky, low sun falls through the air in soft shafts, blossom drifts in spring and leaves in autumn, butterflies fly on fine days and fireflies glow on warm nights. Switch it off under Settings, World, Life in the air.
- New: Enemies fall over when they die. The body topples to the ground, away from the blow, and lands in a puff of dust before it becomes a corpse, instead of switching to the corpse at once. Part of Combat impact, so it switches off with it.
- Added: Open your home's trader as a shop and work the counter yourself. Townsfolk, nobles, rogues and creature traders come in with an offer; haggle each sale with Mercantile, Etiquette, Streetwise and the creature tongues. Gold earned at the counter fills your Merchants' League ledger and earns five new titles, from Peddler to Coin Sovereign; the counter shows your ledger and the next title. League members earn more reputation from counter sales.
- Added: Your shop grows. Good sales earn it experience and a level (1 to 5), and each level raises how much gold the counter may pay you in a day. Once a shift ends you wait ten minutes before reopening.
- Added: The League clerk, in the Merchants' League hall (press C, members only), sells your shop upgrades and flex furniture for gold, and two new auras, Gilded Ledger and Golden Scales, come with gold earned at the counter.
- Added: Rent a market stall at any town's Wagon Yard and set it down in the street for three hours: other players and townsfolk buy from it, and you can haggle behind it.
- Fixed: Windows taller than the screen (in the unified interface) now fit and scroll instead of running off the bottom.
- Changed: Characters seen from behind (other players, and your own body in third person) now show real painted backs: hair, the back of a cloak, a plate backplate, chainmail, robes and boots, in the colours of what they wear, instead of flat shaded shapes.
- Added: Imperials, Lilmothit, Lungaris and Orcs now have their own paperdolls, ten faces and a matching body for each sex, instead of borrowing a Breton's, Khajiit's or Redguard's. Lilmothit are red foxes with bushy tails, Lungaris are slender rabbit-eared folk in pale or wild-hare colours, Orcs are tusked and grey-green, and Imperials have a Roman look. Armour and clothes fit them as before, other players see them too, and the faces show in character creation and on the large HUD.
- Changed: Sifrit the Forbidden One now turns as you walk round her: you see her front, her side and her back. When you see her back you are behind her, where a backstab can land. Before, she looked the same from every side.
- Added: Red Lantern pieces: a jade iron lantern glowing red through its glass (a tall one and a table one), melted pillar candles, a candle shelf, a bed heaped with white linen you can sleep in, and a pink potion flask. Search "red lantern" to find them all.
- Added: Twenty-four more pieces to build with: a tall bookshelf, a kitchen dresser of blue and white plates, a bread and cheese board, a wine rack, a washstand, a dining bench, a long trestle table, a side table with an oil lamp, a lantern on a crook, an iron chandelier, a tree of life hanging, a standing mirror, a weapon rack, an armor stand, a banded treasure chest you can store things in, an orange tree, a vase of flowers, a copper bathtub, a household shrine, a globe, a dress form with a gown, grain sacks, a bearskin rug and a painted folding screen.

## 2026-12-02

- Changed: Building is easier. Every piece has a real name and a group (Seating, Hearths and fires, Rugs and floor…), so searching "fire" finds the fireplaces, and the menu shows each piece's size. Click to hold a piece under a glowing gizmo: drag the gold arrows to slide it, the violet ring to turn it, the teal arrow to raise it and the rune to size it (E still places at once). The five royal pieces now come to houses too, and thirteen new pieces join them: a stone hearth you can cook at, a padded armchair, a round table, two woven rugs, a wall shelf with jars, a standing candelabra, a canopy bed you can sleep in, a potted fern, a reading lectern, a painted wardrobe, a banner and a footstool.
- Changed: The Royal Caravan's dome is now glowing star glass, like the windows of Nyx's Nowhere Tavern, inside and out. Inside it showed a flat blue sky, and from outside you could see through the glass into the room.
- Fixed: The Royal Caravan's wheels and steps now look like real wood, with the grain running along each spoke and round the rim. Before, flat planks with gold stripes ran straight across the whole wheel.
- Added: The 3D world map now shows what the parchment map shows: the garrisons' attacks on Cromwark as moving arrows, the Sifrit dungeons with their spreading corruption, Cromwark's reach on the ground, bounty, gate and motherlode circles, mines, traders and lanterns, points of interest and other travellers. Each marker now stands on a stem pinned to its exact spot, drawn with the parchment map's own symbols.
- Fixed: Desktop app updates that showed "did not install" and only installed after you closed the game now install before you play.
- Changed: A Company farm's seed shelf now holds 24 cross seeds, up from 12.
- New: The estate ledger lists the farm's cross seeds, and the Captain and Officers can burn one there to make room.
- Fixed: You now see a message when a full seed shelf loses a new cross, and taking seed from a full shelf warns that new crosses will be lost.
- Changed: Sword-Song (Redguard) now gives a real edge for its 75 seconds: +10 weapon accuracy (was +5), extra weapon damage (1 per 3 levels, at least 2) and 8% Speed. Before, it gave only a small accuracy bonus you could not feel.
- Changed: Earthwheel (claymore) now hurls every enemy it hits far back, however light the hit, and breaks enemy wind-ups more often. Before, its knockback was barely more than a normal swing.
- Fixed: On the 3D world map, roads now stand out as pale lines with a dark edge (tracks thinner and darker), the ring around the place you pick stays on it instead of circling the map, and every city, town, village and dungeon has a dot on its spot beside its name.
- Fixed: The 3D world map now shows the event zones the parchment map marks, such as Hoper's Hold and Sentinel's warriors, each with its own star in its own colour, under a new Event zones layer.
- Changed: The Honor Shop, with its maids, lantern and map table, is now in the decorator's catalogue in your Caravan and Royal Caravan rooms too, not only in your house.
- Changed: Furniture can now go anywhere in the Royal Caravan's room, as in a house. Before, it could only stand at the front or the rear.
- Fixed: Stargazing at the Star Reader now shows the stars in the dome at any hour. By day the dome showed an empty daytime sky.
- Fixed: The Royal Caravan's windows now look outside, at the land and sky around the parked caravan. Before, they showed solid glass.
- Fixed: Some options were missing from Settings and could not be changed. "Open the 3D world map first" is now under Interface > Maps, "Hotbar sets on Shift, Ctrl, and Alt" under Interface > HUD, "Pixel ability effects" under Combat > Seeing & bleeding, "Speech bubbles" under Gameplay > Other players, and "Talking voices" under Audio > Sounds.
- Fixed: The Overworld button (and the O key) on the 3D world map now opens the overworld view. Before, it closed the map and nothing else happened.
- Fixed: The Orrery Heart's star shards now always show when they hit you, with the hit sound and the red flash, even when a shield takes the whole blow. Before, a shielded hit showed nothing at all, so it was hard to tell you were being hit.
- Fixed: In the Grimoire look, the chat tabs now highlight the tab you are on. Letters always looked selected, whichever tab was open.
- Fixed: Engine Fall enemies no longer run out of the star circle when hurt, so a wave can no longer get stuck with its last enemies out of reach. They fight to the end, no longer fight each other, and one that still ends up outside the circle (stuck or knocked out) is put back inside after 5 seconds.
- New: Engine Fall shows on the maps. From the red streak, once its landing place is known, until the engine is held, lost or goes cold, a red cog marks the spot on the parchment map and on the 3D world map (its own Engine Falls layer and a line in Across the Bay), with the place, what is happening there and how long is left.
- Fixed: The 3D world map no longer lags in busy places such as Gothway. The world behind it kept drawing every frame under the map; it now rests while the map is open.
- Changed: "Set out" on the 3D world map now opens the travel card right there (speed, ship or land, inns or camping, the journey, its cost and Begin journey) instead of switching to the parchment map.
- New: The 3D world map has an Overworld button (or press O), as the parchment map does.
- Fixed: With Weeberfall installed, the person you talk to in a building now stands on the left of the screen in their Weeberfall look, not the classic one.
- Fixed: Weapon abilities now hurt the Orrery Heart in an Engine Fall. Before, only plain swings landed on it.
- Fixed: Spells that hit the Orrery Heart or the sea serpent now show their damage number. They were already doing damage but showed nothing, so they looked like misses.
- Changed: You can choose which map the travel key opens first. In Settings > Features, turn off "Open the 3D world map first" to get the parchment map first; it now has a 3D map button, as the 3D map has its Parchment map button.
- Fixed: A shop's window no longer jumps to the middle of the screen and back each time you move an item or press Sell while the shopkeeper stands on the left.
- Fixed: The Lungaris noble, the camp warden and the ferry captain at Hoper's Hold now stand on the paved plaza and docks instead of sinking into them.
- New: If you own more than one wagon, choose which one you use: ask the Wagonwright at any Wagon Yard for Your wagons. Before, the best wagon you owned was always the one you drove, so buying a Royal Caravan left your old caravan unused for good; now you can switch back, or back to always using the best. Send your wagon away first, and empty it of trade goods; a smaller wagon is refused if your cargo would not fit.
- Fixed: A town raid you fight alone ends again once its raiders are beaten. It kept sending raiders for its whole two hours, leaving hundreds of bodies on the field and slowing the game down.
- Fixed: Auras show again. None were drawing at all, and Sentinel's Banner and Hearthfire now wear their own look instead of falling back to Dagon's Fire.
- Changed: The Skills page now shows a skill's trained level next to its total when gear or a blessing changes it, as "92 (55)". The bar fills in gold to the trained level and runs on in silver for the boost; a penalty shows as the end of the gold bar dimmed red.
- Fixed: Leaving a mine with a wagon now asks whether to access your wagon and stay in the mine, not in the region outside. Dungeon exits name the dungeon again, and townspeople's lines that use your full name or an oath fill them in properly.
- Changed: Fast travel through a town's streets (Travel Options journeys and the Overworld view) now runs up to x15 instead of x5, the same pace as walking round a town's outside.
- New: When you talk to someone or use their services (a shopkeeper, a banker, a guild's clerk, a priest and the rest), they now stand large on the left of the screen with their name beneath, and their window moves to the right instead of sitting over the middle of the world. Small screens keep the window in the middle.
- Changed: In the Grimoire look every button is now clearly a button, a plate of paper or wood with an edge, instead of a bare word written on the page, and buttons side by side or stacked share one size.
- Changed: The Grimoire look's pages, scrolls and books are a darker, warmer parchment, easier on the eyes.
- Changed: The Settings page in the Grimoire look is easier to read: the categories are tabs, the filters are buttons, each section has a clear heading, settings are ruled apart, and the chosen quality step is marked in red.
- Changed: Menus and windows use a new book font, Vollkorn, which is sturdier and easier to read. The old one, Alegreya, is still a choice under Text font in Settings.
- Fixed: With the Grimoire look and its "GrimoireUI's own" spellbook, the Abilities page no longer piles everything onto the left page; it opens as the book, as with the DFO book.
- Changed: The Grimoire look's Spells page is now written on the book's paper in ink, like the Abilities page, instead of dark panels inside the parchment.
- Fixed: In the Grimoire look, the pack's tab names (Ingredients, Valuables and the rest) fit their plates, the Rest scroll lists one choice to a line, the Growth page's "Level" heading is readable on the paper, and the Tutorials tab wears the same book as the other menu tabs with a readable search box.
- New: Dungeons have traps (from GoatBoy-11's Dungeon Traps): spike plates, arrow and poison dart slots, swinging blades, bear traps, rockfalls, glowing glyphs, gas vents, alarm bells and flame jets. A dungeon always has the same traps, and everyone in it online has the same ones. Hidden ones are spotted with Stealth and Luck (more often while sneaking); once spotted, Steal mode tries to disarm one (Lockpicking, Mysticism for glyphs) and Info mode describes it. Its mod settings set how many there are and how hard they hit when playing offline.
- Fixed: A staff event's boss now appears where the players are fighting, not at the event's pillar far away. A gold beam rises over it and a gold mark on the compass points to it.
- Fixed: A staff event whose monsters are all gone now calls its boss, so it can no longer hang with no boss.
- Changed: Staff event messages now show in the Dungeon Master's banner, in the colour the staff pick.
- New: Staff events can use every enemy in the game, including the Enemy Expansion creatures, Sifrit, the Wererat, the Magebreaker Sentinel and the Cromwark creatures.
- Staff: The staff panel is rebuilt. Home shows paperdolls waiting, who is playing, live events and what the server flagged; every page reads in words (names instead of ids, "5 min ago" instead of numbers, gold with separators) and remembers where you were when you refresh. New pages: Paperdolls (review with big pictures), Inbox (chat with a frozen or any player), Sanctions (banned, frozen, muted and trade holds with a lift button), Watch list with what watched players did, Notices with a preview and Take down, a readable audit log, and Tools for the economy, items, market, server, staff team and database. A character's page shows their inventory, worn gear, skills, trades, history and every staff act on them, with Take on any item. Search finds players, pages and actions; press ? for keyboard shortcuts. Mute, freeze and ban can be undone from their message, and a ban or roll back asks you to type the name first.
- Fixed (staff): A character's Overview in the staff panel was always empty, switching tabs quickly could show another tab's answer, the item census and the Discord bot page failed, Freeze without a reason failed with a code, and losing the connection while the panel opened signed you out.
- New: Custom paperdolls can now change while you play: each character has its own default and can switch skins on their own when riding, swimming, drawing a weapon, resting, indoors, in a dungeon, in town or at night. Pick one by hand from the new Looks button by your paperdoll, with `/skin <name>`, or with a paperdoll ring you can bind in Key bindings. Players near you see the change in a moment, and a rider wearing a skin now sits on their horse (in the zoomed-out travel view they still stand, for now).
- New: Write your character's story. Type /story (or click your own name in the Online list) to fill in a tagline, age, homeland, faith, appearance, background, personality, likes and dislikes, hooks for starting a scene, and out-of-character notes. Other players read it on the new Story tab of your profile, or with /story <your name>. You can hide a story or report it to the moderators.
- New: RP status. /status ic, ooc, looking, busy or afk (or the RP status row on your own name) shows it under your name to players near you; Looking for RP also shows in the Online list.
- New: Relationships. On another player's Story tab, add them as friend, rival, sworn, kin, lover, enemy, mentor, student or other, with a short note, shown on your Story tab or kept private. When you both list each other publicly it says mutual.
- New: Talk comes alive on Local. What players nearby say floats over their heads in a bubble that types out as they speak (a few lines stacked, *actions* in italics, fainter further away), three dots show while someone types a line you will see, and everyone babbles in a voice of their own. Choose yours with /voice: a tone (soft, reedy, bright, gruff, hollow, chirpy, breathy or plucky), a pitch and a speed. In Features, Speech bubbles (Interface) turns bubbles and dots off, and Talking voices (Sound) sets their volume or mutes others or yourself.
- New: Daggerfall's language skills are spoken languages now. /orcish, /dragonish, /daedric (and the rest) or /say [orcish] speak one you know (skill 10 or more) to players nearby, and each hears as many words as their own skill understands, the rest as gibberish. /speak orcish, or the button by the chat box, makes it your Local language until /speak common. Speaking a language to someone now and then trains it a little.
- New: /check <skill or attribute> [+/-modifier] rolls a d100 against your character's real value and tells everyone nearby how it went (1-5 always succeeds, 96-100 always fails). The server rolls the die, so nobody can fake it.
- New: /contest <player> <skill> [their skill] asks someone nearby for an opposed roll. They get a small card to accept or decline (or type /contest accept or /contest decline); if they accept, both dice are rolled and the bigger margin wins.
- New: Have your fortune read by any temple priest or tavern keeper for 10 gold, once a day: three cards from a deck of 22 Tamrielic arcana for your past, present and future, laid out on parchment. /fortune shows today's cards again and /fortune share tells those nearby.
- New (online): Blank journals at general stores and booksellers. Use one to write a book page by page (your draft is kept between sittings), then bind it: it becomes a book with your title and your name as author, read in the usual book window, and can be given, sold, or placed as decor. A blank journal can instead become a copy of a player's book you carry. /books lists them; /book report <number> reports one.
- New (online): /note <words> leaves a parchment note on the ground where you stand, signed with your name (/anonnote leaves it unsigned). Anyone there can read it with the activate key; it stays two weeks, you can take it back, and others can report it.
- New (online): Folk gossip about what players do: books bound, festivals thrown, houses bought, raids driven off, the sea serpent faced, duels won, weddings and charters. NPCs sometimes answer "any news?" with it, and innkeepers have a G - Local gossip row. /rumours off keeps your character out of it.
- New: Storyteller tools for RP nights. Developers, Dungeon Masters and players staff lend them to (for a few hours) can speak as an NPC to players nearby (/npc Name: words, or /npc words while facing a townsperson), pin a scene note that everyone entering reads once on a parchment (/scene), play Daggerfall's own sounds and songs for the players around them (/sound, /music), and hand a letter to one player or everyone near (/handout), which you can keep in your journal. /storyteller lists them.
- New: Anyone can mark an open scene on everyone's held map with /beacon <words>: a red pennant that stands 4 hours or until /beacon close. /beacon list shows the open ones, /beacon hide <id> hides one from your map.
- New: A Roleplay tab in the Escape menu (or type /roleplay) gathers every social and roleplay feature in one place, with buttons instead of commands: your story and RP status, voice and language, gestures, checks, dice and fortunes, notes and books, scene beacons, friends, party, letters and the mailbox, and the storyteller's tools.
- New: A 3D world map. The travel key now opens the whole Iliac Bay as a small copy of the world you walk in (its real ground, trees, relief and towns), which you can tilt and turn or see flat. Switch layers on and off (roads, towns, trade links, rumours, dangerous roads, company lands, raids, festivals, the blight, your party and quests), see what is happening across the Bay in one list, and pick any place to see the road there, the days on foot, horse or ship, and the trouble on the way. Set out opens the parchment map on that place to travel; Settings > Features > 3D world map turns it off.
- New: The Royal Caravan is here. In the capitals' wagon yards you can buy a huge two-wheeled royal caravan pulled by four horses in purple and gold, with a glass dome. Park it and step inside: a room under the real sky with the Star Reader, which reads tonight's stars, lets you stargaze in the dark, and sells its upgrades (road speed and a homing star) to the owner. The owner can furnish the front and rear of the room, with five royal pieces of its own; friends can visit when the door allows it.
- New: Engine Fall, a new world event. Every two hours, at half past each even hour (UTC), a star engine falls in the wild near the players online, and a red streak crosses the sky ten minutes before it lands. Step into the star circle round the crater to fight four waves, matched to the level of the players inside, then the Orrery Heart: it rises out of reach and fires star shards from its rings, then crashes down for you to strike. Each wave cleared pays 3 Star Cinders and the Heart 10, sometimes with a rare Heart Cinder, kept on your account to spend on the Royal Caravan.

## 2026-12-01

- Fixed: In small dungeons, the rift to Sifrit's court no longer opens inside a wall or behind one where nobody can reach it. It now opens in open floor you can walk to (turning down the corridor if you face a wall), sized to fit the room.
- New: The sea serpent is back. On serpent days Sethrakul rises at sea again for crews to hunt together. It now follows the same rule as every other boss: each extra ship makes it tougher, but by less than that ship adds, so the more ships join, the sooner it falls (a pair of galleons takes about 7 to 8 minutes instead of 8 and a half, a fleet of five about 7 instead of 9). A lone ship still cannot bring it down. Its venom pools now count as the world's harm, like poison: hit caps such as Unyielding no longer cut them, but they still only take a small share of your health each second.
- Changed: Slaughterfish and other water creatures no longer count as nearby enemies while you are on land and out of their reach, so they stop blocking rest and fast travel.
- Fixed: Point-of-interest talk windows now close when you click Leave or press Escape; previously, clicking Leave reopened the conversation and Escape did nothing.
- Fixed: Invisible walls no longer block you inside mine chambers and tunnels.
- Changed: Hoper's Hold starts phase three: the Lungaris are developing their camp into an outpost. The supply meter starts again from 0 and asks for 500,000 points. The Lungaris now accept only ores and metals, wood, stone, hides, leather and cloth, and food that your character gathered or made (no Arcane Essence, reagents, gems or bought goods), and each account can give up to 10,000 points a day. You keep the points you already earned.
- New: Overland trade: buy goods at a Wagon Yard, haul them by wagon, and sell them in a city. Invest contribution points in regions to link your routes; dangerous roads can cost you crates. A loaded wagon stays where you leave it when you travel in an instant, and goods sold close to where they were bought make no profit.
- Fixed: A worn item whose power is "Cast When Held" now counts as used, so a "Health Leech: Unless used daily" (or weekly) drawback on it no longer drains your health forever.
- Fixed: The windows of the Nowhere Tavern show the starry night again; they had turned into big flat sky-blue panels on the walls.
- Changed: Unbound Will now lasts 2 seconds a level (10 seconds at level 5), so casting Free Action is worth it again; before it lasted about a minute from the start.
- Fixed: Foxfire Feint's decoy now holds foes' attention for 10 seconds, not 75.
- New: Combat abilities have a new pixel-art look for each family: short blades flick violet nicks, long blades sweep a steel-blue crescent, axes bite in ember red, blunt weapons thud out a stone shockwave, fists burst in storm grey, bows pierce in moss and gold, combinations close a rose-and-silver cross, racial abilities flare a coral rune ring, utilities rise in mint motes and capstones add a gold crown. Wind-ups gather in the family's colour, and shields, buffs, openings paid off and marks taking hold now show too. The hotbar and spellbook icons are pixel art in the same colours. Settings > Combat > Pixel ability effects turns it back to the old look.
- Fixed: A Cromwark champion now really has its champion's extra health, harder blows and speed (a Stalwart one three times the health); before, only its name and its vampiric or thorned touch changed.
- Changed: Continuous Damage spells from different casters now each run their own course on a target, so a weak one from someone else no longer blocks yours, and the kill goes to whoever's spell does it. Recasting a stronger one of your own replaces your weaker one instead of only renewing it.
- Changed: Transfer Health (Vampiric Touch and the like) now grows with spell power and potency and with an enemy caster's strength, as Damage Health does, and heals the caster only for the health the target actually had left.
- Fixed: Enemy Expansion's skeletons (and any other skeletal monster it adds) now take half damage from weapons and double from silver, as the Skeletal Warrior does; before, they took full damage under the default combat rules.
- Fixed: A Vampire Ancient revenant can now learn to shrug off silver after being hurt by it, as a Vampire revenant can, since silver hurts both double.
- Changed: Combat abilities cost much less fatigue, so a point of fatigue spent on an ability does about three quarters of what it does on plain swings (it was about a tenth): you can use them whenever they are ready. Their damage is also evened out across skill levels, so a weapon ability deals about one and a third to one and a half times what plain swings would in the same time whatever your skill (at low skill some hit up to twice as hard before), and a capstone about two and a quarter times.
- New: Combat abilities are now online. Raising a weapon skill to 25, 50, 75 and 100 teaches that weapon's abilities, two trained weapon skills teach combination abilities, every people has its own racial ability, and any weapon skill at the right rank teaches the travel and utility abilities. Find them on the Abilities page of your spellbook and put them on your hotbar. They work on every enemy, shared ones and bosses included, but never on other players or in duels. What you have learned comes from your skills each time you load, and an ability still recovering when you save or reload is still recovering afterwards.
- Changed (offline abilities preview): an ability's bonuses for striking from behind, an unaware or badly wounded enemy, a weak point, an enemy winding up, or an opening a previous ability set up now share the sneak-attack limit with the ability itself: an opened ability hit lands at most about three times a plain swing, and a capstone that already hits harder than that gains nothing more from them (One Perfect Stroke from behind on an unaware enemy with a backstab was 21 times a swing, it is now its usual 10).
- Changed: "+N Armor Rating" from the Firmament, item lines, sets and heirlooms now counts as N points of armour on each piece you wear, as the paper doll shows it: leather with +20 stops blows like Daedric plate. Before, it only made you a little harder to hit and almost never mattered. On a body part with no armour worn it still makes you a little harder to hit.
- Changed (online): Renown's extra health and the Firmament's flat "+N maximum Health" (and its +75 limit) now follow your class's health per level: a Warrior or a Barbarian gets half as much again (up to +220 from Renown 50 and +112 from the Firmament), a Knight or a Ranger about 40% more, a Thief or a Bard about a quarter less, a Mage or a Sorcerer half (+73 and +37), and a custom class by its own pick (a class with 13 health a level gets the same as before). The Firmament's "% maximum Health" line and offline play are unchanged. Tougher classes are tougher again online; mages have less health online than before.
- Changed: Online, the game that runs a monster now also checks other players' blows against the monster's resistances: a blow with a blade on a blade-turning foe, a blunt one on a stoneskinned foe, or a spell of an element the foe resists is held to what that resistance allows, judged by the weapons the server saw in the striker's hands and the spells it saw them cast. Honest blows always pass; like the other checks, it only counts until the server is told to enforce it.
- Changed: Martial paths (Blademaster, Warblade, Vanguard, Ranger, Skirmisher, Bloodletter, Cutthroat, Assassin, Shadowdancer, Juggernaut, Woodsman, Berserker, Crusader, Brawler, Strider) are retired: the weapon abilities replace them, online and offline. Their passives, signature techniques and the Weapon Technique key are gone, and the Growth tab shows arcane paths only. Nothing you earned is lost: your weapon skills stay mastered and give you their abilities, and everyone gets one more free Psijic Seal (a free character reset at Master Celarus in the Bazaar Betwixt) to choose other masteries if you want; online it is one per account (sign in with your account to receive it), offline one per character. A character who had a path is told so once.
- Changed (offline): your Spell Points now come back on their own, 8% of your maximum every five seconds, in a fight or out of one, so a pure mage can outlast a boss. A class with Inability To Regen Spell Points still gets none. Online nothing changes.
- Changed (offline abilities preview): pressing a second ability while one is under way now waits for the first to finish its recovery, instead of cutting it short. Trailblazer, Hunter's Awareness, Deepwater Training, Riverstride and Lockbreaker recover in 30 seconds and Field Antidote in 45; they had no wait before.
- Changed (offline abilities preview): recasting a shield ability no longer refills your shield. It refreshes it, a bigger shield adds only the difference, and a broken ability shield comes back only once it has run out. Speed, Strength and Endurance boosts from abilities no longer add up: the strongest one counts.
- Changed (offline abilities preview): ability damage is retuned so that, while you use it, a weapon ability deals about one and a third to one and a half times what plain swings would in the same time, and a capstone about two and a quarter times; most abilities hit softer than before, a few slow ones (Dancing Route, Falling Moon, Vault Strike, Predator's Pounce, Harebound) harder. Combinations and racial abilities now cost a third of the fatigue they did. Thrusting abilities no longer lose damage for being thrusts. Edge Ritual: standing adds its 25% to the ability's own strength instead of on top of everything, and crouching gives back at most the fatigue the ritual cost.
- Changed (offline abilities preview): a weapon's "when strikes" enchantments and similar on-hit effects fire once per ability use on each enemy, not on every hit of a multi-hit ability or every arrow of a volley. An archer's-axe opening now adds to an ability arrow's own strength instead of multiplying the whole arrow.
- Changed: Weapon techniques (Volley, Piercing Shot, Leap Strike, Whirlwind, Shadowstep, Lunge, Cleave, Headsman's Chop, Ground Slam, Skull Crack, Flying Kick, Haymaker) are retired on every weapon: combat abilities replace them. A technique line already on your weapon or Gauntlets now works by itself as a damage bonus worth what the technique gave over a fight (from about +1% for Ground Slam to +30% for a top Volley), shown on the item card; it works against enemies, not players or in duels. New loot no longer rolls technique lines.
- Changed: Turning combat abilities on no longer adds 20% to every weapon, arrow and fist hit; racial traits keep only their own guard and pace.

- Changed: A Rare piece now takes one power: either a Legendary's imprint or Item Maker enchantments, not both. A Legendary's power can be imprinted only on the kinds of piece that Legendary comes in (Nightwhisper's on daggers and short blades, not on a Dai-katana). Pieces you already have keep everything they carry.
- Changed: A weapon's own damage bonuses (its damage lines, gems, craft hardness and heirloom generations) now add up to at most double its base damage. Only a gemmed or masterwork heirloom at four or five generations notices, and it loses a few percent.
- Changed: The Ring of Namira now sends back at most half of a blow (it sent back all of it, and double against the undead), and never kills the attacker. Mehrunes' Razor no longer kills a boss, an elite or a player outright.
- Changed: A piece can now be reforged at most 31 times (there was no limit before); the Reforge says so when a piece has reached it.
- New: Item cards now say how much of thorns, life leech, spell cost, casting speed, spell damage and magicka on a kill all your worn pieces give together at most, and an unidentified piece says its hidden bonuses already work while you wear it.
- Changed: Healing and magicka potions now share a short wait: after drinking one that restores health (Healing, Heal True, Purification, or a cauldron brew with one of them), you must wait 10 seconds before the next; the same goes for magicka (Restore Power, such a brew, or a Welkynd Stone). The two waits are separate, a bottle refused by the wait is not used up, and every other potion is unchanged.
- Changed: Unyielding ("no single hit can take more than 25% of your health") now applies to hits and spells only: long falls, traps, poison and hunger, cold or sun can take more than that again. Other guards still soften them.
- Fixed: A thorned champion now hurts you for a seventh of the health your blow actually took from it, not a seventh of the whole blow, so a huge blow on a nearly dead champion can no longer kill you. Thorns that would kill you from full health leave you at 1 health, like an enemy's blow.
- Changed: Bows now take a draw. Hold the attack button to draw and let go to loose: a shot needs half a second of draw for full damage (a quick snap shot hits weaker and less often), and holding one to two seconds steadies your aim. If you turned "Draw and release bows" off, the bow draws itself and looses each arrow at full draw. Bows recover a little faster after a shot to make up for it, and land a little below a melee weapon of the same metal; range stays the archer's edge.
- Changed: Crossbows reload a little slower (2.4 times a bow's recovery instead of 2), so they hit as hard as a bow over a fight, with bigger bolts and no draw to hold.
- Fixed: An arrow's damage no longer depends on what your bow is doing when it lands: it is set when you loose it.
- Fixed: Arrows no longer fly through enemies at low frame rates.
- Fixed: Ability shots that reward aiming at the upper body now strike where you aim, so their bonus can be earned.
- Changed: Online, a thrown torch's fire damage, duration and accuracy are the same for everyone. Offline, the fire damage you can set goes up to 10 a round.

- Fixed: In a party, your blows on a monster that another player's game runs no longer go missing when several of you fight at once: the server used to drop some of them when a whole party struck together.
- Changed: Online, the game that runs a monster now checks each blow other players land on it: a blow from too far away, faster than anyone can swing, or far stronger than the striker's level allows is counted and, once the server is told to enforce it, refused or cut down. Honest blows always pass; for now it only counts.
- Changed: Party Honor's skill bonus now counts up to two teammates near you: skills learn up to twice as fast in a party (it used to grow to four and a half times with seven friends near). Skills you have already learned stay as they are.
- Changed: Party time earns at most 48 Honor a day (eight hours together). Honor you already have is untouched.
- Changed: A town raid is cleansed only by raiders that actually fell (the server now counts their bodies), so the raid can no longer be closed without the fight.
- Changed: In an Elite Gate, a heal counts toward a healer's tally only when the server saw that healer cast on you.
- New: Dodging and Agility now let enemy blows glance off you: a glancing blow does a quarter of its damage. With Dodging 100 and Agility 100 about a quarter of the blows that hit you glance in leather, more with no armour; the heavier your armour, the less you glance, and in plate you do not glance at all. You see "The blow glances off." when it happens.
- Changed: Heavy armour protects less at the top: end-game plate now stops about two thirds of a blow instead of four fifths. Leather and chain are unchanged, and mid-level plate barely changes.
- Changed: Damage reductions you take now add up to a limit. Your guards (gear and set powers, Firmament stars, paths, a shield's block, racial guards, Bulwark and every chance to evade a blow) still stack, but together they flatten out: the first 60% counts in full, more counts less and less, and at least 15% of every blow that gets past your armour still reaches you. The best-guarded tanks take noticeably more damage (about a fifth of a blow instead of almost nothing); most characters will not notice. Unyielding and Shield spells now work after this limit.
- Changed: Allies now fight beside you instead of for you. A necromancy minion, thrall, crew member, sworn revenant or summoned creature deals at most a little over half of what a typical character of your level deals, at every level. A summoned Ancient Lich used to hit more than twice as hard as its caster; a weak minion such as a zombie stays as weak as it was.
- Changed: Enemies count your companions: each ally fighting an enemy makes it as tough as half an extra player would, alone or in a party, offline too. A boss counts each ally as half a fighter.
- Changed: Enemy traits such as blade-turning, flame-proof skin and thorns now work against your allies' blows as they do against yours.
- Changed: The Sanguine Rose and the Skull of Corruption now need a free companion slot to summon, like any other companion.
- Changed: Bosses (Sifrit and the staff's event bosses) now take about two and a half to four minutes for any build. Each fighter can take only so much from a boss each second: a huge spell burst still counts in full, but it lands over the following seconds instead of at once. Stronger builds reach the limit and finish in about 2 minutes 45 seconds; weaker ones take longer, up to about 4 minutes.
- Changed: A boss fight with friends is never slower than the strongest of you alone. Sifrit's health grows with the players in her court (one and three-quarter times for two, three and a quarter times for four), and each friend counts for as much as they actually hit, so bringing a low-level friend along never makes the fight longer.
- Changed: Spells now hit Sifrit and event bosses at full strength (they used to take only half, or a tenth), and casting a spell with three copies of one effect no longer gets around the boss limits.
- Changed: Monsters now keep up with you. A monster met in a place whose level is above its own grows to that level: it has more health, hits harder, hits more often and casts stronger spells, so rats and goblins stay small fry but the creatures of a level-40 dungeon are a real fight again, not just the Liches.
- Changed: Low-level encounters no longer throw a creature far above your level at you (a Lich in a level-1 crypt, a Giant at level 3). A table slot whose creature is more than one level above the encounter gives way to a weaker creature of the same place. Dungeons from Enemy Expansion keep their own creatures.
- Changed: An enemy now swings as fast as its own level allows, not as fast as the level of whoever is hosting it, so a fight runs the same for everyone in the party.
- Changed: Elites in the wild rings and other foes with several bonuses stacked no longer reach 40 times the health and 24 times the damage: health stacks up to about 10 times and blows up to about 8 times. A wild ring alone keeps its health; ring 4 hits a little softer (6.5 times instead of 8).
- Fixed: When a sneak attack or backstab with a two-handed weapon is also a critical hit, the foes beside your target now take their full share of the critical through the cleave. They were taking less than from a plain critical swing.
- New: Everyone gets one free Psijic Seal for a free character reset (Firmament stars and paths included) with this combat rebalance. Online it is one per account (sign in with your account to receive it); offline one per character.
- New: If a spell you made at the Spell Maker costs more magicka now, the gold you paid to make it is given back to you the first time you load your character. Your spells all stay in your spellbook.
- Changed: Spell pierce from all your gear, stars and paths together now lowers an enemy's saving throw by at most 25 points (it could reach 55, which meant enemies almost never resisted your spells).
- Changed: Magicka you get back from hits and spells (Soul Lance, Unravel, Beguile, the Battlemage's Panoply, Arcane Conduit) now comes from one small pool that refills over time, so it tops you up but can no longer keep you casting forever. Soul Lance gives back at most a quarter of what it cost, and the Panoply refunds once per spell, on your first hit after it.
- Changed: Magicka from a kill (Wellspring, Soul Siphon, Firmament stars, Death's Due, Soul Well, the Wyrd harvest) adds up to at most 15% of your magicka per kill.
- Changed: Online, the "Inability To Regen Spell Points" disadvantage no longer gives class points when you make a class, because resting restores magicka online anyway.
- Changed: Spells you make at the Spell Maker now cost magicka (and gold) for what they do at your current level: the "per level" part of a spell is priced at the level you cast it, so the same spell costs more as you level. Spells you already made keep working at their new price.
- Changed: Putting the same effect in a spell two or three times still works, but each copy counts half as much as the one before (three copies hit about 1.75 times as hard as one) and is priced the same way. Damage and healing over time now cost what they deal over their whole duration.
- Changed: Spell cost cuts from gear and Firmament stars together take at most half off a spell, and no spell costs less than 5 magicka after them. Skill past 100 makes your spells stronger, not cheaper: a spell costs what it costs at 100. Spell power, school mastery past 100 and cost cuts now flatten out together the way weapon bonuses do.
- Changed: Skills past 100 now grow more slowly when gear pushes them high: everything up to 140 (the most you can earn) counts in full, more counts less and less, and no skill goes past 200. This replaces the flat +40 limit on skill bonuses from gear; a single +15 piece on a maxed skill now adds +12.
- Changed: Dodging above 100 still makes you harder to hit, but more slowly, and it can no longer make a boss or elite miss more than half its blows. Talking a creature down with a language skill now works at most 65% of the time.
- Changed: New characters miss less: a weapon skill below 50 now gets a small bonus to hit (+6 at skill 30), so your first fights are less of a coin toss. Enemies do not get it.
- Changed: Beast form now grows with your level: +6 to Strength, Agility, Endurance and Speed and to the beast skills at level 1, +12 at level 30 and +15 at level 45, instead of +40 and +30 from the first day. A low-level werewolf no longer out-hits a fighter several times over.
- Changed: Hand-to-Hand above 100 still makes your fists hit harder, but more slowly: up to about +30% at 130 and never more than +40%, the same reward weapons get from their skills past 100.
- Changed: Critical hits now land at most 60% of the time, and every point of Luck now moves your chance a little (it used to change only every 25 points). A critical still doubles the hit at Critical Strike 100; above that it grows more slowly and never passes 2.8 times. A critical on a sneak attack or backstab adds into the same bonus pool instead of multiplying it.
- Changed: Damage bonuses from gear, sigils, sets, Firmament stars, weapon mastery and martial paths now add together and then flatten out: the first +60% counts in full, more counts less and less, and all of them together stay under twice your normal hit. Endgame characters will hit noticeably softer; everyone else barely changes.
- Changed: Backstabs, sneak attacks and the bonuses against unaware foes still add into one pool, but the pool now flattens out towards three times the normal hit instead of stopping at four. A sneak attack still doubles the hit; a backstab now deals two and a half times the hit instead of three.
- Changed: Resistance from gear, sets and powers no longer makes you immune to an element or to magic. It now counts up to 45 per element, and the best it gives is a 95% saving throw. Only a race or class that is immune stays immune. Stacked Elemental Resistance spells and items now stop at 95% too.
- Changed: Disintegrate no longer works on bosses, elites, champions, raid leaders, Hunter's Mark targets or anything above your level: "That won't work."
- Changed: Paralyze holds an elite, champion or raid leader for at most 10 seconds, and casting it again on anyone already held no longer restarts the hold.
- Fixed: A Cast When Used item's spell that lands on you no longer refills your magicka through Spell Absorption. It hits you as cast.
- Changed: Enemy spellcasters now pay for their spells with their own skill, not yours. How often an enemy can cast no longer depends on your Destruction: strong casters cast cheaply against everyone, weak ones (such as Imps) less often.
- Fixed: Offline, Mercantile or Personality above 100 no longer drops shop prices to nothing (or below). Prices stop improving at 100, as online.
- Fixed: Offline, a school skill above 110 no longer makes a mixed spell cheap by cancelling its other effects' cost. That effect costs nothing; the others cost what they should.
- Fixed: A Royal Ballista bolt no longer hits the foe it strikes a second time with its burst, its burst no longer reaches foes behind a wall, and it hits at most three foes around it. A ballista no longer takes a weapon technique.
- Fixed: The guard that leaves you on 1 health when a killing blow lands at full health now works once a minute. It no longer saves you from every big hit as long as you heal back to full between them.
- Fixed: Dying now ends the spell shields, Fortify, Regenerate and resistance spells you had on. Worn enchantments, meals and tavern rounds stay.
- Fixed: Saving and loading no longer makes the one-shot guard or a vampire's Disciplines ready again early: their wait carries over.
- Fixed: Loading a save no longer makes every weapon technique ready at once: each keeps the wait it had when you saved.
- Changed: A two-handed weapon's cleave now spills once per swing. Foes your swing already hit no longer take the cleave as well, each foe it reaches takes its share through its own armour, and a sneak attack or backstab boosts only the foe you caught off guard. Swinging into a tight pack deals less than before; a lone foe beside your target can take more if it wears lighter armour.
- Changed: Sneak attacks and backstabs no longer stack on one blow. A backstab triples the hit and a sneak attack doubles it, but never both; short blades, Silent Death, Cheap Shot, Nocturnal's set and Firmament's bonuses against unaware foes now add together, and the whole bonus tops out at four times the normal hit. Arrows with weapon abilities now get the sneak attack too, and the number shown on a hit is the damage that lands.
- Fixed: Very high Endurance, Strength and Willpower (as the Mace of Molag Bal's stolen Strength gives) no longer make armour take negative damage; the stats' own protection now tops out at 20%. Very high Luck no longer swings critical hits between always and never.
- Fixed: Crafted armour hardened past a certain point (Daedric +3% and up, Orcish +16% and up) protected nothing at all. Every hardened piece now protects at least as well as the plain piece, and more the harder it is.
- Fixed: Silver weapons now deal double damage to Vampire Ancients, as they do to Vampires.
- Fixed: Barbarians, Acrobats and Rangers no longer take the Skeletal Warrior's and the werecreatures' damage rules: weapons are no longer halved against Barbarians, and silver no longer doubles against Acrobats and Rangers.
- Fixed: A disarmed class enemy now punches for real damage instead of none.
- Fixed: The Strengthens Armor enchantment made you easier to hit instead of harder. It now protects you as it should.
- Fixed: The Mace of Molag Bal now gives you only the Strength it really drains, and at most 30 Strength in all. Before, a long fight could push Strength into the hundreds.
- Changed: Skill bonuses from gear, enchantments, Firmament stars, heirlooms and sets now top out at +40 for each skill. The character sheet shows a skill's permanent value and, above 100, the value fights actually use.
- Fixed: Very high Speed no longer removes the pause between bow, crossbow and ballista shots; it now stops shortening at a third of a second.
- Fixed: Saving and loading no longer makes Divine Grace, the Ghost-King's Vigil, Haste, the set powers (such as Unbroken, Iron Hide and The Hour Turns) or Stand Firm ready again early: each keeps the wait it had when you saved.
- Fixed: Dusk Tokens, Nyx's and the Sentinel envoy's gear, Hoper's Hold imprints, necromancy corpses and Vials of Vitae no longer put a hold on your trades. A hold they caused lifts at your next save.
- Fixed: Tempering a crafted piece no longer loses its craft bonuses to condition and weight, and a crafted piece bought on the market keeps its craft bonuses and its look.
- Changed: The Item Maker no longer sells Vampiric Effect "when strikes". Weapons that already have it keep it, but each hit now heals you 10% of the damage instead of all of it, and never heals you from a hit on another player. "At range" is unchanged.
- Changed: The Item Maker no longer puts the same enchantment on an item twice, such as a second Repairs Objects, or a soul's Enhances Skill on top of the same skill you chose. Items that already have a copy keep it, but it now counts once.
- Changed: The Item Maker side effect Health Leech "whenever used" can now go only on a weapon or on an item that casts a spell when used, where it actually costs you health. Items that already have it keep it.
- Fixed: The Item Maker side effect Weakens Armor now makes the wearer easier to hit, as in Daggerfall, and Bad Reactions From no longer makes the wearer harder to hit; it still lowers the wearer's own chance to hit when those creatures are near.
- Fixed: Extra Spell Points "near" undead, Daedra, humanoids or animals no longer counts your own minions, summons and allies, or foes you have spared, and neither does Bad Reactions From.
- Fixed: Online, a strike spell another player lands on an enemy you run is now held to what the spellmaker can make and to the hit's damage limit. A Disintegrate from another player now counts as a heavy blow, not an instant kill, so it no longer deletes titanhearts or chips at Sifrit.
- Fixed: A spell another player casts on you (a heal, a shield, a fortify) is now held to what the spellmaker can make.
- Fixed: In duels, wild zones and sieges, crossbow bolts and Royal Ballista shots now deal damage to other players. Before, the referee counted every one as 0.
- Fixed: In Sifrit's court, a group now takes about as long to beat her as one player does. Before, groups were slowed twice over for ordinary blows, and big spells beat her several times faster than alone. Her per-hit cap no longer grows with the group, and spells take half, as they do outside her court.
- Fixed: A spell with several damage effects no longer gets around a boss's per-hit limit. Sifrit and event bosses now cap a whole spell once, not each effect, so multi-effect spells no longer kill them two to three times faster.
- Changed: Enemies no longer swing faster once your character is past level 30. Before, a fast monster attacked up to 70% more often at level 45 than at level 30.
- Changed: Elite enemies and event bosses can no longer be talked down with a language skill or calmed with Pacify or Charm spells. They fight until beaten.
- Changed: With Enemy Expansion on, low-level characters no longer meet level 15-22 monsters (Ancient Liches, Daedra Lords, Ancient Vampires) in random encounters. Below encounter level 15, a monster far above your level is swapped for a weaker one from the same table, until the full enemy rework.
- Fixed: Found crossbows can be salvaged for components and crafting experience, and so can Dwarven, Orcish and Daedric staves and bows.
- Fixed: On a farm, the wheat bundles you clear while working the field no longer leave invisible posts that stop you walking.
- Added: Hoper's Hold has a star on the world map and on the overworld, like the special places around Cromwark.
- Added: Ilvaso, a Lungaris ferry captain at Hoper's Hold, sails you back to the mainland, like the ship captains on the docks.
- Changed: Theja and Nareli have moved to new spots at Hoper's Hold.
## 2026-11-30

- Added: A Sharp choice for the World Texture Filter. Textures near you keep crisp square pixels, and distant walls, roofs and ground stay clear without shimmering as you move. Point stays the default.
- Added: With the Sharp World Texture Filter in Retro Rendering Mode, textures near you are as crisp as with Point. A new Retro Mip Bias setting under Retro look makes distant textures clearer when Retro Mip Maps is on. It starts at -0.75, as in Daggerfall Unity.

## 2026-11-29

- Added: A second Lungaris stands by Theja at Hoper's Hold: Nareli, the camp warden. She asks the players what the camp should develop next: fishing, weapons or transport. Each account has one vote, and it cannot be changed.
- Added: Hoper's Hold has a second phase. Once the first supply drive is full, the Lungaris ask for 500,000 more supply points to raise their storehouse, and Theja's window shows the new meter.
- Changed: Nyx has left her camp for good and now keeps the bar of every town's magical tavern. Press N in the keeper's menu to open her wares; the camp, its tents and its map mark are gone.
- Changed: Cleansing an elite dungeon now pays 5 Imperial Argents instead of 50 Dusk Tokens, and the dungeons appear far more slowly: one or two every six hours, at most sixteen at a time.
- Changed: The Notices of the Realm now tell of Sentinel's warriors and their envoy in place of the Purple Haze over Cromwark.
- Fixed: Under the Bilinear and Trilinear World Texture Filter, the ground no longer shows thin lines along the edge of every tile. Point, the default, is unchanged.
- Fixed: Under the Bilinear and Trilinear World Texture Filter, the weapon, the spell hands, flats and other cut-out pictures no longer have a thin dark outline. Point, the default, is unchanged.
- Fixed: Every melee hit, and every arrow shot with a weapon technique, crashed the game with an error and froze the fight. Hits land again.
- Fixed: The first town decoration shown after loading, such as a caravan rug, could appear as a plain black block in the room and the decorating panel. It now draws normally.
- Fixed: In a sandstorm, the Overworld travel view camera kept tipping down at the ground. It now holds the same view as in clear weather.
- Fixed: Sifrit's hit cap now holds whatever the attack: no single write to her health takes more than 2% of it, so no blow, from any player or any kind of attack, can take a bigger bite.
- Added: A Close interior gaps setting under Textures & looks. Turned on, the thin lines where walls, floors and ceilings meet inside buildings are filled in, and closed doors fill their frames. It is off by default, as in Daggerfall Unity.
- Added: Sifrit's fight has its own sound: a start sound when it begins, three callouts she makes through it, and a boss theme that plays over the game's music until she falls.
- Changed: the way into Sifrit's court is now a crack in reality: a jagged rift opens in the air, glowing at its edge and swirling with void, and you walk into it. The rift home in her court is a crack too.
- Changed: Sifrit's health now grows with the players in her court, so one fighter takes about as long as four, and the fight is tuned for about five minutes.
- Changed: Sifrit is now fought in her own flat round court instead of the dungeon's halls. When an elite dungeon's defenders fall, a rift opens in the hall. Step in and you stand in her court, with a rift home behind you that also carries everyone out after she falls.
- Changed: Sifrit's fight is now a scripted set of mechanics in her court: Void (a raidwide), Savage Tendrils (a big circle, then a donut or a line depending on the spell about her), Raid (a room-wide cleave with safe spots at the wall), Secret Breeze (two sets of cones), Deadly Twist (a fast, unmarked lash) and Demon Spray (marks on players). No single hit on her can take more than 2% of her health. She stands 3 metres tall, has a quarter of the health she had, calls fewer and gentler helpers, only the lighter Cromwark creatures, and her sprite no longer glows purple. She no longer melees, her raidwides hurt less, the elite-dungeon scaling no longer stacks on her court, and each of her mechanics has its own pixel effect (rune circles, mana bursts, falling stars, arcane beams). Her ultimate is still to come. Teasing Tangles (stunned and dragged to one of four circles, tethered and slowed, burned if you leave it) and Twisted Iron (a knockback blast and raidwide when she is low) are in too.
- Changed: a point of interest's map dot sits on its first model, not on the spot the whole build is anchored to.
- Changed: points of interest on the map are now a green dot with the name beside it, placed on their exact spot instead of the middle of the map square.
- Added: your melee hits throw a pixel art spark where they land, and backstabs and critical hits burst into a bigger starburst.
- Changed: the Decoy spell now shows a blue charmed wisp, ringed by drifting charm motes, standing where you aimed it.
- Added: Sifrit's attacks have pixel art effects now. Shadow tendrils lash up along Death's Lane, grasping hands claw across the Soul Lash, dark explosions burst on the Grave Ring, and each mummy she calls steps out of a spawn portal.
- Changed: Sifrit the Forbidden One hits much harder and much more often. Her lanes, cones and rings are wider and wind up faster, she throws them from across the field, runs faster, and goes for players before anything else. She calls three mummies every five seconds.
- Changed: Sifrit is a target now, not a sponge: about half the health, but spells take only half their damage off her where before they took a tenth.
- Fixed: Sifrit's hitbox matched her giant source picture, not her real size. It now fits her body.
- Changed: The World Texture Filter now also smooths the plants, rocks, and fish on the sea floor, Morrowind bodies, held items, and horses, and the meadow grass. Point, the default, keeps them as they were. Spell effects do not change.
- Changed: The World Texture Filter, Detail Level, Ground sharpness, and the Quality preset now change textures at once while you play, instead of when the world next loads.
- Fixed: The World Texture Filter setting did nothing. Bilinear and Trilinear now smooth the textures of the world, the weapon, and the spell hands, and draw the weapon and the hands 1% larger, as Daggerfall Unity does, so their smooth edges stay off the screen. Point, the default, keeps the sharp pixels.
- Fixed: The Video Texture Filter now changes videos, the Menu Texture Filter the compass of the Classic interface, and Detail Level how sharp far textures look under Bilinear and Trilinear. These settings and the World Texture Filter now show with the other settings instead of under "Saved for later".

## 2026-11-28

- Fixed: Inside buildings with Real windows on Full, thin gaps between walls, floors, and ceilings no longer show a pale line of sky; they stay dark, as in Daggerfall Unity. The windows still show the street.
- Changed: Two questline journal entries now say where to defeat Valkynaz Ruhn and list the sea cargo steps in order.

## 2026-11-27

- Changed: More windows, panels, and notices can be translated.
- Added: Envoy Valenis beside the Gothway Garden Mages Guild now opens a portal to the Bazaar Betwixt, a shared Psijic sanctum above Artaeum.
- Added: Master Celarus in the Bazaar Betwixt resets your class, attributes, and skills for a Psijic Seal and banks one prior build to restore for free. Nobody starts with a Seal; the staff can grant them.
- Fixed: In duels between players, an Imperial, Lilmothit, Lungaris or Orc was counted as an Argonian; they now count as the people they are drawn as.
- Added: A new people in character creation, the Orc. They look like Redguards and favor the warhammer and axes. In the combat beta an Orc takes 15% less physical damage with a weapon readied, runs 15% faster below half health, and has the Skullsplitter ability.
- Changed: In the combat beta, every racial edge that was 6% (the faster walking, running, sneaking, swimming and jumping, and the damage each people takes less of) is now 15%.
- Fixed: In the desktop app, "Upload or manage" under your paperdoll on the main menu showed "not found"; it now opens the skins page on the website.
- Changed: Character creation now happens in Nyx's tavern, in 3D: the camera turns from Nyx at her bar to the patrons standing by the benches, steps close to the one you choose, and comes back to her bar for your class and her ledger. On a computer that cannot open the hall, the painted tavern stands in.
- Changed (2D): Character creation now happens in Nyx's tavern. Pick your people from the patrons at her bar, choose your sex and face up close (or upload your own paperdoll), take your class from the pages on her desk, tell her your history, and sign your first and last name in her ledger.
- Changed: Updates are now numbered from 0.2, and count up from there (0.2.1, 0.2.2, ...).
- Changed: The main menu is now a tavern. The logo stands upper left on the wood rail, Online is the big door on the right with Settings, Overhauls and Tutorials under it, and Play Offline, Screenshots and About sit small along the bottom. When you are signed in, your custom paperdoll shows on the left, where you can flip through your approved skins and wear one.
- Changed: Mine drills no longer stop paying after a day's ore; there is no daily cap on what you haul.
- Fixed: Gathering and crafting no longer lock out for the rest of the hour after a long session of mining and crafting; the hourly limit on profession actions is six times higher.
- Changed: POI notices, mod credits, and many other short messages now use plainer wording.
- Changed: POI editor controls and inspector text use plainer words.
- Changed: Revenant, home decor, birthsign, growth, collection, and online text uses plainer words.
- Changed: Iliac Hand, King's Gambit, and tavern text uses plainer words.
- Changed: The launcher's rabbit now keeps the campfire company: he lights it while the launcher works, cheers as an update brings it to life, and dances beside it with the cube once you can play. On the first run he carries the cube in.
- Changed: On the website's front page the cube stands by the Play button, and the rabbit hauls the cube past the credits.
- Changed: The desktop launcher has a new look: a parchment page under a wooden shelf, with the Bunnyfall rabbit, a PLAY badge, wax seals, coins and other trinkets from the game. The rabbit and the badge come to life once you can play.
- Added: A campfire beside the rabbit in the launcher. It smoulders while the launcher checks for updates, catches as an update downloads, and burns once you can play.
- Changed: Patch notes in the launcher mark each line as Fixed or Changed, and the first-run screen that finds your Daggerfall files fits without scrolling.
- Changed: The website's front page wears the same parchment, wood and trinkets as the launcher.

## 2026-11-26

- Changed: Ship, voyage, boarding, and dock messages use clearer, more direct wording.
- Changed: Menu, pause, mod, and feature settings descriptions are clearer and more direct.
- Changed: Profession, store, crafting station, and work board messages use clearer, more direct wording.
- Fixed: Way Back and its guide line no longer give out in cave-style and twisting dungeons. The route home now trusts the steps you actually walked instead of being cut by cave walls and stair edges.
- Changed: Drills make a bit more ore (2, 3 or 5 a run by seam richness, up from 1 to 3) and the hopper holds 75. A drill haul now gets your Firmament mining yield and pays some mining XP, half what hand mining gives. A Surveyor is told which ores a mine holds as they walk in.
- Changed: Mines now hold their region's own ore in some of their deeper holes: mithril in Wayrest, ebony in Sentinel, orichalcum in Orsinium and the Wrothgarian Mountains, adamantium in Balfiera.
- Fixed: Examining a mine hole now says how much ore a drill will make there, and how far shoring has raised the rock's limit (it used to read 155 of 100). The Cartographers' desk now buys ore in packs of 25 and pays the ore's market value, so a drilled deposit is worth selling (iron 1 Argent, ebony 14).
- Fixed: Logging out inside a mine no longer drops you in the ocean in the far corner of the world. You wake at the mouth of the mine, and a character already stranded in that corner wakes at the start of the realm.
- Fixed: Mining with someone else in the same mine no longer loses your ore. A drill haul that matched another miner's is paid to both, a failed claim is asked again, and a refused vein or haul says why instead of "The account service had a problem".
- Added: A third tier for Company farm tools and soil, at 26,000 of every crop shipped. Legendary tools work a whole 3x3 block of nine beds in one click, with all nine lit up before you swing. Black earth gives 3 extra items a bed and grows crops 50% faster. Farms keep their progress and see the new upgrades at the tool rack and the compost heap.
- Ability buffs now last much longer: at least 10 magic rounds, 13 at rank 50, 16 at rank 75, and 20 for a rank 100 capstone. Racial abilities last 15 rounds, and utilities last 10 to 16 depending on rank. The Abilities page shows how long each one lasts.
- Added: Mines in the wilds. Walk into a mine mouth to enter a shared, winding cave, examine holes for ore, swing your pick at cave veins and shore weak walls with planks from your Stores. Mine too hard and the mine creaks, rumbles and collapses, putting everyone out with what they carry; it reopens an hour later.
- Added: Mine sounds. A running drill grinds at its rig, hauling ore rattles into your sack, shoring hammers home and lamps catch with a flare. Falling dust, creaking timbers and the rumble each have their own sound, the collapse comes down in a crash of rock, and a wave is heralded by a roar from the dark.
- Added: Mine kit at the Cartographers' desk (press G there): a Mining Drill, Drill Fuel, Mine Lamps and a Survey Rod, bought with gold. A drill now needs one fuel a shift, and stops if you leave the mine.
- Added: Your party can empty your drill's hopper; each crewman's haul is their own.
- Added: Mine Lamps. Hang one in a chamber to light it and keep wandering creatures out of it.
- Changed: Mine walls only show as sound or weak rock when you carry a Survey Rod.
- Changed: Cartographers' Society members earn a tenth more Survey Seals per guild rank, and each contract raises your standing with the Society.
- Added: Mine mouths you have spotted are marked on your world map.
- Added: Timber grades. A felling with every chop clean gives prime logs, which saw into an extra plank each; a felling with fewer than half clean gives knotty logs, one plank fewer each. You are told the grade when the tree falls, and a saw at the workbench uses your prime logs first and your knotty ones last.
- Added: The Cartographers' Society now takes ore contracts. Press K at a Cartographers' hall to pick one of the day's three: a big haul of one ore, delivered from your Stores, for Survey Seals. Ore you gather anywhere counts, but bought ore does not. Spend Seals on a ladder of titles (Prospector, Delver, Deepwarden, Master of the Seam) and on The Burning Stair aura.
- Added: The mine drill. Press a Minable Ore to set your drill on it: it runs for three minutes, filling its hopper far faster than a pick, but its roar brings waves much sooner and wears the rock. Press it again to haul the hopper into your Stores. You and your party can empty your drill, and a collapse buries it. Use Info on the ore to examine it as before.
- Added: Mines fight back. Mining makes noise, and enough of it draws waves of cave creatures into the chamber, bigger each time; the odd stray wanders in too. Rats, bats and spiders near the top, scorpions, orcs and spriggans further down, skeletons and the dead at the bottom.
- Changed: Tree stands now grow in groves, so a woodcutter finds several trees together instead of one at a time.
- Changed: Online account, market, customs, and housing messages use plainer words.
- Changed: A new Vampirism tutorial page explains where the Court is (the tavern door in a clan's seat city, after dark), what raises a region's heat and earns strikes, what starts a Blood Hunt, and how to pay the tithe and do penance. The feeding page now says that fighting feeds you, and that a killing blow in Steal mode sends the person to your Haven as a prisoner.
- Fixed: Anthotis vampires got no Vitae from landing blows, because beast blood feeds them nothing. A blow's mouthful now feeds them like anyone else.

## 2026-11-25

- Fixed: Enemy galleys can no longer ram the ship you booked passage on.
- Fixed: The lockpicking Auto attempt button no longer has a red warning border, and its tooltip no longer says a failed roll snaps a pick.
- New: In the Combat Preview, abilities lock onto the enemy you look at: swings turn toward it, leaps and dashes land on it, and ability arrows bend toward it.
- Changed: In the Combat Preview, leaping abilities land on their target and strike it even if it moved, some leap farther and higher, and side hops land beside the enemy.
- Changed: In the Combat Preview, each hit of a weapon or combination ability below rank 100 deals at least 30 percent more than a plain attack, even with several hits.
- New: In the Combat Preview, Wayfarer's Anchor Mark leaves a lit lantern on the ground where you set it, until you Recall or set a new mark.
- Changed: In the Combat Preview, abilities have their own weapon swings and sounds.
- Changed: In the Combat Preview, the Abilities page of the spellbook shows a searchable list beside the chosen ability's details, and one click puts it on the hotbar.
- Changed: The Spells page now shows the spell list, the spell's animation, and its details side by side, and the list and details scroll separately.
- Changed: Your weapon, shield, and torch now sway more visibly while you stand still.
- Fixed: With the grimoire look and illustrated menus on, the spellbook now plays its opening and closing sounds.
- New: Vampires now have a short Vampirism tutorial, from the first bite to the Clan Gift. Each page appears once when relevant, and you can reread it under Menu > Tutorials.
- Changed: Vitae now drains 12 a game day instead of 30. Resting, loitering, and fast travel drain it at a quarter rate and never take you below Hungry.
- Changed: A rest, a loiter, or a fast travel trip now costs your thralls one day of upkeep at most, and unpaid thralls lose less loyalty each day.
- Changed: The Kiss now works on whatever Vitae you have left, so a Starving vampire can still feed quietly, though the Beast may slip.
- Changed: Garlythi now get 3/5 of the Vitae from Worker blood, Beast blood, and blood under 35% quality, instead of 2/5.
- Changed: A Thrafey who drains someone dry now gets half the usual Vitae instead of a quarter.
- Changed: Vampires now see the blood type and quality of the person they point at, such as "Noble blood, good (72%)", under the name. The Blood Sight card names it too.
- Changed: After a bite, directions to the Courts stay in a box until closed, and the Elder's summons shows where to meet. Quest notices last 12 seconds, not 7.
- Changed: Blows that draw blood from an enemy now give most vampires 4 Vitae instead of 2, and enough of them can fill a Starving vampire completely.
- Changed: Prisoners, thralls, and enthralling are now labeled as a work in progress in the Haven, the feeding choices, and the tutorial.
- Fixed: The hotbar, chat, buffs, and trackers no longer draw over the vampire's burial cutscene or any other full-screen video.
- Fixed: Backing out of a feeding no longer uses up that person or sleeper for the day, and each sleeper in a house now counts separately.
- Fixed: Reloading a game no longer lets a vampire feed on the same person twice in one day.
- Changed: You can now throw the Grappling Hook from your pack with its own key (Numpad1 by default) or a touch button, with your weapon and shield still in hand. A hook you were holding goes back to your pack.
- Fixed: The Essence reforge lists (and the Reforge window's replacement list) now scroll inside the window, so every replacement bonus can be reached on every line. They were cut off in the desktop app.
- Fixed: Logging in no longer fails to load active quests with "this is expected if quest mod removed". The quest list was read before the game had loaded its people, so quests naming a person could not load. The game now waits for that, and a quest that still cannot load is set aside with its progress kept, and tried again at the next login.
- Changed: Vampires have a short Vampirism tutorial, from the first bite to the Clan Gift. It pops once as each part matters, and you can read it again under Menu > Tutorials.
- Changed: Vitae drains more slowly (a day's play costs 12, not 30). Carriage trips, loitering and other long jumps drain it at a quarter rate and never leave you Starving, and a trip costs your thralls one day of upkeep at most, so they no longer break away from travel alone. Unpaid thralls lose a bit less loyalty a day.
- Changed: The Kiss now works on whatever Vitae you have left, so a Starving vampire can still feed quietly (the Beast may slip). Garlythi get at least half of any feed, and 3/5 from poor blood instead of 2/5.
- Changed: Pointing at someone now shows their blood type and quality, such as "Noble blood, rich (72%)", under their name, for vampires, including townsfolk altered by mods. The Blood Sight card names the quality too.
- Changed: The word on where a bite victim goes to be claimed by a bloodline now stays in a box until you close it, the Elder's letter now says where to meet them in a box, and quest notices stay up for 12 seconds instead of 7.
- Changed: Landing blows on foes now give 4 Vitae and can pull a Starving vampire back up, instead of stopping just under Hungry.
- Changed: Prisoners, thralls and enthralling are now labeled as a work in progress in the Haven, the feeding choices and the tutorial.
- Fixed: The hotbar, chat, buffs and trackers no longer draw over the vampire's burial cutscene or any other full-screen video.
- Fixed: A Kiss you could not afford, or a feeding you backed out of, no longer counts as a feeding and blocks drinking from that person or sleeper later. Each sleeper is tracked on their own, and a bed tells you how many more sleep in the house.
- Changed: The Grappling Hook is now a tool, not a weapon. Keep one in your pack and press its own key (Numpad1 by default, rebindable in Controls under Combat, and a touch button) to throw it. Any character can use it, whatever their class or weapon skills, and it no longer takes your weapon hand or shield. Range, rest time and the pull are the same. A hook you were holding goes back to your pack.
- Abilities now aim for you a little: they lock onto the enemy you are looking at, so swings turn toward it, leaps and dashes land on it, and ability arrows bend toward it.
- Leaping abilities now land on their target and strike it even if it moved. Falling Moon, Vault Strike, Harebound, Predator's Pounce and Judgement Bastion leap farther and higher, and Vaulting Riposte, Untouchable Waltz and Chain Flicker hop to the enemy's side.
- Every hit of a normal weapon or combination ability now deals clearly more than a plain attack, including abilities with several hits.
- Wayfarer's Anchor Mark leaves a lit lantern on the ground where you set it, until Recall takes you back.
- Abilities have their own weapon swings and new sounds.
- The spellbook's Abilities page is now a book: a searchable list on the left and the chosen ability on the right, with its cost, recovery and damage, and one click to put it on the hotbar.
- The Spells page now shows the spell list, the spell's animation and its details side by side, and the list scrolls on its own.
- Standing still, your weapon now breathes a little more visibly.

## 2026-11-24

- New: The main owner of a house can add their other characters as co-owners at its door. If the main owner is deleted, the first co-owner with room for another house takes over, or deletion is refused if none has room.
- New: Transferring a house now asks for a character name instead of an account name, and lists the matches when several share it. Naming one of your own characters makes it the main owner at once, and the old main owner becomes a co-owner.
- Fixed: Spells that dispel undead or daedra now work inside buildings.
- Fixed: Damage ranges on the Combat Stats page are now rounded to at most two decimal places instead of showing long decimal tails.
- Fixed: Gravity Well now pulls enemies on a ship's deck.
- Fixed: Online standing messages now name every guild whose standing changed, and count Bunnyfall guilds such as the Bards' College as yours.
- Fixed: Bench crafts with swapped parts, such as Lodestone as flux, now use your bag or pack instead of saying "Your Stores do not hold that many".
- Fixed: The Company window's list of what each rank may do now shows that only the Captain and the Officers buy farms and animals and order workshops and improvements.
- Fixed: The estate ledger on a farm now says which day the drover comes with animals for sale, or that he is there today.
- Fixed: Company members below Officer can now ship the week's farm orders, instead of getting a message that a friend changed the bed.
- Fixed: Buying a farm animal or ordering a workshop without enough Company gold now says the treasury is short, instead of saying a friend changed the bed.
- Fixed: The Overworld now causes fewer brief stutters while stopped on slower computers.
- Fixed: Starting a game no longer downloads about 2 MB of unused model files, so the first load after an update is faster.
- Fixed: Boulders that rested on rocks cleared off a road no longer float in the air, such as outside the east gate of Knightsmore.
- Fixed: Rock outcrops now have a solid underside, so you can no longer see the sky through them or walk inside them and get stuck.
- Fixed: The Camps page in Holdings now has Pack up, so a camp left behind can be packed up from anywhere.
- Fixed: Packing up a tent now removes its camp from the Camps page at once, even if you cast Recall, mount, go indoors, or leave the game right after.
- Fixed: When decorating a yard, home, or caravan, Place now says how much more gold you need once your unconfirmed pieces use it up.
- Fixed: Decorating a camp no longer asks for gold or says a piece has left your pack, and a full camp is no longer called your yard.
- Fixed: Placing a fifth tent or fire now asks first when it would pack up your oldest camp and its decorations.
- Fixed: Camps and their decorations are no longer deleted when you load a save made before the tent was pitched.
- The combat playtest adds weapon, combination, racial, and utility abilities, with a dedicated Spellbook tab and weapon-following hotbar bindings.
- Dwarven firearms and Dwemer Pellets have been removed. Existing copies and their hotbar entries are cleared when a character loads.

## 2026-11-23

- Fixed: Spells still in flight when you leave a building no longer keep flying outside.
- Fixed: Switching to another window while drawing a bow or aiming a ship's guns now lowers them instead of firing.
- Fixed: Head bob and hit recoil no longer flip the view upside down at steep look angles.

## 2026-11-22

- Fixed: The desktop app no longer shows a black game window before the game appears.
- Fixed: With the Enhanced skin in browsers that compile shaders in parallel, entering the world pauses less while the game prepares its lighting, shadow, sky, and cloud graphics.
- Fixed: Loading into the world is faster and continues while the game is in a background browser tab.
- Fixed: Continue, Load Game, and Play on the Online page no longer load the area around Privateer's Hold before the place you saved in.
- Fixed: Online characters load faster and no longer hang on the loading screen when the account service stops answering. If joining a character gets no answer after 30 seconds, you return to the menu and the Online page explains why.
- Fixed: After you start or load a game from the menu, the loading screen stays up until the world appears, even with Loading screens Off or the Classic skin.
- Fixed: Buttons inside the chat drawer's Party and Friends lists now work when clicked.

## 2026-11-21

- Fixed: Revenants near the reach of Cromwark no longer make lairs in its sealed dungeons, and an existing lair there moves to the nearest open dungeon in range.
- Fixed: Sealed dungeons in the reach of Cromwark now open for players holding a bounty that sends them there.
- Fixed: Quests no longer send players to boarded-up buildings in Cromwark's ruined towns, and players on a quest that already targets one can now go inside.
- Fixed: Smiths, furniture stores, and clothiers in Cromwark's ruined towns no longer offer their forge, workbench, or loom.
- Fixed: Apart from player homes, open buildings in Cromwark's ruined towns now hold little or nothing, taking items or forcing a door is not a crime, and no guards spawn.
- The chat now has its own font and text size from 85% to 150%, set in Settings > Chat or with the A- and A+ buttons in its top bar. The chat's own window uses them too, and it now shows the game text font by default instead of the pixel font.
- On a computer, the chat box now resizes from its right and bottom edges as well as its corner, and Settings > Chat has Small, Medium, and Large sizes. A new Reset chat size button in Settings resets the chat to its usual size and place.
- On a computer, the chat can now be moved by the empty part of its top bar as well as its handle. Making the window smaller pulls the chat back on screen, and it returns to its place when the window grows.
- The chat's own window now opens at the size and place it had when it was last closed.
- The list of players online, Friends, and Party have moved into a drawer beside the chat, closed until the Social button opens it. Letters is now a chat tab, and on a computer the drawer's border can be dragged to resize it.
- Fixed: Bring here and Lay up now work online at Eltheric Ocean port isles, and clicking a disabled button in Your fleet shows why it is unavailable. Canceling ship placement also no longer blocks Bring here.
- The Grappling Hook can now be equipped, from the inventory and from the hotbar. It could not be held at all before.

## 2026-11-20

- Every Company member can now ship the week's orders at the factor's wagon and the workshop order, not just the Captain and Officers. Buying improvements, animals and workshops is still for them.
- New weapon: the Royal Ballista, an even heavier crossbow. Its bolt flies in a high arc and bursts where it lands, hurting every hostile foe around the spot (calm townsfolk, guards who are not after you and your companions are spared). While you hold the button to aim, a dotted arc shows the bolt's path and a ring shows where it will burst. It shakes the screen when fired, slows you down while drawn, uses arrows and Archery, and is slow to reload. Good Weapon Smiths sometimes sell one, and deep dungeon piles rarely hold one. Other players see its bolts arc too.
- New tool: the Grappling Hook. Ready it like a weapon and click to throw it where you look (up to about 30 m). If it catches a wall, a ledge or the ground, you are pulled there: onto the top of a low wall or ledge, or hanging against a high wall. The pull never causes falling damage, and Jump lets go. It needs 6 seconds to coil after a catch (1.5 after a miss), shown as a ring around the crosshair. General Stores and Pawn Shops sell it, and dungeon piles sometimes hold one.
- The estate ledger on a farm now opens one page with everything at once (your farm work, this week's orders, what has shipped, what each improvement still needs, your animals and workshops), instead of one line a click. Esc closes it.
- Shipping crops is easier to find: the factor's wagon now says on hover how to ship the week's orders, and the order post says the same. The ledger lists the shipping steps.
- A new workshop for farms: the apiary, bee boxes among roses that make honey on their own, so the brewery can make mead from your own farm.
- The loom and the press now work in the desert: the loom weaves linen from desert root or grain straw, and the press makes oil from desert root or grain. Sunflower oil is now called Pressed Oil.
- A player can now station up to four sworn beasts across the Company's farms (it was two).
- Fixed a crash on farms: harvesting any of the new crops (corn, cabbage, tomatoes, sunflowers, berries, desert root, flax, gourds, grapes) crashed the game when its sacks were drawn. Every crop now has a sack.
- The chat has a new look: tidier tabs, small icon buttons in its top bar (pop out, hide, close), quieter grey system lines, small times in their own column, and a compact message row. The text stays the same size when you resize the chat: a bigger chat shows more lines instead of bigger letters.
- Chat scrolling is smoother: it stays on the newest line while you are at the bottom, it no longer jumps while you read older lines, and a "new messages ↓" pill takes you back down. The scrollbar is slim.
- Clicking a name in the chat or in the player list opens a small menu instead of a long stack of buttons: Whisper, Add friend, Invite to party and Follow first. Staff tools and the report reasons are each tucked under one entry.
- The chat can pop out into its own window with the ⧉ button in its top bar. It stays live there: you can read and send as normal. Close that window, or press ⇲ in it, to bring the chat back into the game.
- Weeberfall townsfolk with orc-style names (Orsinium's orcs and a few others) now have names. They showed none, so their plaques were empty and a tavern shift's customers went unnamed.
- Gestures have more to see and hear: a plate over the speaker's head says what they did ("Bran hugs Ann."), hearts orbit hugs and kisses, high fives and cheers burst into sparks, waves and bows sweep, and a soft glow blooms on each body. When a gesture is yours or aimed at you, the plate shows high on the screen and its edge glows. A chime answers warm gestures, a click the brisk ones.
- The emote wheel is dressed like the game's own wheels: stone and brass in Enhanced, dark wood and gold in Classic, with softened pictures that light up under the mouse and each slot's number key shown.
- Hugs, pats, kisses and the other gestures no longer ask first: they are just said on Local. /accept, /decline, /untouch and /touchlist are gone.
- Paperdoll Enhanced and Weeberfall each have their own section under Replacement packs. Attach the mod's download as it came (its .zip or .7z, or the .dfmod inside): no unpacking needed. Where both dress the same thing, Weeberfall's is drawn.
- Weeberfall's townsfolk: with its Flat Replacements files attached, the people in shops, temples, guilds and homes wear its art, with their own talk portraits and names. Its Dibellan Degeneracy add-on has its own switch in the Weeberfall section (off until you turn it on).
- Paperdoll Enhanced dresses female characters; male characters keep the classic paperdoll. Helmets, shields and chain greaves it has no picture for in your metal are recoloured from its own art instead of showing a low-detail classic piece, and two Formal Brassiere styles it lacks borrow a neighbouring style. Turn this off with "Fill in missing pieces" in its section.
- Vampires, the visual pass: every vampire screen is now a real window in your chosen look, stone and brass in Enhanced Plus, dark wood and gold in Classic, instead of plain message boxes. Each clan has its own crest and colour, each kind of blood its own glyph and colour.
- Blood Sight is a card: the victim's blood glyph, its kind and quality on a meter, who can see you, and each choice as an illustrated card. Feeding ends in a red flash and shows your Vitae and the Beast after.
- The Haven shows each prisoner with health and misery bars, each servant with rank, loyalty, duty and errand progress (and its kit right under it), and each enthralled townsperson with their perk. The Court shows its crest, your strikes as pips, the tithe, a Blood Hunt banner and the Masquerade as heat bars; while bitten, you see all nine bloodlines side by side.
- The Discipline wheel shows each power's glyph, its Vitae and a cooldown sweep, with the chosen one described in the middle, and casting flashes in your clan's colour. A crimson Vitae bar sits above the vitals (Enhanced Plus) or a blood vial at the left edge (Classic), and the screen's edge reddens and pulses like a heartbeat as the Beast rises.
- Choosing your bloodline: once bitten by a vampire, you no longer get the clan of the region you were bitten in. While the fever runs, go by night to any clan's Court (the back room of the taverns in its seat city) to hear what the clan offers (its land, strength, Bane and Disciplines) and ask it to claim you. The turning cannot finish until a clan has claimed you; each day a reminder says where the Courts meet. You can change your mind at another Court until the turn.
- Vampires who were already turned get one free change of clan: at another clan's Court, by night, "Swear yourself" to it. Your clan spells and Disciplines change with it; strikes with the old Court stay.
- Vampire Disciplines: an awakened vampire has five powers on one key (Numpad0 by default, change it in Controls under Magic). Tap it to cast the last one again; hold it to open a wheel, flick the mouse toward a power and let go. Each costs Vitae and has its own cooldown, none work while Starving, and the obvious ones (Beast's Fury, attacks, leaps) heat the Masquerade if townsfolk see them.
- Every vampire has Blood Heal, Beast's Fury and Mist Form, plus two of their clan's: Anthotis Blood Siphon and Arcane Ward, Garlythi Bastion and Northern Mirror, Haarvenu Blood Fire and Frost Veins, Khulari Frozen Gaze and Stalker, Lyrezi Hush and Unseen, Montalion Court Command and Exit Stage Left, Selenu Weathered Hide and Predator, Thrafey Mending Blood and Lure, Vraseth Rooftop Leap and Hunter's Sense. Aimed ones are readied: swing or cast to unleash them. Your clan's two are withheld while your own Court hunts you.
- The Masquerade: every region remembers what a vampire does there. A bite someone saw, a victim crying for the watch, a drained body, someone gone missing or a thrall breaking free raise the region's heat, which cools over a few days. A region turns Uneasy, Suspicious, then Hunted: unseen feeds may be watched after all, and witch hunters come for you outdoors at night, more of them the hotter it gets.
- The nine bloodlines now each have a strength and a Bane. For example: Garlythi prisoners never escape but poor blood barely feeds them; Khulari take captives whole but cannot give the Kiss to anyone awake; Selenu shrug off half the sun but stale blood gives them half; Thrafey keep prisoners gently but a killing feed sickens them.
- Clan Courts: each clan's Court meets by night in the back room of the taverns of its seat city (Daggerfall, Wayrest, Sentinel and the rest); look for it on the tavern door. Breaches in a clan's land earn strikes and a blood-tithe, paid in gold or Vitae. Three strikes, or a killing someone saw, and that Court declares a Blood Hunt: vampire assassins come by night, and if it is your own Court your clan withholds its strength until you ask for penance and silence the witch hunter it names.
- Your own Court also has work: hunt down a rogue vampire of a rival bloodline for gold and a strike forgiven, or take on Daggerfall's own clan quests.
- Vampire thralls: an awakened vampire has Blood Slots (more as you level) for prisoners, servants and townsfolk under your hold. Each servant and enthralled townsperson drinks a little of your Vitae every day; leave them unpaid and their loyalty runs out. A servant then leaves you, and a townsperson breaks free and talks, which hurts your name in their region.
- Capture: in Steal mode, the blow that would kill a person (a class enemy, never the watch, a quest's foe or an elite) takes them alive instead, and they step through a portal to your Haven. A townsperson can also be taken after the Kiss, at night and unseen.
- Your Haven is any home you own: its door now has "Your Haven". Prisoners have health and misery: drink from them, bleed them into a Vial of Vitae (use it from your pack), feed and tend them, let them go, or make them your servant. Their blood is stale: it keeps the Beast at bay but never reaches the best resonance. Prisoners at full misery may escape unless a servant guards the Haven.
- Servants: one can follow you as a companion (it takes a companion slot), wearing the gear you give it, as strong as its blood was good. Others guard the Haven or run errands by day: forage food for prisoners, go to market for gold, or scout fine blood for your next feed. Send a follower home from the Companions page.
- Enthralling: in Steal mode, an innkeeper, a watchman or a merchant can be enthralled where they stand. An innkeeper keeps their town's houses quiet when you feed on sleepers; a watchman hushes one witnessed bite a day in their town; a merchant sends provisions and vials of Vitae by courier.
- Vampires, awakened: a few nights after you are turned (or soon, if you are a vampire already), a letter comes from an Elder of your bloodline. Meet them after dark in a tavern of the region and they awaken the Beast in you.
- Once awakened you have Vitae, your blood, which runs down over time. As it falls the Beast rises: Sated, Thirsty, Hungry, Ravenous, Starving. Each stage changes your stats (stronger but harder to talk to when Ravenous), and a Starving vampire cannot rest. A tile on the left of the HUD shows where you stand.
- Feeding: in Steal mode, use a townsperson to feed instead of picking their pocket, or use a bed indoors to feed on whoever sleeps there. Blood Sight shows their blood (Scholar, Warrior, Rogue, Noble, Worker) and its quality, and who could see you. Choose the Kiss (costs a little Vitae, they forget you), drink and leave them, or drain them dry. Being seen is Assault, or Murder; someone left without the Kiss may call the watch.
- The blood you drink gives a gift by its kind (Scholar: mind and spells, Warrior: strength, Rogue: stealth and speed, Noble: charm, Worker: endurance, Beast: claws), stronger the better the blood, fading over a few days. Hitting monsters in a fight gives only a mouthful of Beast blood now.
- New warm gestures for roleplay: /hug, /embrace, /pat, /headpat, /kiss, /handkiss, /cuddle, /comfort, /highfive, /handshake, /fistbump, /poke, /tickle, /nuzzle, /hold, /bump, /toast and /wink. Add a name to aim one at someone ("/hug Ann"), and players nearby see it as an action line with little hearts and sparkles floating over you both. /emotes lists them all.
- Touch gestures ask first, once: when you hug, pat or kiss someone they get a question; /accept lets you do it any time from then on, /decline says no this time, /untouch <name> takes the leave back, and /touchlist shows who has it. Blocked players are never answered.
- An Emotes row on the player menu (hold the interact key on someone) opens a wheel of eight gestures: hug, pat, kiss, high five, handshake, comfort, wave and bow. Click one or press 1 to 8.
- Sentinel's warriors at the edge of the reach now have an envoy, Lord Calder Vane. Give him arms and armor (anything you carry and are not wearing) and choose a side: arm the garrison to stay, or fit it for the road home. Every gift moves a shared bar, nobody is told who gave what, and the garrison's choice at the end of the month cannot be undone. Near him the bar shows at the top of the screen, and it replaces the Purple Haze on the Notices of the Realm. In the last three days the count goes secret.
- Giving to Sentinel's envoy now pays Garrison Tokens (2 a piece) and keeps a count. Give 100 pieces and you earn the title Sentinel's Bannerbearer and the aura Sentinel's Banner, Dagon's Fire reforged in crimson and gold. The envoy also runs a shop for the tokens: Welkynd Shards, and unique gear with imprints on swords, axes, hammers, daggers, bows, crossbows, a staff, a shield and a ring.
- Sifrit the Forbidden One now stands exactly as tall as a player (she was still almost three times too tall, which made the elite dungeons feel cramped and let her clip through walls).

## 2026-11-19

- Fixed: only the Mages Guild and Fighters Guild quest givers wear the new paperdoll again; the rest of the hall keep their own look.
- Fixed: Nyx at the Nowhere Tavern (and the guild clerks) now show their own pictures; the game was looking for them in the wrong folder.
- The Nowhere Tavern: Nyx now shows her own face when you talk to her instead of a generic bartender, and the hall's red carpet and drapes are dyed a dark purple-blue.
- Fixed: harvesting a big field no longer makes the sacks by the first beds vanish. A farm now keeps up to 500 sacks lying about (it kept 64), still for fifteen minutes each.
- Elite dungeons now rise in batches: every two hours (on the even hours, UTC) three to five new dungeons become elite dungeons, instead of eight once a day. They stay until someone cleanses them, and up to 32 can stand at once; when the map is full, no new ones rise until a dungeon is cleansed. Everything else about them (the crystal, the purple glow, Sifrit, the 50 Dusk Tokens, the spreading purple zone after two days) is as before.
- The farm expansion: Company farms are now real places with a farmyard, animals, workshops, a market and much more. Everything is done on the farm itself in Farming Mode (enter at the farmhouse door) by walking up to things and clicking them; the old Progress & orders panel and the Crop button are gone.
- The farmyard: an order post with the week's orders, the factor's wagon, an estate ledger, a seed shelf, a tool rack, a well, a compost heap, a haystack, lanterns that light up at night, and a scarecrow in the field. Everyone passing by sees them.
- Take seed from the sacks on the seed shelf. The order post and the ledger tell you what the farm needs. Captains and Officers ship orders at the wagon and buy improvements at the tool rack, the well and the compost heap, each after a Y/N question. Improvements now show on the farm: more tools, a pump at the well, water channels along the rows.
- Fields look much better: ploughed furrows, soil that darkens when watered, three to six plants a bed that grow little by little and sway in the wind, and weeds on beds left dry.
- Harvests leave sacks by the bed. The crops are already in the Company Stores; carry the sacks (up to four) to the factor's wagon to load the week's cargo.
- New crops, depending on the land: corn, cabbage, tomatoes, sunflowers, berries, flax, gourds, grapes and desert root. They grow fastest in their own season. Grain, mushrooms and herbs grow as before.
- Crops now have grades: Common, Fine, Choice and Prize (up to double the harvest). Beds earn care by being sown and scythed well, weeded, and watered before they dry out; hover a bed to see where it is heading.
- Careful work (press F): sowing, weeding, scything, milking and ploughing become short games played right over the bed or animal, for better crops. Each gives its bonus a few times a day.
- Trouble on the farm: weeds, birds that peck at the crops (chase them off at the scarecrow), blight that spreads through a crop (pull the sick plants with the hoe, and change crops to keep it away), and wolves prowling the pens at night (click the pen to drive them off).
- Strains: two ripe beds of the same crop side by side can give a cross seed. The farm names it, and it can grow quicker, hardier or heavier. Up to twelve a farm.
- Livestock: a weekly drover sells cows, horses, pigs, dogs and cats. Feed them from the Company Stores, water them and muck out their pens. Content animals work: cows give milk, pigs give manure for the beds, a dog guards the crops, a cat keeps sacks waiting longer, a horse helps haul. Animals never die.
- Workshops: an officer pays to build a windmill, press, dairy churn, smokehouse, loom or brewery, which rises over real time. Turn the farm's goods into flour, butter, cheese, wine, oil, ale, mead, smoked meat and fish, and linen. A weekly product order pays the Company in gold.
- Sworn beasts on the farm: station a sworn beast revenant at a post on your farm (it frees a companion slot and never deserts there). Each kind works: wolves guard, a bear pulls the plough, boars find truffles, spiders spin silk, bats and rats help the soil, a dragonling warms a small greenhouse where any crop grows.
- Market day: every farm holds a market one day a week. Members stock the stalls from the Company Stores and anyone, from any Company or none, can come and buy. Enter your best crop or animal in the contests to win ribbons.
- Three new titles for farmers: Furrowhand, Harvestwarden and Sovereign of the Sheaf, earned with farm work (at most 400 a day). Sovereign of the Sheaf also gives the First Light aura. The ledger shows how far you have to go.
- Sifrit the Forbidden One is now a player's size, so she no longer gets stuck in walls. She has the Titanheart's toughness: no single hit can take more than a quarter of her health, so she cannot be one-shot. Disintegrate does nothing to her ("That won't work.").

## 2026-11-18

- Magical taverns: in every town with two taverns or more, one of them has turned blue, is called The Nowhere Tavern, and its door is a shimmering portal. Every portal opens the same grand tavern hall, so players from all over the map meet in one tavern, under windows full of stars, with Nyx behind the bar. Walk out and you step back into the town you came from. Shifts, drinks and Favor work there as in any tavern.
- Daily elite dungeons: every day eight dungeons become elite dungeons, each with a great purple crystal floating over it and a purple glow on the ground, seen from far off and marked on the world map and the travel map.
- Inside an elite dungeon the halls are lit purple and Cromwark's creatures hold it. Fell enough of them and Sifrit the Forbidden One rises: tougher than her usual self, with extra Grave Rings, and she calls Cromwark's creatures instead of mummies.
- Killing Sifrit cleanses the dungeon and adds 50 Dusk Tokens to the Nyx counter (once per dungeon). An elite dungeon left uncleansed for two days starts a purple corruption that spreads further every day, with tougher foes inside it, until someone cleanses it.
- The Overworld travel view now names the places you have explored: guild halls, and every shop, tavern or temple you have entered show their name over their roof, so you can find your way without waypoints. Places you have not visited stay unnamed, and they follow the Towns switch.
- Bards' Guild services, paid in Favor Tokens (Favor shop, press G): give an item a name of your own (10 Favor), write a flourish on an item (30 Favor; it is words on the item's card only and changes no stat or enchantment), or rename a home you own (25 Favor). Names are filtered like other player text.
- Hired traders now sell stacks properly: put up as many potions (or other stackable goods) as you like at a price each, the stall shows how many are on offer, and a buyer chooses how many to buy with the total shown while the rest stays on sale.
- Discord patrons in the tavern now stand as their custom paperdoll. If a Discord user who is talking in the tavern channel has linked their character and wears an approved custom paperdoll, the customer in the room is drawn as that paperdoll instead of only taking their name.
- The territory map is reworked. Company territories now lie on the land only, sharing borders with their neighbours instead of overlapping circles over the sea, and your own Company's border glows gold. Rodney's blight drifts and creeps, with a glowing front where a territory holds it. Garrison marches are curved roads with arrows streaming from town to front. Hover a territory or the blight to see whose it is.
- Tavern shifts: every drink you serve now earns a Favor Token, not just a finished shift.
- Tavern shifts are quicker: the cup goes into your hand as soon as it is full, and serving the right drink pays you on the spot. No more collecting and returning empty cups.
- Tavern shifts feel more alive: customers call out their orders, thank you or complain, and your cup pours, fills, lifts and changes hands in front of you.
- New tavern chores: customers leave empties on their tables and knock drinks over. Clear a table by gathering the cups and wiping it down, or sweep up a spill. Each chore pays a little and cheers up the room.
- Bards' College members now earn much more reputation from tavern shifts: one point for every drink served right and on time, and three more for a perfect shift with nothing left dirty.
- Click a player's name in the chat and pick Whisper: the chat field fills with the whisper command and their name, ready for your message.
- Your camps are listed under Holdings > Camps: each one's name, region, nearest town and map square, with a button to mark it on your map. Hitting the 3-camp limit now names the camps you already keep and says where to find them.

## 2026-11-17

- Fixed: Choosing a Bay waypoint or quest marker from the Eltheric Ocean no longer crashes the game.
- Fixed: Jumping in the Mages Guild spell shop showed "<effect not found>" and did nothing when cast. It now shows its effect, costs 13 spell points, and works for copies already in your spellbook too.
- Fixed: A booked ship leaving its berth is now towed clear of the quay and steers around piers instead of getting stuck on piers or the shore.
- Fixed: Travel refusals now name the nearest enemy with its distance and direction, and the Overworld marks lone enemies that block travel. Wilderness enemies that have not noticed you no longer close the Overworld.
- Fixed: Purchases in the Bards' Guild Favor Shop now go through instead of failing.
- Company farms now have costly shared tool, irrigation and soil upgrades, unlocked through crop deliveries. Bulk orders ask for 1,000, 5,000 and then 20,000 of each crop, pay Company gold and Argents, and enforce weekly limits and farm-grown milestones.
- The Bards’ Guild Favor shop now sells five Welkynd Shards for 10 Favor, and bundles of three Stamina or Restore Power potions for 5 Favor.
- Putrid food is cleared automatically, including from older saves, and matching raw and cooked meat now stack.
- Every Escape menu tab now uses the larger Growth tab window size.
- The Bards’ Favor shop now sells five Welkynd Shards for 10 Favor and three Stamina or Restore Power potions for 5 Favor.
- Putrid food disappears automatically, including old saved food. Matching raw and cooked meat now stack.
- All Escape menu tabs now use the Growth tab’s larger window size.
- All crop fields on each Company farm are now workable, with saved crops visible to nearby visitors outside Farming Mode. Shared field updates arrive about once per second. Existing beds keep their positions and crops.
- Company farm doors now offer Farming Mode: work 16 shared beds with a raised camera and your visible character, planting grain, mushrooms or herbs, watering them and harvesting into Company Stores. Watered crops grow in real time; unattended crops pause instead of dying.
- Farming uses native Daggerfall soil and vegetation textures, follows the active UI skin and theme, and replaces the ordinary hotbar with farming tools until you exit.
- Legendary Bartender now also unlocks the Heart's Fire aura (formerly Beaconlight), including for players who already own the title.

## 2026-11-16

- Tavern shifts now have three clickable bottle points for pouring doses, a cup progress display, and an illustrated, paged innkeeper's recipe book.
- Captains and Officers can now dismiss soldiers from the Company's Garrison page, with no gold returned. If too few soldiers remain for their orders, soldiers are recalled from the front first, then from patrol routes.
- Fixed: The Great Cannon map mark is now gold, so it no longer looks like the orange Sentinel's warriors mark. An existing orange cannon mark also turns gold.
- Fixed: Farms inside your Company's territory or Charter are no longer lost when a member's game wrongly decides they are out of reach.
- Fixed: On the Stone look, gray labels in the Social and Company windows are now lighter and easier to read.
- Fixed: Open game tabs now say when a new version of the game is out, so you know to save and reload.
- Fixed: In Bunnyfall Grimoire, the Company window no longer shows dark text on its dark background.
- Fixed: The desktop app now says in chat when a new version of the game is out.
- Fixed: Holy Word now dispels the undead in its area, and Banish Daedra now dispels the daedra it touches.
- Fixed: At some town gates, such as Chesterwark's west gate, the carriage and its driver no longer appear wedged against or inside a building.

## 2026-11-14

- The Company Overview now has a Territory section explaining the weekly shrink at each Turning and the Renown XP needed to keep its start-of-week size.
- Fixed: Entering a building or dungeon for the first time is faster because its art sets now load in parallel.
- Fixed: A stuck Shift key is now released on the next key press or click, so a ship under oars turns instead of sliding sideways.
- Fixed: Your Company no longer loses all its farms when you open the map or a farmhouse door before opening the Company tab.
- Fixed: Disenchanting now gives Enchanting experience even when your Stores cannot hold all the Arcane Essence (anything past 5,000 is lost). The Stores note now says to sell Essence at a Merchants' League hall.
- The Dialogues tab in the in-game POI editor now has a Map view that shows the conversation as a flowchart beside the selected line. Every answer also has a button to create and link a new line.
- Fixed: A party member who fails a quest no longer gets the choice of reward gear when another member completes it.
- Fixed: The sea at night is no longer black. It now reflects the night sky and sunset, shows a path of moonlight, and catches the light of quay lamps and ship lanterns.
- The game loads faster, especially on slow connections, because textures now download in parallel instead of one set at a time or twice.
- The initial game download is much smaller, so a first visit starts sooner.
- Shops and houses start loading while their greeting is open, revisited rooms open faster, and entering a dungeon takes less time.
- Startup is faster because ground snow history is saved between sessions instead of recalculated from scratch.
- Returning to nearby towns and opening the travel or handheld map are now faster.
- Leaving a ship's cabin no longer causes a brief stall.
- Fixed: Weapon, shield, face, and item graphics that fail to download now retry automatically instead of staying missing until you reload.
- Fixed: A failed fast travel or teleport no longer leaves the screen black, and the professions buttons no longer stay disabled after a network error.
- Return visits load faster because your browser now caches game files and art.
- Fixed: Removing an effect in the item enchanter no longer removes matching effects from a bound soul.
- Fixed: The desktop launcher now shows release patch notes again, and updates that finish downloading after a temporary stall install before play instead of staying on "Could not download".
- Fixed: Sailing no longer hiccups each time your guns finish reloading or a shot hits your ship or your target.
- Fixed: The pack now shows your custom paperdoll the first time you open it, instead of your ordinary doll.
- Fixed: Skeleton, zombie, and atronach revenants no longer yip, whine, snarl, or howl.
- Fixed: While a town loads, such as right after a fast travel, the carriage horses and other nearby town animals no longer repeat their sounds in quick succession.
- Fixed: Shops, bookshelves, and loot no longer offer books whose pages are missing from the game files.
- Fixed: Raiders attacking a walled town no longer get stuck in its gatehouses. They camp outside and march in through a gate, which stays open during the raid, even at night.
- Fixed: The Stores page now lists materials bought at a shop counter and says that they can't go into your Stores but crafting stations can still use them.
- Fixed: Featherweight now lets you pick up, buy, and trade for more, and the Enhanced inventory and both trade windows show the lighter load.
- Fixed: In homes in the new town layouts (Beautiful Cities and Beautiful Villages), all furniture and framed paintings can now be taken out while decorating.
- Fixed: The decorator's Built in tab now removes a cupboard, chest, or shelf that holds things, and puts what it holds in your pack.
- The game does less work each frame in towns, dungeons, and at sea, including enemy pathfinding, which helps slower computers.
- The settings menu responds faster when you pick an option.
- Enemies now check whether they can see or hear you sixteen times a second, so they may notice you (or lose sight of you) a moment later.
- Fixed: Keys and mouse buttons are released when the game window loses focus, so you no longer keep walking or swinging after switching windows.
- Fixed: Auras and the duel wall no longer risk broken pixels on some graphics cards.
- Fixed: Crafts no longer stop gaining experience once two others pass level 50. Outside your Focus, Smithing, Building, Outfitting, and Enchanting earn half experience from level 50, and you are told when one gets there.
- Fixed: In the POI editor's DM tools, editing a dialogue, event, trade, or other entry no longer scrolls the panel back to the top.
- Fixed: A POI event that opens a trade while a talk is open, such as one run by a dialogue answer, now shows the trade.
- Fixed: In the POI editor and DM tools, color pickers and dropdowns actually open up.
- Fixed: In the POI editor, Place and Paste with nothing selected now go to the last selected POI instead of making a new POI or asking you to select one.
- Fixed: In the POI editor, a paste into the same POI now rezzes in the same position as the original.
- Fixed: A new character no longer gets two copies of the main quest, and a save that already has two copies now loads with one.
- Fixed: The zone warning no longer flickers, and it no longer fills the journal's Messages with copies of itself.
- Fixed: The Giant tag on the Overworld no longer flickers, and the giant stays in the world until you move well away from it.
- Fixed: A POI event limited by a shared count, such as a prize for the first ten visitors, no longer lets two players through at the same moment.
- Fixed: Online, a POI event that adds to a saved number no longer counts the addition twice in your game.
- Fixed: Masterwright now lets you upgrade Daedric pieces to Masterwork; without it, the Upgrade tab says so instead of offering the step.
- Fixed: Escape now closes the Bench and Provisioning window, and each list scrolls on its own, so the Craft and Cook buttons stay in view. Closing the window during The Simmer no longer cooks the dish anyway, the ingredient search keeps the cursor, and pot dishes now show when they spoil.
- Fixed: Meteor, Wall of Earth, and Decoy now land where the crosshair points, even on open ground and in third person. Wall of Earth rises as a mound, Meteor falls as a rock wrapped in its element and leaves a crater, and other players see both and bump into the wall.
- Fixed: Gravity Well no longer freezes enemies in their hit animation. They keep fighting while it pulls them toward its center, about as fast as they walk, and it no longer pulls your allies.
- Fixed: You can now do the daily chore at your Company's farm from its farmhouse door.
- The map now shows garrisons on the march: a dashed arrow in the Company's colours runs from its town straight to the point on Rodney's blight edge where its soldiers push, thicker the more soldiers march.

## 2026-11-13

- Fixed: The in-game POI editor now says when a waypoint, a delay, or an encounter starts an event that takes items or gold, since the player is asked for them wherever they are.
- Fixed: The in-game POI editor no longer offers the Materials Bag or a boat's parts or deed as items a POI takes, since no player can hand them over.
- Fixed: The in-game POI editor's Sandbox can now play a visitor who cancels every hand-over.
- Fixed: A POI trade or event that takes items or gold now asks before it takes anything, and takes only the items you choose.
- Fixed: A POI trade now shows items you are wearing and quest items as missing, instead of offering the trade and then refusing it.
- Fixed: A trade recipe's form in the in-game POI editor no longer shows the word null under How often.
- Fixed: The in-game POI editor's item picker now offers the game's potions by name, in place of the empty Glass Bottle and a Potion Recipe sheet that teaches nothing.
- Fixed: The in-game POI editor can now set an encounter so that language skills and spells cannot pacify its enemies.
- Fixed: The in-game POI editor draws routes as wide bands that rise over hills, with slow arrows that show which way people walk.
- Fixed: The in-game POI editor's move, turn, and size handles brighten and grow under the cursor, with size boxes on the selection's faces and corners.
- Fixed: A recipe in a POI trade named Event no longer shares its limit with a POI event that has the recipe's name, online or offline.
- Fixed: A POI that asks for a Glass Bottle now counts and takes only empty bottles, never one of your potions.
- Staff events grow their atmosphere: smoke columns spread over the event's town, the sky turns dark purple within 120 metres of the pillar, and the scared screams of the townsfolk ring out when the event starts.
- A staff event's monsters now stand near its pillar, so players can find them there. The Forbidden One lets out an evil cackle when she appears. (The voices are the game's existing clips for now.)
- A staff event now shows a column of purple light rising from its town, seen from a few map pixels away, so players can find it.
- Camps work again: a pitched tent is kept as a camp and can be decorated (the server was not routing camp requests). Needs a server update.
- Provisioning works again: the pot, the cauldron, milling flour and setting cheese were being refused by the server (it never routed them). Needs a server update.
- Milling flour and setting cheese now work from the grain and milk in your pack and bag, not only your Stores. Cooking and brewing that are refused now say why. The Bench and Provisioning window uses the game's own buttons and chips and scrolls as one page.
- The Bench and Provisioning (pot and cauldron) now open in a window of their own that fits your screen at any UI scale, with one scrollbar per list instead of two side by side. The Crafting tab's Bench and Provisioning rows open it, and so does pressing the station's key. The Crafting tab is now as wide as the Growth tab. The Stations page is just the stations now, and the Stores page no longer repeats them.
- Staff events can now have mid bosses (smaller bosses that appear as the kills build up, before the big one) and a wave of extra monsters that arrives with the boss.
- Sifrit the Forbidden One, a necromancer boss, can be called with the staff /spawn command or set as an event boss. She calls mummies without end, and her lane, lash and ring blows hit very hard. Her health bar shows at the top of the screen.
- Two currencies are renamed everywhere you read them: silver is now Imperial Argents, and Nyx coins are now Dusk Tokens. The Dusk Token has its own picture in your pack and shop, and the Imperial Argent has its coin on the loot and haul cards. (Silver the metal, in armour, weapons and ingots, is unchanged.)
- Bunnyfall Grimoire with Readable text now lays out buttons, chips, search boxes and small texts the way Enhanced Plus does, so windows that looked fine in Plus no longer get squeezed or messy. The Grimoire's paint stays; the HUD and the pack's own art screens keep their sizes.
- Bunnyfall Grimoire is easier to read: by default its words now use Enhanced Plus's lettering and sizes, in the Grimoire's ink. Page titles keep the Grimoire font. The old all-Grimoire lettering is still there as Text: Grimoire lettering on the Grimoire's card. The card also has a new Compass option to use Enhanced Plus's compass.
- Camps: pitch a tent with Camping Equipment outdoors and it stays as your camp after you log off. Stand in it to decorate it with the same pieces as a yard, up to 100 and free. Everyone passing by sees it, tent and fire included. Packing the tent takes the camp and its decorations down. You can keep 3 camps.
- The Bench has a "How crafting works" button that explains materials, Potential and quality, Focus, the minigame, material effects and Craftwork.
- The Bench now works at every crafting station in a room, so a home with a forge and a jeweller's bench lets you craft at both.
- The crafting minigame scrolls into view when it starts, and the page scrolls back to the Craft buttons when it ends. What you just made shows by the buttons.
- A flux, lining or other fitting now starts at one you actually hold, so the list no longer says "Missing 1 Tin" when another flux would do.
- Staff events can now announce themselves to everyone online when they start and end (with a line of staff's own words if they like), show a label and the time left on the map while they run, name the mini boss, and pay the players who fought: gold to the character and Imperial Argents to the account, once the event ends, to everyone with enough kills. An event that ends without its boss falling now pays too.

## 2026-11-12

- Fixed: The in-game POI editor can now change a variable's or a spawn point's key, and every place in the POI that uses it changes with it.
- Fixed: The in-game POI editor now says when a looping route's last waypoint makes the person stop twice at its first spot.
- Fixed: The in-game POI editor's Test log now names waypoints and refused recipes by their names, and lists an object's use before what it changed.
- Fixed: The in-game POI editor's enemy picker names the added enemies, such as the Goblin and the Archer Rider, instead of Enemy and a number.
- Fixed: The in-game POI editor draws a route as the straight lines a person walks between its waypoints.
- Fixed: The in-game POI editor now says why only a persistent text variable can hold an object's state, and can make one for it.
- Fixed: An encounter set to never start again can now stay won across visits, set up with one button in the in-game POI editor.
- Fixed: The in-game POI editor's item picker now offers the game's added items, such as foods, gems, and the crossbow.
- Fixed: Offline, a POI trade's once-per-character, limited-stock, daily, and cooldown limits now last after a reload, on each device.
- Fixed: A POI dialogue now drops an answer as soon as the event it started is done, instead of showing it until the next talk.
- Fixed: Bodies of enemies killed in the in-game POI editor's Test no longer stay behind to be looted after the test ends.
- Fixed: A POI's person walking a route over sloping ground no longer sinks into the ground.
- Fixed: Looking at Daggerfall models in the in-game POI editor's Assets browser or its Daggerfall model window no longer leaves each one in graphics memory for the rest of the session.
- Fixed: Ceiling pieces and other models whose faces point away from the camera no longer show a blank preview in the in-game POI editor's Daggerfall model window.
- Fixed: Model cards in the in-game POI editor's Assets browser now show a picture of the model instead of its number.
- Fixed: The in-game POI editor's history panel can now compare two revisions of a POI and show what changed between them.
- Fixed: The in-game POI editor can now duplicate an entire POI, including its groups, parts, pictures, people, lights, and DM content, as a new draft beside the original.
- Fixed: The in-game POI editor's side panels and DM tools can now be resized by dragging their edges, and the editor saves their sizes, snap steps, and camera speed between sessions.
- Fixed: The game's tips button no longer covers the in-game POI editor's right panel or its DM tools; while the editor is open, it sits beside the right panel, and above the DM tools when they are open.
- Fixed: The in-game POI editor's Assets browser can now place pictures, items, and mounted weapons and armor in the world by clicking Place or dragging a card.
- Fixed: The in-game POI editor can now place, move, turn, size, mirror, and light flat pictures, items, and mounted weapons and armor, and show each picture in a 2D view.
- Fixed: A POI's flat pictures, placed items, and mounted weapons and armor now show in the game with their lights.
- Fixed: The in-game POI editor has an Assets browser that lists the game's models, pictures, items, and creatures, with search, filters, favorites, recent picks, and a preview.
- Fixed: A Daggerfall model can be placed from the in-game POI editor's Assets browser with Place or by dragging its card onto the world.
- Fixed: Offline, a POI's rewards and costs now reach your character: its events give and take your real gold and items, and a gift is given only once on each device.
- Fixed: The in-game POI editor's Test plays the selected POI's DM content in the world: people walk their routes, zones and objects work, dialogues and trades open, events run, and encounters spawn real enemies that leave when the test stops, while other POIs run none of theirs.
- Fixed: Trades and events in the in-game POI editor's Test use a test copy of your gold and items, with a log in the Test panel. The game does not save during a test, and your character is restored when it ends, though a quest step completed in the test stays done.
- Fixed: Copy and paste in the in-game POI editor now take a whole selection with its groups and people, save the copy so it is still there after a reload and in other tabs, use the system clipboard where the browser allows it, and name anything left out because its model or picture is missing.
- Fixed: The in-game POI editor can now group and ungroup what is selected, align and spread it, reset its turn and size, move it by an amount, and drop it to the ground.
- Fixed: The in-game POI editor's list now shows groups and people, with hide and lock buttons on each row and group, a search inside the open POIs, and dragging to regroup or reorder.
- Fixed: The in-game POI editor no longer draws things marked hidden, lets you pick hidden or locked things in the world, or lets you move locked things; the game still shows hidden things.
- Fixed: The in-game POI editor can now select several things at once with Shift+click or by dragging a box, move, turn, and size them together with the gizmo, and pick and move people in the world.
- Fixed: A POI dialogue answer that opens a trade now shows the trade instead of leaving the talk on screen.
- Fixed: The in-game POI editor has a Sandbox that plays a POI's people, dialogues, trades, and events on a test visitor, with a log, and never touches your character.
- Fixed: The in-game POI editor draws a POI's routes, waypoints, encounter areas, zones, and objects in the world while its DM tools are open, and a spot can be picked with a click on the ground.
- Fixed: The in-game POI editor's DM tools can now make a POI's routes, encounters, objects, dialogues, trades, events, and variables, link its people to them, and show where each has a problem.
- Fixed: A dialogue or trade that a POI event opens from a zone, a waypoint, an encounter, or a delay now shows on the screen.
- Fixed: A POI variable that lasts for one event run now resets to its starting value at each run, and a persistent variable that an event sets while playing offline is now saved.
- Fixed: A POI object that looks like one of the POI's models is now used where that model sits, can be used from as far as its reach, and can take its state from a persistent variable that lasts from visit to visit.
- Fixed: POI doors and chests now open when used, a locked one opens with its key item, and an open door's model no longer blocks the way.
- Fixed: A POI switch now flips on or off each time it is used, an inactive POI quest object can no longer be used, and a switch or quest object that needs a key item now works only for a player who holds it.
- Fixed: A POI person's talk range and their "shown only when" condition now work in the game.
- Fixed: A POI encounter now starts when you walk into its area, and one set to come back starts again the next time you walk in.
- Fixed: Saving a whole World Builder POI to the library from the in-game POI editor no longer fails when its lights are in a group, hidden, or locked; the library saves its parts and lights, and the dialog says what it leaves out.
- Fixed: The in-game POI editor now says when a POI's flat pictures are left out of its .glb export and the library, as it already did for Daggerfall models.
- Fixed: A part copied from one POI and pasted into another in the in-game POI editor no longer names a group the other POI lacks, which stopped that POI from being saved.
- Fixed: The in-game POI editor now lists what a POI from the World Builder holds that it cannot change yet, such as an interior, and shows each POI's size against its limit.
- Fixed: After the crafting rank reset, the Firmament could show 0 Stars, give nothing for new Renown levels, and refuse your changes with "Not enough points." It now shows how many stars you are over and keeps Accept off until they fit, and every character gets one free respec.
- Staff: the AI chat reviewer is gone, and so are the automatic spawn-check cases. Reports now only hold what players report, and the open automatic cases have been closed. A Monster watch flag now leaves a staff note on the player instead of opening a case.
- Staff: Open reports are readable now. Each case says what kind it is and why it has its level, and opens in place to the reported chat or spawn findings and the reporters' notes. From there you can Dismiss, Mute, Ban or open the player. Ticked cases, or every automatic spawn check nobody reported, can be dismissed in one go.
- Moving goods in and out of the company Stores no longer counts toward the hourly writs limit, so Put in all and taking everything back out can't lock you out of writs for an hour anymore.
- Fixed the Garrison page stuck on "Reading the garrison..." when a Company's Stores held flowers, twigs or other gathered plants. Those plants now count as herbs for Battlemages and Healers.
- You can hide pieces of gear. In the inventory, each worn piece of armour, clothing or a shield has a small eye: click it and the piece stays worn (its armour, warmth and enchantments still count) but nobody sees it, you included: not on your paperdoll, your body, your portrait or to other players. Click it again to show it. Weapons always show.
- Mastered skills past 100 level up far faster. A point used to cost 4x, 8x and then 16x the uses (100-125, 125-150, 150-200), and the cost kept growing with your character level. Now it is 2x, 3x and 4x, and past 100 your level stops making it dearer after level 20. At level 37, a point at 160 drops from about 6 hours of fighting to about 45 minutes. Progress you had banked toward the next point is kept.
- The Bench's piece panel no longer gets squeezed into a thin column on smaller screens, and its quality table no longer breaks words in half.
- Staff: the staff panel is reworked. It opens on a Home page (who is playing, open reports, live events, quick actions), finds any character as you type, and each character has its own page with plain buttons: give an item, gold or Nyx coins, set bank gold, roll back, message, mute, freeze, ban, notes. Events and notices are simple forms now.
- Adamantium, Daedric, Orichalcum and Dwarven pieces now reach Masterwork Potential on the Bench with ordinary secondary picks. You still need the rank and Smithing Focus to roll it.
- Staff: the whole staff panel now opens inside the game from a movable ST button (web and desktop app), with players, moderation, items, economy, reports, events, the live map, Follow and Hide me in one place. The staff bar in game is back while it is open. staff.html is the same panel in a browser.
- /vanish no longer cuts a staff member off the network: monsters, chat and everything else keep working while players and monsters simply can't see them.
- The chat no longer stars out swear words: what you type is what everyone sees. Names, guild names, notes and letters are still filtered.
- Starting to cook or brew on the Provisioning page now scrolls to The Simmer.
- The old crafting menus are gone. The Anvil, Workbench, Loom and Jeweler's bench pages are removed from Stations, and the Mason's bench only cuts stone. Every piece is made at the Bench now, so material Potential applies the same way for everyone. Cooking at a fire is unchanged.
- Crafting writs now take what the pot and the cauldron make. A potion writ takes your one-trait cauldron bottles of that potion (mixed bottles don't count), a dish writ your pot dishes of its kind: stew, supper, tart or feast. Provisioning also goes up to rank 100 by every way of making, no matter your other crafts. At an alchemy table, option 2 now says it opens the Provisioning page.
- Provisioning is its own system now, on its own line of the Crafting tab. Put ingredients in a pot (at a fire) or a cauldron with a base (at an alchemy table): every ingredient has hidden traits, and what you make keeps every trait two of them share. You learn traits as you make things, and your recipe book keeps every combination you find. The Simmer is its minigame: hold the heat inside the band to make it stronger.
- Dishes and potions grow stronger with your Provisioning rank: dishes up to +15 to an attribute, and your potions start as good as the shops' and end far better. Two-trait potions and trait dishes can only be made by players.
- New foods: Grain, Flour, Milk, Cheese, Honey and Salt (the Grocers sell some, Company farms grow Grain and Milk), and Boar, Bear and Crab Meat from butchery. Drinks too: put a water in the pot for Ale, Mead, Cider or Tea.
- Provisioning is no longer a Focus choice. If you had pledged it, that place is free again. Your rank and experience are kept.
- Craftwork: once a Focus craft (Smithing, Carpentry or Outfitting) reaches rank 100, you can take it into Craftwork from the Focus bar. It asks you first. Your rank goes back to 0 and you keep your perks; from then on that craft earns half the experience, and the materials' effects on what you make reach up to 40% instead of 20%. Once per craft.
- Mail and Brigandine armour in every metal can now be crafted and salvaged, from Iron to Daedric, including pieces you found.
- No more first-time craft bonuses. Their experience is now spread over every craft, so crafting levels go up much faster: a crafting skill reaches Master in about the same number of crafts as before.
- The crafting Bench fits the pause window at any interface size: the item list, the piece and its materials stack when there is not room side by side.
- Company farms: Captains and Officers can buy up to three of the world's farms inside their Company's or Charter's territory, for 6,000 gold each, from the new Farms page of the Company window. Each farm grows food, herbs, hides and wool, or timber, and puts its harvest into the Company Stores every day. Every member who does the day's chore while standing at the farm adds half again. Farms show on the world map in the Company's colours and are lost if the territory stops reaching them.
- Garrisons: a Company can keep up to 12 soldiers at its hall's town and a City Charter up to 60 at its capital, from the new Garrison page of the Company window. Captains and Officers recruit Spearmen, Crossbowmen, Knights, Battlemages and Healers with treasury gold. Soldiers eat food, ingots, planks or herbs from the Company Stores every day, and unfed soldiers desert. Put them on the city's patrol routes and you'll see them walking the streets in your colours, or send them to the front to push Rodney's blight back.
- Rodney's blight now spreads out of Cromwark, a little further every day, and shows in purple on the world map. Inside it monsters turn purple, hit 25% harder and can drop Nyx coins. Clearing a town raid near its edge pushes it back, and strong Company and Charter territories stop it at their borders. Where a territory holds it, the front is drawn in red.
- City Charters: up to three Companies with halls in the same region can hold its capital together. A Captain founds the Charter from the Company page and invites the others by tag. The Charter shows on the world map as one dashed outline round the city, sized by its Companies' territories together, and its members gather and loot 10% more anywhere inside it.
- Companies with a hall now have a territory on the world map, a patch around the hall's town in the Company's colours. It grows as members earn Renown in the hall's region and shrinks back over the weeks when they stop. Territories can overlap. Inside your own Company's territory you gather 10% more and find 10% more gold in loot.
- /dm now shows its line as a banner across the top of everyone's screen as well as in chat, in a colour of choice: /dm purple Rodney: You will all kneel!, or a #rrggbb code. Developers can use it as well as Dungeon Masters.
- Staff commands: /vanish hides a staff member from players and monsters until used again, /spawn <monster> [count] stands monsters nearby, and /greed <player> <amount> [gold|nyx] sends gold or Nyx coins to a player (Admins only), which arrive in their game within a minute.
- Heartwood is back at the Bench: anything that takes planks lets you set a Heartwood in place of one plank. It counts through its stats (strong Arcanism, heavy), so it makes a staff far better and a bow heavier.
- Materials now shape the finished piece. Hardness raises a weapon's damage or a piece of armour's armour, Toughness its condition, Lightness makes it lighter, and Arcanism raises its enchantment power, each by up to 20% either way. A material poor in a stat costs you there. The card shows the range for your picks.
- Inspiration: true strikes in the crafting minigame push those material effects toward their best.
- Choose the look of armour and clothing before you craft it: the card shows each of the piece's styles as it will look on you, and the piece is made in the one you pick.
- A new crafting minigame at the Bench, The Work: one turn of the dial for each part of the piece, faster as you go, with sparks for a true strike. Better-suited materials give you a wider mark.
- Material stats are always listed in the same order: Hardness, Toughness, Lightness, Arcanism (H T L A); Arcanism, once Affinity, is how readily a material takes and holds magic.
- New things to craft: the Archer's Axe and Light Flail, the Roleplay Realism chain and light armour sets, and the Crossbow. Crafted bows, staves and crossbows are named for their grade and then their wood ("Steel Long Bow, Oak"). The craft card now names exactly what you will make, shows its damage or armour, weight and condition at each quality you can roll, and its odds match the real roll.

## 2026-11-11

- Fixed: A trade or reward at a place that the server could not complete is no longer reported as already done; the game retries when the server does not answer and asks you to rejoin the realm if it cannot tell whether it went through.
- Fixed: A POI whose trades or events name an item the game cannot make, or check a variable that lasts only one visit, is now refused with a list of problems when saved, submitted, or approved instead of failing when a player tries it.
- Fixed: An encounter you win by surviving for a time now counts only the time you spend in its area, so it no longer ends while you are far away.
- Fixed: An encounter that ends when all its enemies are dead now finishes even if some enemies failed to appear, and resets to start again if none appeared.
- Fixed: Enemies from an encounter set to passive no longer attack on sight; they fight back once you attack them.
- Fixed: An encounter's enemies now leave when the place calls the encounter off or resets it, or when the place is taken out of the world, and an encounter that starts again no longer adds a second group to enemies left from last time.
- Fixed: With the in-game POI editor open, game messages such as a new quest show beside its right panel instead of sliding in under it.
- Fixed: A POI with a part the game cannot load, such as a Daggerfall model placed in the World Builder, now appears without that part, with its people and events, instead of not appearing at all.
- Fixed: The in-game POI editor no longer breaks on a World Builder POI that holds a Daggerfall model: selecting that part shows what it is, and the model check finishes, so the POI can be saved and sent for approval.
- Fixed: In the in-game POI editor, pasting or duplicating a part with a long key no longer freezes the page, and a paste now selects what it pasted.
- Fixed: Opening the in-game POI editor with no character yet no longer puts the editor over character creation; it waits until you stand in the world, after the name picker and the opening message.
- Choosing a Focus craft now asks you to confirm first. Dropping a Focus craft costs 100 silver, with no weekly wait. Pledging into a free place stays free.
- Crafting has its own tab in the pause menu, next to Growth. Professions, the Bench, the Stations and your Stores are on its rail, and they no longer sit under Stats and Holdings. The Bench lists every station's items, so you can plan a craft anywhere and make it when you stand at the station.
- Crafting is reworked: you now pick the item and the materials for each part (blade, flux, grip, lining), and the materials decide the best quality the piece can reach. Pledge up to two crafts as your Focus for full experience and Masterwork; other crafts earn half and top out at Superior. All five crafting ranks start again; items you already own stay as they are.
- Places built with the World Builder can now come alive: people walk their patrol routes, talk with you through branching conversations, and trade with you; stepping into an area can start an ambush; doors, chests and switches can be used. Every trade and reward is checked and paid by the server, once.
- The POI editor can copy, cut and paste: Ctrl+C, Ctrl+X and Ctrl+V on a part, a light or a whole POI, into the same POI or another one. The in-game POI editor (`/play/?editor`) stays alongside the World Builder. A builder in it cannot be hurt and meets no foes, so edits are never lost to a fight; the World Builder's "Live view" shows its drafts in the same world.

## 2026-11-09

- Fixed: enemies in shared dungeons no longer go out of sync between players (a party member fighting something you can't see). When you enter a dungeon someone else is already in, its enemies appear a moment later, once the game has the room's state from them, and they match on everyone's screen. Everyone in the dungeon fights enemies built for the same level.
- Fixed: removed the rocket live event (the poop mounds and flying farting horses). `/event rocket` no longer exists.
- Resting at a fire, tent or bed now asks whether you want a Long Rest (8 hours pass) or a Short Rest (heal and catch some sleep, no time passes). The 10-minute wait between long rests is gone. A party member's long rest no longer pulls you into it; you only sleep when you choose to rest.
- The Overworld travel panel now lets you see and switch between Cautiously and Recklessly, slipping past a pack now shows a message ("The Orcs lose your trail."), and packs no longer vanish in crowded areas or spawn out of sight in first person.
- Fixed: In dungeons, your minions' and allies' spells no longer hit you when their target dies before the spell lands (a Vampire's Sleep, for example), and their fireballs no longer catch you in the blast.

## 2026-11-08

- Playing online, your progress is now saved to the realm when you leave - closing the window, force-exiting or pressing Exit. Nothing since your last save is lost any more on a hard exit (previously up to five minutes of play could be undone).
- Before a planned server restart you now get a warning: a countdown above the hotbar and checkpoints in chat, so you can find a safe place to stop.
- Playing online, your progress is now saved to the realm when you leave - closing the window, force-exiting or pressing Exit. Nothing since your last save is lost any more on a hard exit (previously up to five minutes of play could be undone).

## 2026-11-07

- Your raised dead, companions, crew, and allied guards now remember how to aim outside dungeons, hitting enemies outdoors and inside buildings instead of firing politely through them.
- Fixed: Allied spells now land on enemies in interiors or while in the overworld.
- Fixed: Your allies' spells no longer have a chance to hit you or your other allies.
- Fixed: Your allies' spells and melee attacks now land on enemies owned by other players.
- Fixed: Other players' summoned creatures are now recognized as allies instead of hostile enemies, so your minions and summons fight real enemies instead of each other.
- Fixed: other players' custom paperdolls were not drawn in the world. The server now tells everyone whose skin is whose (this needs the server updated).
- Fixed: your own custom paperdoll sometimes did not show on your character in the world (the desktop app most often), while it showed in the inventory.
- You can keep up to 15 custom paperdolls per account now.
- You can stop drawing other players' custom paperdolls: one switch at the top of the Social tab (also in Settings), and a Hide skin button on each friend. A hidden player is drawn as their ordinary look; they are never told. In chat, `/hideskin <name>`, `/showskin <name>` and `/hiddenskins` do the same by name, and a chat line's name menu has Hide skin.
- Custom paperdolls: upload a front and a back picture to your account on the new skins page (`/skins.html`), choose how tall it is drawn (half to one and a fifth of a player), and send it to staff. Once approved, pick it with the new Paperdoll button on the main menu and it becomes your paperdoll in the inventory and your body in the world for everyone who sees you. Only the drawing changes: hit box, reach and eye height stay the same.
- Crossbows are now a quarter of what they used to be worth, and they have been giving a swap cooldown.

## 2026-11-06

- The Great Cannon by Wayrest now fires with a muzzle flash, a bank of smoke, a cannon boom and a big screen shake for anyone nearby, and players far away hear it rumble. A few seconds later its shell lands on Cromwark in a huge explosion that everyone in the reach can see, hear and feel, and each shot adds 500 to the realm's Nyx coin count.
- New: Cheb's Necromancy by Chebgonaz. Nine new Mysticism effects in the Spell Maker: Summon Skeleton, Zombie, Ghost, Mummy, Vampire, Lich, Ancient Vampire and Ancient Lich, and Recall Minions. Ready-made versions (Animate Dead, Raise Mummy, Vampiric Pact and the rest) are sold at every spell shop.
  - Summoning needs a Humanoid Corpse in your pack, plus a second reagent for the stronger undead (Ectoplasm, Oil or a Bandage, roses, Lich Dust). Reagents are only used up when the minion rises.
  - Minions follow you everywhere, through doors and fast travel, fight at your side and are seen by other players nearby. They use your companion slots, and when one falls it is gone for good.
  - Humanoid enemies and orcs now carry a corpse, and searching a grave, coffin or sarcophagus can turn one up (better odds with high Mysticism, Intelligence and Willpower).
  - New class: the Necromancer, in the class list after the eighteen classics. It starts with Animate Dead, Novice Recall and a corpse.
- New Argonian looks: Rox's New Argonians by SynfulRoX adds ten more Argonian faces (faces 11 to 20 at character creation), each with its own body and vampire face. The original ten are still there.
- Casting Decoy no longer makes your character vanish in third person (or for other players). Enemies still lose track of you.
- Fixed a crash when opening Salvage at the Reforge with two or more Magic pieces in your pack.
- Melee rework. Weapons that fell behind were raised and nothing got weaker: two-handers now hit about a quarter harder than a longsword, one-handers sit level with it, daggers close behind, and bows and the crossbow were raised to make up for their range.
- Every weapon has its own strength now:
  - Longsword and claymore: never roll a weak hit.
  - Broadsword: hits harder on anything wearing no armour (beasts, monsters, unarmoured people).
  - Katana and dai-katana: the first hit on an unhurt enemy cuts half again as hard.
  - Saber: each hit on the same enemy makes the next one harder, up to a quarter more; switching target or pausing resets it.
  - Daggers and short blades: hit half again as hard on an enemy that has not noticed you.
  - Axes: hit a quarter harder on an enemy under half health.
  - Mace: punches through half of the enemy's armour. Flail, warhammer, Light Flail and crossbow punch through a third.
  - Flail: sometimes lands a hit twice.
  - Light Flail: swings about 15% faster than other blunt weapons.
  - Staff: held in both hands it blocks 10% of weapon and arrow hits.
- Two-handed weapons cleave: a hit also strikes up to two enemies next to the one you hit, for half the damage. The claymore reaches three, for a bit more.
- Shields block part of every weapon or arrow hit you take, by size: buckler 5%, round 8%, kite 12%, tower 18%, on top of their armour.
- Fighting bare-handed with a shield is about 13% slower, and you keep the shield's block.
- The Notices of the Realm button and the tips ? can be moved, resized and hidden in the HUD editor (Alt+U), like the rest of the HUD.
- New: the Notices of the Realm board shows the world events (Cromwark and the Great Cannon, with its progress) and our Discord when you enter the world. The scroll button at the right edge opens it again.
- The notice board's text is readable again on every look of the game.
- Tutorial tips no longer pop up in the middle of what you are doing. A glowing ? at the right edge of the screen shows how many are waiting; click it to read them.
- A soft chime plays when another player says something in chat (Settings, Chat, to turn it off).
- Salvage works on found Magic items again; they break into Welkynd shards as before.
- Salvaging from your pack now says why it could not be done, instead of a plain "could not be salvaged".
- You can no longer salvage pieces you made yourself, and the game says so.
- Bards stay visible to their audience for the whole song.

## 2026-11-05

- Spell scrolls are priced by how strong the spell is: starter spells sell for about a tenth of before, rare ones keep their price.
- New event: the Great Cannon by Wayrest. Give ingots and planks for Nyx coins; when it is whole it fires on Cromwark and a new one begins.
- The Cromwark reach looks like a warzone: burnt ground and dead trees, more of both toward the heart.
- The shared account vault, Nyx coin counting, player festivals and house guestbooks now reach the server properly.
- The map shows each court's side of the Cromwark border: Daggerfall's roadblock, Sentinel's warriors and Orsinium's claim.
- Characters on one account can share items and gold through the bank's account vault.
- Project Legacy: adopt an heir from a choice of children, or make your own.
- Stuck in the Cromwark reach? /unstuck now works there, after a short wait.
- Respawning in the Cromwark reach takes as long as anywhere else.
- Nyx's title shop counts your coins correctly.
