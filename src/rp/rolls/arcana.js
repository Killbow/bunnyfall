// @ts-check
// BUNNYFALL RP-ROLLS: the fortune-teller's deck - 22 Tamrielic arcana, text only. Each card has its picture in words
// and a reading for each place in the spread (Past, Present, Future). Original text; only the names are Tamriel's.
import { t } from '../../ui/textManager.js';

/** @typedef {{ id: string, name: () => string, image: () => string, past: () => string, present: () => string, future: () => string }} Arcanum */

/** @type {ReadonlyArray<Arcanum>} */
export const ARCANA = Object.freeze([
  {
    id: 'warrior',
    name: () => t('rp.arcana.warrior.name', 'The Warrior'),
    image: () => t('rp.arcana.warrior.image', 'A figure in dented steel, sword lowered, standing in a field of broken spears.'),
    past: () => t('rp.arcana.warrior.past', 'You were shaped by a fight you did not choose. The scar remembers what the mind has set aside.'),
    present: () => t('rp.arcana.warrior.present', 'Stand your ground. Something is testing whether your strength is a wall or only a door.'),
    future: () => t('rp.arcana.warrior.future', 'A challenge rides toward you. Meet it early, before it has chosen its own ground.'),
  },
  {
    id: 'mage',
    name: () => t('rp.arcana.mage.name', 'The Mage'),
    image: () => t('rp.arcana.mage.image', 'A robed woman holds a star between two fingers. Her shadow is reading a book.'),
    past: () => t('rp.arcana.mage.past', 'Someone once taught you more than they meant to. That lesson is still unfolding.'),
    present: () => t('rp.arcana.mage.present', 'This is a matter of knowing, not of force. Read before you sign; study before you strike.'),
    future: () => t('rp.arcana.mage.future', 'Power comes within reach. It will ask what you are willing to forget in order to hold it.'),
  },
  {
    id: 'thief',
    name: () => t('rp.arcana.thief.name', 'The Thief'),
    image: () => t('rp.arcana.thief.image', "A hooded figure with one hand in a stranger's purse and the other raised in friendly greeting."),
    past: () => t('rp.arcana.thief.past', 'Something was taken from you, or by you. Either way, the account is not yet settled.'),
    present: () => t('rp.arcana.thief.present', 'Luck walks beside you, but it has light fingers. Mind what you carry.'),
    future: () => t('rp.arcana.thief.future', 'A door will open and close within a breath. Be quick or be honest - rarely both.'),
  },
  {
    id: 'serpent',
    name: () => t('rp.arcana.serpent.name', 'The Serpent'),
    image: () => t('rp.arcana.serpent.image', 'A snake made of stars, coiled about the sky, one eye open.'),
    past: () => t('rp.arcana.serpent.past', 'You slipped free of a fate that was meant for you. It has not stopped looking.'),
    present: () => t('rp.arcana.serpent.present', 'Nothing here is quite as it is told. Trust the silence between the words.'),
    future: () => t('rp.arcana.serpent.future', 'A danger and a gift arrive in the same skin. You will not know which until it bites.'),
  },
  {
    id: 'lady',
    name: () => t('rp.arcana.lady.name', 'The Lady'),
    image: () => t('rp.arcana.lady.image', 'A woman in a green cloak, a shield resting at her feet, offering her open hand.'),
    past: () => t('rp.arcana.lady.past', 'You were kept safe by someone who asked for nothing. Their kindness guards you still.'),
    present: () => t('rp.arcana.lady.present', 'Patience is armour now. Endure, and the storm will spend itself against you.'),
    future: () => t('rp.arcana.lady.future', 'A gentle hand will reach for yours. Take it, and you will carry more than you could alone.'),
  },
  {
    id: 'steed',
    name: () => t('rp.arcana.steed.name', 'The Steed'),
    image: () => t('rp.arcana.steed.image', 'A grey horse racing beneath a crescent moon, its saddle empty.'),
    past: () => t('rp.arcana.steed.past', 'You left somewhere in a hurry. Part of you is still on that road.'),
    present: () => t('rp.arcana.steed.present', 'Move. Whatever waits for you will not wait long.'),
    future: () => t('rp.arcana.steed.future', 'A long road opens. The journey will matter more than the place the map says it ends.'),
  },
  {
    id: 'lord',
    name: () => t('rp.arcana.lord.name', 'The Lord'),
    image: () => t('rp.arcana.lord.image', 'A man in red armour presses a hand to a wound that has already begun to close.'),
    past: () => t('rp.arcana.lord.past', 'An old hurt healed crooked. You have been walking around it for years.'),
    present: () => t('rp.arcana.lord.present', 'Authority is offered, and a weight comes with it. You may carry both, but not lightly.'),
    future: () => t('rp.arcana.lord.future', 'You will mend what others thought broken. It will cost a piece of your own armour.'),
  },
  {
    id: 'apprentice',
    name: () => t('rp.arcana.apprentice.name', 'The Apprentice'),
    image: () => t('rp.arcana.apprentice.image', 'A youth bent over a guttering candle, ink on their fingers and a smile on their mouth.'),
    past: () => t('rp.arcana.apprentice.past', 'You were once a beginner, eager and foolish. That fool was wiser than you allow.'),
    present: () => t('rp.arcana.apprentice.present', 'You know less than you think, and you can learn more than you fear.'),
    future: () => t('rp.arcana.apprentice.future', 'A teacher is coming, though they will not be wearing the robes of one.'),
  },
  {
    id: 'atronach',
    name: () => t('rp.arcana.atronach.name', 'The Atronach'),
    image: () => t('rp.arcana.atronach.image', 'A hulking shape of stone and flame, drinking lightning from a cup.'),
    past: () => t('rp.arcana.atronach.past', 'You took in more than you gave. The store of it is in you still, waiting.'),
    present: () => t('rp.arcana.atronach.present', 'Your strength is drawn from others. Mind whose fire you are spending.'),
    future: () => t('rp.arcana.atronach.future', 'Something you take into yourself will change you. Choose what you let in.'),
  },
  {
    id: 'ritual',
    name: () => t('rp.arcana.ritual.name', 'The Ritual'),
    image: () => t('rp.arcana.ritual.image', 'Three priests about an altar under a full moon, hands joined, faces hooded.'),
    past: () => t('rp.arcana.ritual.past', 'A vow was spoken in your name, or on your behalf. It binds you yet.'),
    present: () => t('rp.arcana.ritual.present', 'Old forms have power. Do the thing properly, and it will stay done.'),
    future: () => t('rp.arcana.ritual.future', 'A ceremony awaits - a wedding, a burial, an oath. You will leave it changed.'),
  },
  {
    id: 'lover',
    name: () => t('rp.arcana.lover.name', 'The Lover'),
    image: () => t('rp.arcana.lover.image', 'Two figures beneath one cloak. One looks at the other; the other looks away.'),
    past: () => t('rp.arcana.lover.past', 'Your heart was given once, and not entirely returned.'),
    present: () => t('rp.arcana.lover.present', 'Desire clouds the road. Ask whether you want the person, or only the wanting.'),
    future: () => t('rp.arcana.lover.future', 'A meeting is coming that will feel like remembering someone you have never known.'),
  },
  {
    id: 'shadow',
    name: () => t('rp.arcana.shadow.name', 'The Shadow'),
    image: () => t('rp.arcana.shadow.image', 'A cloaked shape without a face, standing just where the lamplight gives out.'),
    past: () => t('rp.arcana.shadow.past', 'There is a thing you did unseen. It has grown in the dark since.'),
    present: () => t('rp.arcana.shadow.present', 'Keep out of the light a little longer. Not everything must be announced.'),
    future: () => t('rp.arcana.shadow.future', 'Someone who prefers not to be seen is watching you. In time, they will ask a favour.'),
  },
  {
    id: 'tower',
    name: () => t('rp.arcana.tower.name', 'The Tower'),
    image: () => t('rp.arcana.tower.image', 'A tower of black stone, its door standing open, its top lost in cloud.'),
    past: () => t('rp.arcana.tower.past', 'You built walls for good reasons. Some of them have outlasted the reasons.'),
    present: () => t('rp.arcana.tower.present', 'Every lock has its key, and you are holding one. Look at what is in your hand.'),
    future: () => t('rp.arcana.tower.future', 'A sealed place will open to you. What waits inside was locked away for a reason.'),
  },
  {
    id: 'masser',
    name: () => t('rp.arcana.masser.name', 'Masser'),
    image: () => t('rp.arcana.masser.image', 'The red moon, swollen and low, staining the rooftops the colour of wine.'),
    past: () => t('rp.arcana.masser.past', 'A passion once ruled you. Its tide has gone out, but the shore still bears the marks.'),
    present: () => t('rp.arcana.masser.present', 'Feeling runs high and hot. Decide nothing while the red moon is in your blood.'),
    future: () => t('rp.arcana.masser.future', 'A night of fire is coming. Anger or love - it will be hard to tell them apart.'),
  },
  {
    id: 'secunda',
    name: () => t('rp.arcana.secunda.name', 'Secunda'),
    image: () => t('rp.arcana.secunda.image', 'The pale moon, small and silver, held still in a black pond.'),
    past: () => t('rp.arcana.secunda.past', 'You learned to be calm when calm was all you had. It served you well.'),
    present: () => t('rp.arcana.secunda.present', 'Look to what is quiet. The truth is the thing nobody is shouting.'),
    future: () => t('rp.arcana.secunda.future', 'Clarity is coming, cold and clean. You will see a familiar face truly for the first time.'),
  },
  {
    id: 'dragon',
    name: () => t('rp.arcana.dragon.name', 'The Dragon'),
    image: () => t('rp.arcana.dragon.image', 'A golden dragon whose coils become the hours of a great clock.'),
    past: () => t('rp.arcana.dragon.past', 'Time has bent around you once already. You may not remember it.'),
    present: () => t('rp.arcana.dragon.present', 'Now is the hinge. What you do today will be told as if it were always going to happen.'),
    future: () => t('rp.arcana.dragon.future', 'An ending will circle round to become a beginning. Do not mourn too soon.'),
  },
  {
    id: 'scroll',
    name: () => t('rp.arcana.scroll.name', 'The Elder Scroll'),
    image: () => t('rp.arcana.scroll.image', 'A scroll unrolled across the whole card. Its writing is different every time it is read.'),
    past: () => t('rp.arcana.scroll.past', 'Your past is not settled. Others remember it in ways you would not recognise.'),
    present: () => t('rp.arcana.scroll.present', 'Many futures are written at once. You hold the pen, even if your hand shakes.'),
    future: () => t('rp.arcana.scroll.future', 'Prophecy brushes against you. It will come true, and not in the way you expect.'),
  },
  {
    id: 'hist',
    name: () => t('rp.arcana.hist.name', 'The Hist'),
    image: () => t('rp.arcana.hist.image', 'A vast tree in black swamp water, its sap glowing amber in the dark.'),
    past: () => t('rp.arcana.hist.past', 'Your roots run deeper than your memory. Something of your people speaks through you.'),
    present: () => t('rp.arcana.hist.present', 'Be as patient as the old trees. Growth is happening beneath the mud.'),
    future: () => t('rp.arcana.hist.future', 'You will be asked to belong to something larger. The price is a little of yourself.'),
  },
  {
    id: 'wheel',
    name: () => t('rp.arcana.wheel.name', 'The Wheel'),
    image: () => t('rp.arcana.wheel.image', 'Eight spokes and sixteen shadows, turning about a hollow hub.'),
    past: () => t('rp.arcana.wheel.past', 'What rose has fallen and what fell has risen. You have stood on both sides of the turn.'),
    present: () => t('rp.arcana.wheel.present', 'The world is in motion. Hold to the spoke, not the rim.'),
    future: () => t('rp.arcana.wheel.future', 'Fortune turns. Whoever stands highest now should watch the ground.'),
  },
  {
    id: 'brass',
    name: () => t('rp.arcana.brass.name', 'The Brass God'),
    image: () => t('rp.arcana.brass.image', 'A walking giant of brass and gears, its face empty, its fist raised over a city.'),
    past: () => t('rp.arcana.brass.past', 'You were once a tool in greater hands. You are more than that now.'),
    present: () => t('rp.arcana.brass.present', 'Great powers are moving about the Iliac Bay. Keep your feet, and keep your counsel.'),
    future: () => t('rp.arcana.brass.future', 'Someone will offer you a power that is not alive. Every crown it wins is hollow.'),
  },
  {
    id: 'madgod',
    name: () => t('rp.arcana.madgod.name', 'The Madgod'),
    image: () => t('rp.arcana.madgod.image', 'A grinning man in motley: one half of him high summer, the other half hoarfrost.'),
    past: () => t('rp.arcana.madgod.past', 'Something that made no sense at the time made you who you are.'),
    present: () => t('rp.arcana.madgod.present', 'Laugh. The sensible road is closed, and the absurd one has a door ajar.'),
    future: () => t('rp.arcana.madgod.future', 'Chaos is coming to supper. Set an extra place and it may behave.'),
  },
  {
    id: 'ghostking',
    name: () => t('rp.arcana.ghostking.name', 'The Ghost King'),
    image: () => t('rp.arcana.ghostking.image', "A crowned spectre on Daggerfall's walls, his mouth open on a word nobody hears."),
    past: () => t('rp.arcana.ghostking.past', 'An unfinished matter of the dead touches your story. Someone still waits to be named.'),
    present: () => t('rp.arcana.ghostking.present', 'Listen for what is not said. A secret wants a living mouth to tell it.'),
    future: () => t('rp.arcana.ghostking.future', 'A debt of justice is coming due. You may be the one who settles it.'),
  },
]);

export const ARCANA_COUNT = ARCANA.length;
export const SPREAD_SIZE = 3;
/** @param {string} id */
export const arcanumOf = (id) => ARCANA.find((a) => a.id === id) ?? null;

/** Three different cards, drawn with `rand` (0 <= rand() < 1). Answers their ids, Past then Present then Future.
 *  @param {() => number} rand */
export function drawSpread(rand) {
  const deck = ARCANA.map((a) => a.id);
  const out = [];
  for (let i = 0; i < SPREAD_SIZE; i++) out.push(deck.splice(Math.min(deck.length - 1, Math.floor(rand() * deck.length)), 1)[0]);
  return out;
}

/** The places in the spread, and a word on the whole when two cards speak to each other.
 *  @returns {Array<{ key: 'past'|'present'|'future', label: () => string }>} */
export const SPREAD_PLACES = Object.freeze([
  { key: /** @type {const} */ ('past'), label: () => t('rp.fortune.past', 'Past') },
  { key: /** @type {const} */ ('present'), label: () => t('rp.fortune.present', 'Present') },
  { key: /** @type {const} */ ('future'), label: () => t('rp.fortune.future', 'Future') },
]);

/** @param {string[]} ids */
export function spreadOmen(ids) {
  const has = (/** @type {string} */ id) => ids.includes(id);
  if (has('masser') && has('secunda')) return t('rp.fortune.omen.moons', 'Both moons in one spread. Expect a night of strange luck, and keep a lamp lit.');
  if (has('lover') && has('serpent')) return t('rp.fortune.omen.loverSerpent', 'The Lover beside the Serpent: a sweet word with a sting in it. Listen twice.');
  if (has('thief') && has('shadow')) return t('rp.fortune.omen.thiefShadow', 'The Thief walks with the Shadow. What is hidden will stay hidden - for a price.');
  if (has('warrior') && has('lady')) return t('rp.fortune.omen.warriorLady', 'Sword and shield together. You will not stand alone when it matters.');
  if (has('dragon') && has('scroll')) return t('rp.fortune.omen.dragonScroll', 'The Dragon and the Scroll. Something about you is already written in the stars; read it carefully.');
  return null;
}
