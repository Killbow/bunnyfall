# Design notes: The Legend of the Bay

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/systems/legend/ilsabetLaw.js`

THE HEART, the rules (Legend chapter 9, src/quests/files/LG09.js). Pure: no world, no renderer. The host
(ilsabetHost.js) steps them and draws what they say; the staging is ilsabetShow.js.

Inside the veil, in the square at the heart of the dead city, Ilsabet Corrow, the reeve who signed the plea James
carried, has hidden the last of her people from Rodney's monsters for years. Warped by the staff, she is the heavy,
watching presence travellers speak of, and she believes anyone who comes is Rodney's. Nobody strikes her:
- Boarded houses ring the square. Two blows open a door, and a lantern stands behind it. Carry it to one of the
  eight posts round the Heart's ring and stand there to light it; each lantern lit shows, for a moment, one of the
  people hiding, who says who they are.
- Lanterns burn down, faster as the haze clock runs; standing by one tops it up, and one that went out is lit again.
- Ilsabet sends her frightened people at the light: one walks to a lit lantern and puts it out, unless a player
  stands still beside them until they are calm.
- Rodney's creatures come out of the haze toward the cellars where the people hide. A blow staggers one but does
  not hurt it; one that comes near a player follows them, and one led away to the edge of the square, clear of every
  cellar, loses the scent. One left at a cellar finds the people there.
- All eight lit at once, she can be seen. A player stands before her and reads James's plea aloud while the light
  holds. A blow on her or on one of her people puts every lantern out.
- The plea read, she remembers her name and her people come out of the haze.
Every number here is unplaytested.

## `src/systems/legend/rodneyLaw.js`

THE THRONE ROOM, the rules (Legend chapter 10, src/quests/files/LG10.js). Pure: no world, no renderer. The host
(rodneyHost.js) steps them and draws what they say; the staging is rodneyShow.js.

Rodney rules Cromwark from a throne room his staff, Nyxaratah, rebuilds every little while into the places the
player has already been. Only the Wabbajack, his first weapon, can reach him through Nyxaratah's ward:
- The ward stands round the throne in WARD hoops of light. A player holding the Wabbajack swings it at Rodney to
  loose it; what it does is the Wabbajack's choice (LOOSE_TABLE): mostly it cracks a hoop, sometimes two, sometimes
  it rebuilds the room early, turns his court into rats, laughs at its holder, or mends a hoop. Two loosings in a row
  that crack nothing make the third a crack.
- Holding the staff turns its holder: after TURN_S in hand it hurts them and goes back to Selantha. So it is passed
  hand to hand: Selantha keeps it by the way in, and the ally of the room (Odile on her stage, a crossbowman of
  Hale's Post at the gate) takes it too. Standing beside a holder for GIVE_S takes it or gives it back.
- Rodney looses bolts down the hall at the player. His court of monsters comes out of the walls at them.
- Every room brings its own danger back: the inn's tables fly, the stage's floor keeps the verse in rings, the orrery
  turns overhead (do not look up), the mine's roof comes down, and at Hale's Post the garrison shoots his court.
- With the last hoop gone, Nyxaratah is bare; one more loosing and the two staves meet. Nyxaratah cracks, and Rodney
  is a man again. The player chooses what becomes of him by striking one of three things: the Guild's banner, the
  reeve's lantern, or his own cracked throne (left to the castle).
Every number here is unplaytested.

## `src/systems/legend/legendShow.js`

THE LEGEND SHOW: what every chapter's boss fight shares on screen and in the ears, so each one opens, turns and ends
like the capstone it is. A fight host (jamesChaseHost.js, odileStageHost.js, orreryHost.js) makes one show when its
level stands and drives it every frame:

  open(t)       the opening: the letterbox closes in, the chapter's title card ("The Legend of the Bay, chapter II",
                the boss's name, the epithet) and the opening sting. `opening(t)` is true while it lasts, and a fight
                holds its first move until it ends.
  moment(t, m)  a turn of the fight: a title card's kicker, main line and sub line, a flash, a shake and a sound.
  cue(m)        a flash, a shake or a sound without a card.
  win(t, m)     the boss beaten: a white flash, the card, the letterbox in again and the victory sting.
  lose(t, m)    the fight lost: the card and the lament.
  frame(t, v)   every frame: the boss bar (frac, its two phase ticks, a callout with its fill), the title card, the
                letterbox and the fight's song (audio/legendScore.js).
  close()       the level torn down: everything off.

The bar is the game's boss bar (ui/gateBossBar.js) and the card its title card (ui/gateTitleCard.js), drawn the
way every other boss draws them.

## `src/systems/legend/veylLaw.js`

THE CAUSEWAY, the rules (Legend chapter 7, src/quests/files/LG07.js). Pure: no world, no renderer. The host
(veylHost.js) steps them and draws what they say; the staging is veylShow.js.

The one road from Hale's Post to the barrier runs on a causeway over the marsh, and the Mageslayers hold it. Their
First, Brannoc Veyl, fights inside a null circle of iron stakes where no spell can be cast, one challenger at a time,
while his Magebreaker Sentinels stand round it. Three parts:
- The duel. Veyl guards, then winds up a cut, a lunge or a sweep, each shown on the ground before it lands. A blow
  on him while he guards or winds up is parried, and he answers it at once; a blow while he recovers from a move
  lands. POISE blows break a bout. Inside the circle the challenger tires: at no breath their blows do nothing and
  the Sentinels push them out until they have it back. Veyl rests too: with nobody in the circle for a while, the
  bout in hand starts over. BOUTS bouts won, and the sky goes wrong.
- The dark. The light goes and sound thins; the Mageslayers ring their bells and drive more stakes. Nobody explains
  it. Out of the marsh come Rodney's creatures, at Veyl's men on the causeway. The men must be kept standing until
  every creature is down; the light comes back with every stake driven. MEN_LOST_MAX men down, and it begins again.
- The yield. Veyl lowers his sword: not beaten, only stopped.
Every number here is unplaytested.

## `src/systems/legend/edrinLaw.js`

HALE'S POST, the rules (Legend chapter 6, src/quests/files/LG06.js). Pure: no world, no renderer. The host
(edrinHost.js) steps them and draws what they say; the staging is edrinShow.js.

The ruined fort on the road out of Cromwark, held by its dead. Two parts:
- The test at the gate. Edrin Hale watches from the wall over the gate while his dead come out of the barracks at
  the players, and a crossbowman on each of the four corner steps looses at them on a shown line. A crossbowman
  beaten with BEAT_HITS blows kneels and shoots no more; a blow on one who kneels kills him, and Edrin calls the
  whole garrison to arms again, every crossbowman back on his feet. All four kneeling at once ends the test.
- The night. With James's name between them, Edrin comes down to the gate and his dead hold it beside the players
  until dawn, while Rodney's creatures come down the road out of the blight. Braziers along the road hold the
  blight's edge back while they burn; a creature passing a lit one snuffs it, and a blow lights it again, which
  pushes the edge back if it was close. A creature that reaches the gate is cut down by Edrin if he is ready, and
  otherwise costs the gate some of its hold. At no hold, or the blight at the gate, the night begins again.
At dawn Edrin asks who holds the road now. A blow on the Guild's standard or on his offered shield answers him.
Every number here is unplaytested.

## `src/audio/legendScore.js`

THE LEGEND OF THE BAY's music: a generated score for each chapter's boss fight, written with the Spire's score writer
(src/systems/eliteGates/egScore.js `makeScoreSong`), so it plays through the game's own synth and music volume and a
music pack can replace any song by name. Each fight asks for one song a frame through `setLegendScore`; the frame's
music chain (src/scenes/frame/inputFrame.js) gives `legendScoreFrame` the first say, before the dungeon's own music.

  LGOPEN   the sting under a chapter's title card
  LGJAMES1 James's chase through the market; LGJAMES2 over the roofs; LGJAMES3 his last stand in the stable
  LGODILE  the empty hall between Odile's verses (the verses themselves are her song and its band, not this)
  LGORRY3, LGORRY2, LGORRY1 Corvin's orrery with three, two and one ring still turning; LGORRYE when it has stopped
  LGHULD1-3, LGHULDE Grimsbane's deep hall; LGALDR/G/C/M/T/E the Wabbajack's forms; LGEDRG, LGEDRT, LGEDRN1/2, LGEDRD
  Hale's post (the gate, the truce, the night and dawn); LGVEYD1/2, LGVEYK, LGVEYB, LGVEYY Veyl's causeway;
  LGYSMW1-3 the veil as it fights harder, LGYSMR Ysmay remembering; LGILSD, LGILSL, LGILSS, LGILSA the Heart (dark,
  lanterns lit, Ilsabet seen, the city answering)
  LGWIN    a boss beaten; LGLOSE a fight lost

## `src/systems/legend/ysmayLaw.js`

INSIDE THE VEIL, the rules (Legend chapter 8, src/quests/files/LG08.js). Pure: no world, no renderer. The host
(ysmayHost.js) steps them and draws what they say; the staging is ysmayShow.js.

Through the door Nyx wove from Dusk Tokens, at the barrier's anchor: Ysmay Arden, Cromwark's court mage, bound into
the veil by Rodney and standing in a ring of light at its heart. She never moves. The barrier fights for her:
- Spirals of light out of her ring, rings of light with one gap in them, lanes shown across the floor and struck,
  and the verdict: the barrier marks false safe ground in violet, and Ysmay's own faint voice marks true safe ground
  in gold; everything outside the gold is struck. Before the flood, pieces of the city rise as cover; only the far
  side of one is safe.
- Six threads bind her to anchors round the floor. One at a time burns bright; ANCHOR_HITS blows on its anchor cut
  it. Rodney's creatures come through to mend cut threads: one that reaches an anchor and stands there MEND_S mends
  it. The more threads cut, the harder the barrier fights.
- All six cut, she remembers her name, and chooses to stay: as a door, not a wall.
Every number here is unplaytested.

## `src/systems/legend/odileStageLaw.js`

ODILE'S STAGE (Legend chapter 2, src/quests/files/LG02.js): the numbers of the empty tavern hall and the rules of the
duel. A leaf with no imports, so the level, the host, the HUD and the tests read the same figures.

Odile Thrane sings her unfinished song to an empty hall that is not empty: the townsfolk the song has taken fill
it. The fight is a performance. Five verses of sixteen beats; on every other beat there is a mark, and a strike
(a press of the swing button, judged at the press) made near a mark while standing on the stage wins it. A verse is won with enough
marks. Each verse turns the crowd another way: they dance, they weep (the marks cannot be seen, only heard), then
they rush the stage, and a rusher who reaches the player jostles a mark away. A swing shoves the crowd back without
hurting anyone. Lose three verses and the song starts over; play all five with fewer lost and the player sings its
last line with her. Every client runs its own hall from the same rules; peers on the stage only draw the crowd.

Every number below is unplaytested balance, for the owner's review.

## `src/systems/legend/huldaLaw.js`

GRIMSBANE'S DEEP HALL (Legend chapter 4, src/quests/files/LG04.js): the numbers of the mine and the rules of the
fight. Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.

A round hall at the bottom of a mine, six bays cut into its wall, each held up by a shore post and lit by a lamp.
Hulda Grimsbane, the Seam-Eater, moves through the rock behind the bays. Weapons cannot reach her there. Where she
dwells she eats the rock, and that bay's footing (its stability) drains, faster when its lamp is out. Every second bay
she visits, or at once where ore has been laid for her, she bursts out. A bay shored past STALL_AT holds: she is
pinned in the timbers and picks can bite. A weaker bay caves in and she charges across the hall. Three bays down and
the hall comes in on everyone; four stalls broken and she lets go of the seam. Players carry planks to shore the bays,
ore to call her where they want her, and relight the lamps, because her brood swarms the dark. Every number marked
"unplaytested" is a first guess for the owner's review.

## `src/systems/legend/legendStages.js`

BUNNYFALL: the Legend chapters' boss arenas as one piece for the world to hold. Each arena host (James's town, Odile's
hall, Corvin's orrery) is a made level with the same shape: a quest line asks for it (legendBus.js openLegendArena),
the host asks the world to take the player in, the world builds its location from `hit`, stands the host's pieces
into the built context with `stand`, and calls `frame` while the player is there. `look` is the light, haze and sky
the world gives it. The world (scenes/worldModes.js) speaks only to this registry, so a new chapter adds a host here
and nothing to the world's own files.

## `src/quests/files/LG06.js`

The Legend of the Bay, chapter 6: Two Winters. Legend rank 6.
Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 6's XP past Renown 50,
not by a giver. With the Wabbajack in the Guild's vault, Selantha turns to the barrier. The only road anyone held
into Cromwark ran past the outpost where Captain Edrin Hale kept the gate for two winters after the city fell. The
Fighters Guild drew his rations and keeps his garrison's roll. The player turns back a raiding party anywhere in the
Bay (the act `raid-repelled`, src/worldEvents/raidingParties.js: a town that holds pushes Rodney's blight back from
it), and the road to the post opens. The post is Edrin's arena (src/systems/legend/edrin*.js): first his garrison
tests the players at the gate, then they hold it beside him until dawn. Each act is credited to the whole party
through party credit. Finishing the chapter claims Legend 6 (`legend chapter 6`).

James's badge (LG01): `legend recall badge` reads what the character did with it, through legendMemory.js, and
Edrin's words at the gate follow it. A character who finished chapter 1 before the choice was kept reads `unknown`.

## `src/quests/files/LG08.js`

The Legend of the Bay, chapter 8: The Veil of Nyxaratah. Legend rank 8.
Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 8's XP past Renown 50,
not by a giver. Veyl said the barrier's anchor is a person. Selantha's scholars find her in Cromwark's records:
Ysmay Arden, the city's court mage, bound by Rodney to the barrier's edge. Nyx tells the player through her runner
what the Dusk Tokens are: slivers of the barrier, shed where Rodney's monsters die. Ten of them, handed over
(`legend weave 10 tokens`, legendActions.js, from the player's own Dusk Tokens through legendPurse.js), let her weave
a door into the veil, and the veil is Ysmay's arena (src/systems/legend/ysmay*.js): the barrier fights for her while
the players cut the threads that bind her. Each act is credited to the whole party through party credit. Finishing
the chapter claims Legend 8 (`legend chapter 8`).

Nyx herself lives in the shared hall of the blue taverns, where a quest person cannot stand, so her runner speaks
for her in an ordinary tavern.

## `src/quests/files/LG05.js`

The Legend of the Bay, chapter 5: The Lost Staff. Legend rank 5.
Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 50, not by a giver.
Hulda's empty hollow carried Sifrit's mark. The Mages Guild keeps the records of the people who followed Rodney into
Cromwark, and one of them, Aldous Vane, was last seen in the mountains. The player cleanses an elite dungeon and fells
Sifrit as usual (the act `sifrit-felled`, src/systems/eliteDungeons/edFight.js); as she falls, her crack opens wider
and the player follows it into a grey hall where Aldous holds the Wabbajack (src/systems/legend/aldous*.js). The staff
picks his form, and each form is answered differently. Each act is credited to the whole party through party credit.
Finishing the chapter claims Legend 5 (`legend chapter 5`).

The walkthrough says "the Guild's records" without naming the guild. The records sit with the Mages Guild here,
because a quest place can name a Mages Guild hall in any town and the Adventurers Guild's hall is not a quest place.

## `src/systems/legend/aldousLaw.js`

THE STAFF'S HAND (Legend chapter 5, src/quests/files/LG05.js): the numbers of Sifrit's grey hall and the rules of the
fight. Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.

Aldous Vane has carried the Wabbajack for Sifrit for years, and the staff is the boss: it turns him into whatever it
laughs at next, four forms in a new order each time, each announced a moment before. A swarm of rats to herd into
the sigil; a giant to trip with the hall's chains; a copy of the player that does whatever the player does, a beat
late; a small frightened man to keep from Sifrit's mummies for thirty seconds. Between forms it turns the party into
something harmless for a moment, to remind them whose staff it is. After the fourth form it lets go of him. Every
number marked "unplaytested" is a first guess for the owner's review.

## `src/systems/legend/orreryLaw.js`

CORVIN'S ORRERY (Legend chapter 3, src/quests/files/LG03.js): the numbers of the orrery and the rules of the fight.
Pure: no clock, DOM or renderer, so the level, the host and the tests read the same figures.

A round floor of stars under an open dome. Three brass hoops hang from arms off the hub and sweep the floor around
it, each in its own orbit; a hoop stands in the plane of its path, so it slices through whoever stands on that
orbit and passes beside whoever stands off it. Each hoop has two joins low on either side; both struck within a
short window crack it. Above the dome something pays attention: a view raised past a line builds a measure that
becomes a mark, and marks hurt. Shards fall, telegraphed only on the floor. Every number marked "unplaytested" is a
first guess for the owner's review.
