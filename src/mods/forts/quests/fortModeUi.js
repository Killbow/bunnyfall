// BUNNYFALL: Forts of Daggerfall, the mode host's side of the fort people: the Marshal's click, the Bounty Warden's
// window and the UI the fort quests borrow (setFortQuestUi). Kept here so worldModes.js keeps two calls.

import { ActionTextBox } from '../../../ui/actionText.js';
import { ChoiceWindow } from '../../../ui/talkWindow.js';
import { ServiceFlowWindow } from '../../../ui/guildServiceWindows.js';
import { bountyWardenView } from '../people/bountyWarden.js';
import { offerMarshal } from './fortQuestOffers.js';
import { setFortQuestUi } from './fortQuestWorld.js';
import { promisedHead } from './fortQuestActions.js';
import { MARSHAL_NO_WORK } from './fortQuestLaw.js';

/**
 * @param {{ questBridge: any, townTalk: any, mount: (w: any) => void, close: (w: any) => void, offerReady: () => boolean,
 *   sceneCtx: (pn: any) => any, inRoom: (pn: any) => boolean, openStaticNpc: (pn: any, o: any) => void,
 *   wordsFirst: { hold: (fn: () => void) => boolean } }} d
 */
export function createFortModeUi(d) {
  const { questBridge, townTalk, mount } = d;
  /** An offer step the fort quests made, in the offer window. */
  function showOffer(step) {
    const boxes = questBridge?.offerBoxes(step, (id) => townTalk?.lines?.(id) ?? []) ?? [];
    if (!boxes.length || !d.offerReady()) return false;
    let win = null;
    win = new ServiceFlowWindow(boxes, { onClose: () => d.close(win) });
    mount(win);
    return true;
  }
  setFortQuestUi({
    box: (text) => mount(new ActionTextBox(String(text).split('\n'))),
    ask: (text, yes) => mount(new ChoiceWindow({ lines: String(text).split('\n'), options: [
      { code: 'KeyY', label: 'Y - Yes', action: () => yes() }, { code: 'KeyN', label: 'N - No', action: () => {} }, { code: 'Escape', label: undefined, action: () => {} }] })),
    pick: (options, picked) => mount(new ChoiceWindow({ lines: [], options: [
      ...options.map((label, i) => ({ code: `Digit${i + 1}`, label: `${i + 1} - ${label}`, action: () => picked(i) })), { code: 'Escape', label: undefined, action: () => {} }] })),
    offer: (step) => showOffer(step),
  });
  return {
    /** The Marshal: his running quest's words when he is its questor, else his next fort quest (fortQuestOffers.js). */
    marshalClick(pn) {
      const npcData = questBridge.clickNpc(pn, d.sceneCtx(pn));
      if (questBridge.machine?.isLastNPCClickedAnActiveQuestor?.()) {
        // the click's tick runs before the talk window pauses the world (questClickFirst.js), as for any questor
        const talk = () => { if (d.inRoom(pn)) d.openStaticNpc(pn, { clicked: npcData }); };
        if (!d.wordsFirst.hold(talk)) talk();
        return;
      }
      const step = offerMarshal({ questBridge, factionId: 0, name: pn.editorPerson?.name ?? '' });
      if (!step || !showOffer(step)) mount(new ActionTextBox([MARSHAL_NO_WORK]));
    },
    /** The Bounty Warden buys fort lords' heads (people/bountyWarden.js). */
    wardenClick(entity) {
      townTalk?.showOverlay?.(new ChoiceWindow(bountyWardenView(entity, {
        promised: (h) => promisedHead(h, questBridge?.machine?.quests?.values?.() ?? []),
        done: (note) => townTalk?.showOverlay?.(new ActionTextBox([note])),
      })));
    },
  };
}
