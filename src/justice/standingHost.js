import { ChoiceWindow } from '../ui/talkWindow.js';
import { challengeDue, noteChallenge, challengeFine, grantGrace, settleChallenge, isBanished } from './standing.js';
import { totalGoldAmount, deductGold, CRIMES, CRIME_NAMES, setLegalRepNotifier } from './court.js';
import { racialSuppressCrime } from '../afflictions/lycanthropy.js';
import { legalStandingWord } from './legalBands.js';
import { t } from '../ui/textManager.js';
import { isInvisible } from '../magic/effects.js';

export const STANDING_LOOK_MS = 1000;

export function createStandingWatch({
  playerEntity, townTalk, arrestFlow, cityGuards,
  guardPool, playerFeet, regionIndex, regionName = () => 'this region',
  ownNow, worldNow = ownNow,
  crimeResponse,
  onStreet = () => true,
  blocked = () => false,
  clock = () => performance.now(),
}) {
  let next = 0;
  let box = null;

  function frame() {
    const t = clock();
    if (t < next) return false;
    next = t + STANDING_LOOK_MS;
    if (box || !onStreet() || blocked()) return false;
    if (playerEntity.crimeCommitted || playerEntity.arrested || arrestFlow.inCourt()) return false;
    if ((playerEntity.health ?? 0) <= 0 || racialSuppressCrime(playerEntity)) return false;
    // An invisible player is nobody's face, and guardSeesPlayer checks only a line and a cone.
    if (isInvisible(playerEntity)) return false;
    const region = regionIndex();
    const clocks = { ownNow: ownNow(), worldNow: worldNow() };
    if (!challengeDue(playerEntity, region, clocks)) return false;
    if (!cityGuards.guardSeesPlayer({ playerFeet: playerFeet(), pool: guardPool() })) return false;
    noteChallenge(playerEntity, region, clocks.ownNow);
    open(region, clocks);
    return true;
  }

  function open(region, clocks) {
    const name = regionName(region);
    const banished = isBanished(playerEntity, region, clocks.worldNow);
    const fine = challengeFine(playerEntity, region, clocks);
    const canPay = totalGoldAmount(playerEntity) >= fine;
    const lines = [
      banished ? `Halt! You are banished from ${name}.` : `Halt! The watch of ${name} knows your face.`,
      canPay ? `Pay a fine of ${fine} gold${banished ? ' and be gone' : ''}, or come with me.` : 'You will come with me.',
    ];
    const answer = (fn) => () => { if (box !== win) return; box = null; fn(); };
    const options = [
      ...(canPay ? [{ code: 'KeyP', label: `P: pay ${fine} gold`, action: answer(() => {
        deductGold(playerEntity, fine);
        settleChallenge(playerEntity, region);
        grantGrace(playerEntity, region, ownNow());
        townTalk.say?.(`You pay the watch ${fine} gold.`);
      }) }] : []),
      { code: 'KeyS', label: 'S: come quietly', action: answer(() => { arrestFlow.surrenderToChallenge(); }) },
      { code: 'KeyR', label: 'R: refuse', action: answer(() => {
        playerEntity.crimeCommitted = CRIMES.Criminal_Conspiracy;
        crimeResponse();
      }) },
    ];
    const win = new ChoiceWindow({ lines, options });
    win.dispose = () => { if (box === win) box = null; };
    box = win;
    townTalk.showOverlay(win);
  }

  return { frame, get box() { return box; } };
}

export function installLegalNotices({ playerEntity, say, regionName = () => 'this region' }) {
  setLegalRepNotifier(({ player, regionIndex, after, delta, cause }) => {
    if (player !== playerEntity) return;
    say(legalNoticeLine({ name: regionName(regionIndex), after, delta, cause }));
  });
  return () => setLegalRepNotifier(null);
}

const SERVED_TEXT = 'Time served improves your standing in {name} ({by}). You are {word}.';

export function legalNoticeLine({ name, after, delta, cause }) {
  const word = legalStandingWord(after);
  const by = `${delta > 0 ? '+' : ''}${delta}`;
  switch (cause?.kind) {
    case 'crime': return `${CRIME_NAMES[cause.crime] ?? 'A crime'}: the law of ${name} thinks less of you (${by}). You are ${word}.`;
    case 'sentence': return `Your debt to ${name} is paid (${by}). You are ${word}.`;
    case 'acquittal': return `The court of ${name} clears your name (${by}). You are ${word}.`;
    case 'penance': return `Your penance is accepted in ${name} (${by}). You are ${word}.`;
    case 'served': return t('standing.notice.served', SERVED_TEXT, { name, by, word });
    case 'contract': return `${name} thanks you for your work (${by}). You are ${word}.`;
    case 'raid': return `${name} thanks you for its defense (${by}). You are ${word}.`;
    default: return `Your standing with the law of ${name} ${delta < 0 ? 'falls' : 'rises'} (${by}). You are ${word}.`;
  }
}
