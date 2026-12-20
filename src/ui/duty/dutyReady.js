// @ts-check
// BUNNYFALL: the "Duty ready" call (systems/duty/dutyWiring.js): the duty's banner, the matched seats, and the time
// left to answer before the offer lapses (DUTY_READY_S). Resolves true for Commence, false otherwise.
import { openWindow, uiButton, uiMeter, h } from '../kit/kit.js';
import { DUTY_READY_S } from '../../net/duty/dutyLaw.js';
import { DUTY_TEXT } from '../../systems/duty/dutyWords.js';
import { dutyBannerBlock, dutySeats, dutyClock } from '../dutyFinderWindow.js';
import { mountDutyCss } from './dutyCss.js';

/** @param {{ id: number, duty: string, members: string[], at: number }} run @param {{ now?: () => number }} [o] */
export function openDutyReady(run, { now = () => Date.now() } = {}) {
  mountDutyCss();
  const left = () => DUTY_READY_S - (now() / 1000 - run.at);
  return new Promise((resolve) => {
    let answer = false;
    const meter = uiMeter({ value: left(), max: DUTY_READY_S, label: DUTY_TEXT.timeLeft() });
    const time = h('b', {}, dutyClock(left()));
    const yes = uiButton({ label: DUTY_TEXT.commence(), kind: 'primary', onPress: () => { answer = true; win.close('answered'); } });
    const no = uiButton({ label: DUTY_TEXT.later(), onPress: () => win.close('answered') });
    const win = openWindow({
      modal: true, size: 'md', title: DUTY_TEXT.readyTitle(), className: 'dfr', focus: yes,
      body: h('div', { class: 'df', data: { duty: run.duty } }, dutyBannerBlock(run.duty, DUTY_TEXT.ribbonReady()),
        h('div', { class: 'dfr-body' }, dutySeats(run.members.length),
          h('div', { class: 'dfr-time' }, h('span', {}, DUTY_TEXT.timeLeft()), time), meter.node)),
      foot: [no, yes],
      onClose: () => { clearInterval(tick); resolve(answer); },
    });
    const tick = setInterval(() => {
      const s = left();
      meter.set(s, DUTY_READY_S); time.textContent = dutyClock(s);
      if (s <= 0) win.close('lapsed');
    }, 1000);
  });
}
