// @ts-check
// What talking foes shout in a fight, drawn over their heads by foeBarks.js. Classic Daggerfall keeps human foes
// silent (MUTE_HUMAN_SOUNDS in characters/enemySounds.js); these written lines give them a voice without audio.
// Plain English strings, like the town lines in systems/livingWorld/lines.js.
import { MOBILE_TYPES as M } from '../characters/mobileTypes.js';

/** @typedef {'spot'|'hurt'|'low'|'taunt'|'winning'|'pacified'|'death'} BarkEvent */
/** @typedef {'fighter'|'rogue'|'caster'|'orc'|'vampire'|'lich'|'daedra'} BarkVoice */

const S = (/** @type {string[]} */ ...lines) => Object.freeze(lines);

/** @type {Readonly<Record<number, BarkVoice>>} */
export const BARK_VOICES = Object.freeze({
  [M.Warrior]: 'fighter', [M.Knight]: 'fighter', [M.Barbarian]: 'fighter', [M.Monk]: 'fighter',
  [M.Archer]: 'fighter', [M.Ranger]: 'fighter', [M.Spellsword]: 'fighter',
  [M.Thief]: 'rogue', [M.Burglar]: 'rogue', [M.Rogue]: 'rogue', [M.Acrobat]: 'rogue',
  [M.Assassin]: 'rogue', [M.Nightblade]: 'rogue', [M.Bard]: 'rogue',
  [M.Mage]: 'caster', [M.Battlemage]: 'caster', [M.Sorcerer]: 'caster', [M.Healer]: 'caster',
  [M.Orc]: 'orc', [M.OrcSergeant]: 'orc', [M.OrcShaman]: 'orc', [M.OrcWarlord]: 'orc',
  [M.Vampire]: 'vampire', [M.VampireAncient]: 'vampire',
  [M.Lich]: 'lich', [M.AncientLich]: 'lich',
  [M.FrostDaedra]: 'daedra', [M.FireDaedra]: 'daedra', [M.Daedroth]: 'daedra', [M.DaedraSeducer]: 'daedra', [M.DaedraLord]: 'daedra',
});

/** @type {Readonly<Record<BarkVoice, Readonly<Record<BarkEvent, readonly string[]>>>>} */
export const FOE_BARKS = Object.freeze({
  fighter: Object.freeze({
    spot: S(
      'You there! Stop!', 'Draw your weapon!', 'Looking for a fight? You found one.', 'Over here! We\'ve got company!',
      'Wrong road, traveler.', 'I\'ve been waiting all day for this.', 'Stand and fight!', 'Another one? Fine.',
      'You picked the wrong camp.', 'On your guard!', 'Come on, then!', 'Steel out, lads!',
    ),
    hurt: S(
      'Is that all?', 'Lucky strike.', 'You\'ll pay for that!', 'I\'ve had worse from my sister.', 'Ow! Right, that\'s it!',
      'Not bad.', 'You\'ll bleed for that.', 'Hah! Again!', 'That one stung.', 'Keep swinging. I\'m still here.',
    ),
    low: S(
      'I\'m not done yet!', 'Just a scratch. Just a scratch.', 'Somebody help me!', 'You won\'t take me alive!',
      'I can still fight!', 'Gods, that hurts.', 'Back off! Back off!', 'I need a healer!',
    ),
    taunt: S(
      'You fight like a farmer.', 'Getting tired?', 'Hold still!', 'I\'ve killed better than you before breakfast.',
      'Your armor won\'t save you.', 'Stop dancing and fight!', 'You\'re slower than you look.', 'Here it comes!',
      'Come closer.', 'Is that a sword or a butter knife?',
    ),
    winning: S(
      'You\'re finished.', 'Down you go!', 'Look at you. Barely standing.', 'Say your prayers.',
      'Give up. It\'s over.', 'One more and you\'re done.', 'Not so brave now.',
    ),
    pacified: S(
      'Fine. Go on, then.', 'Not worth the trouble.', 'You\'re lucky I\'m in a good mood.', 'Walk on. I didn\'t see you.',
      'Keep your coin. And your life.',
    ),
    death: S('Tell my... mother...', 'Not like this.', 'You got me.', 'Ugh...', 'Should have stayed home.', 'Well fought...'),
  }),
  rogue: Object.freeze({
    spot: S(
      'Well, well. Fresh meat.', 'Your purse or your life.', 'Easy now. Hand it over.', 'Didn\'t think anyone would find us here.',
      'Someone\'s lost.', 'Nice boots. I\'ll take those.', 'Look what walked in.', 'Quiet, now. No one has to hear you.',
      'You saw nothing. Too late now.', 'Grab them!', 'Nobody leaves.', 'Hello, little rabbit.',
    ),
    hurt: S(
      'Hey! That\'s cheating!', 'Ow! You little...', 'That\'s going to scar.', 'Cheap shot!', 'Watch the face!',
      'You\'ll regret that.', 'Ooh, sharp.', 'Not the face!',
    ),
    low: S(
      'Wait, wait! We can talk about this!', 'This isn\'t worth the coin!', 'This wasn\'t the plan!', 'Keep the purse, keep it!',
      'No more, no more!', 'Somebody cover me!', 'They didn\'t pay me enough for this.',
    ),
    taunt: S(
      'Too slow.', 'Over here!', 'Can\'t catch what you can\'t see.', 'Your pockets look heavy.', 'Missed me!',
      'Is that your best?', 'I\'ll carve my name in you.', 'Keep turning around.',
    ),
    winning: S(
      'Almost done. Hold still.', 'I\'ll take that purse now.', 'Shh. Lie down.', 'Your loot\'s mine now.',
      'Nothing personal. Well, a little.', 'Easy money.',
    ),
    pacified: S(
      'All right, all right. We never met.', 'Go. I\'ll find someone easier.', 'You\'re no fun.', 'Fine. Off you go.',
      'Not today, then.',
    ),
    death: S('Should have... run...', 'Cursed... luck...', 'Worth... a try...', 'Gah...', 'Keep... the gold...'),
  }),
  caster: Object.freeze({
    spot: S(
      'An intruder! How tiresome.', 'You\'ll make a fine experiment.', 'Leave now, or burn.', 'You dare disturb my work?',
      'Ah. A test subject.', 'I see you.', 'Who let you in here?', 'You should not have come.',
      'Stand still. This won\'t take long.', 'I\'ve been practicing this one.',
    ),
    hurt: S(
      'My concentration!', 'You brute!', 'How dare you!', 'You ruined my robes!', 'A minor setback.',
      'Ugh. Physical violence. How crude.', 'That was a mistake.', 'Pain is only a lesson.',
    ),
    low: S(
      'My magicka is failing!', 'Stay back! Stay back!', 'This can\'t be happening.', 'No, not yet. My work!',
      'Gods, my head.', 'I need more time!',
    ),
    taunt: S(
      'Feel the power of the arcane!', 'Your blade means nothing.', 'Burn!', 'You understand nothing of magic.',
      'Hold still while I aim.', 'Such a short life you lead.', 'Let\'s see you dodge this.', 'Fascinating. You\'re still alive.',
    ),
    winning: S(
      'Your strength is spent.', 'Don\'t worry. I\'ll take good notes.', 'It\'s over. Accept it.', 'You\'ll fit nicely in a jar.',
      'Kneel.', 'The end comes now.',
    ),
    pacified: S(
      'Very well. I\'ve no time for you.', 'Go away. I\'m busy.', 'Hm. Not worth the magicka.', 'Leave me to my studies.',
      'Another day, perhaps.',
    ),
    death: S('My research...', 'Impossible...', 'I was so close...', 'The light... it fades...', 'Not... yet...'),
  }),
  orc: Object.freeze({
    spot: S(
      'Kill it!', 'Fresh blood!', 'Orsinium sends its greetings!', 'You smell like a city.', 'Food walks in!',
      'Smash it!', 'A fight! Finally!', 'Grab your axe!', 'You came to die, little one?',
    ),
    hurt: S(
      'Hah! Good!', 'More! Hit harder!', 'That tickles.', 'Grr!', 'You hit like a Breton!', 'Now I am angry.', 'Raaah!',
    ),
    low: S(
      'Not done! Not done!', 'You fight well. For a soft one.', 'Malacath, give me strength!', 'I will not fall!',
      'Ugh... still standing!',
    ),
    taunt: S(
      'I will wear your skull!', 'Weak! So weak!', 'Run, little one!', 'Strong hit coming!', 'Ha! Too small!',
      'I crush you!', 'Come closer. I bite.',
    ),
    winning: S('Fall down!', 'Ha! You are done!', 'Nothing left in you.', 'Good fight. Now die.', 'Your bones are mine!'),
    pacified: S('Hmph. Go away.', 'You are not worth it.', 'Go. Before I change my mind.', 'Fine. Another day.'),
    death: S('Malacath... take me...', 'Good... fight...', 'Hrrk...', 'Strong... one...'),
  }),
  vampire: Object.freeze({
    spot: S(
      'I smell you.', 'Warm blood, so late at night.', 'Come closer. I won\'t bite. Much.', 'How kind of you to visit.',
      'Your heart beats so loudly.', 'Such a fragile thing.', 'You look delicious.', 'Another for the feast.',
    ),
    hurt: S(
      'You dare?', 'That was rude.', 'I\'ll remember that.', 'Pain. How nostalgic.', 'Insolent cattle!', 'Hsss!',
    ),
    low: S(
      'No... I have lived too long to die like this.', 'The hunger... I need blood!', 'You will pay for this, mortal!',
      'Stay away from me!',
    ),
    taunt: S(
      'I have all night.', 'You\'re only delaying the inevitable.', 'Your blood sings to me.', 'Run, if you like. I enjoy the chase.',
      'Tired already? Mortals.', 'Let me look at you.',
    ),
    winning: S('There, there. Rest.', 'Your heart is slowing.', 'Hush now. Let me drink.', 'Sweet dreams, mortal.'),
    pacified: S('Go. I\'ve eaten tonight.', 'Leave, before I\'m hungry again.', 'You amuse me. Go.', 'Another night, then.'),
    death: S('The sun... no...', 'Centuries... gone...', 'Ashes...', 'Curse... you...'),
  }),
  lich: Object.freeze({
    spot: S(
      'Who dares enter my tomb?', 'The living. How quaint.', 'Your soul will serve me.', 'Kneel before your end.',
      'I was old when your kingdom was young.', 'More bones for my halls.', 'You walk among the dead.',
    ),
    hurt: S('Futile.', 'You cannot harm what is already dead.', 'Insect.', 'A pinprick.', 'You only anger me.'),
    low: S('No! My phylactery!', 'This cannot be!', 'I will return!', 'You know not what you do!'),
    taunt: S(
      'Your flesh is weak.', 'Death is patient. So am I.', 'Every breath you take is borrowed.', 'Join my servants.',
      'Your gods will not hear you here.',
    ),
    winning: S('Your life ends here.', 'Feel the cold of the grave.', 'Lie down with the dead.', 'Soon you will serve me.'),
    pacified: S('Go. Your death will keep.', 'Leave my tomb. Now.', 'I have no use for you. Yet.'),
    death: S('Ages... undone...', 'I... will... return...', 'The dark... calls...', 'No...'),
  }),
  daedra: Object.freeze({
    spot: S(
      'A mortal! How delightful.', 'You wandered too far from home.', 'Your soul smells of fear.', 'My master will want you.',
      'Come, little mortal.', 'Oblivion opens for you.', 'Play with me.',
    ),
    hurt: S('Amusing.', 'You will suffer for that.', 'Mortal steel. How quaint.', 'Ha! Again!', 'You bore me.'),
    low: S('This flesh fails me.', 'I will return, mortal.', 'You cannot truly kill me!', 'Curse this weak body!'),
    taunt: S(
      'Your screams will be lovely.', 'Is this all Tamriel offers?', 'Dance for me.', 'Your gods abandoned you.',
      'I have fought for a thousand years.', 'Pathetic.',
    ),
    winning: S('Kneel, mortal.', 'Your soul is mine.', 'The game is over.', 'Oblivion awaits you.'),
    pacified: S('Run along, mortal.', 'You are beneath me.', 'Go. I will find better sport.'),
    death: S('I... will... return...', 'Back to Oblivion...', 'This is not... the end...', 'Mortal...'),
  }),
});

/** @param {number} mobileType
 * @returns {BarkVoice | null} */
export const barkVoiceOf = (mobileType) => BARK_VOICES[mobileType] ?? null;
