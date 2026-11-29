import { ActionTextBox } from './actionText.js';
import { statusInfoRows, healthStatusRows } from './healthStatus.js';
import { survivalStatusRows } from '../systems/survival/status.js';
import { survivalRules } from '../systems/survival/switch.js';
import { statusReadoutHint, holdStatusReadout, forgetStatusReadout, closeStatusReadout } from './statusReadout.js';

export class StatusReadout extends ActionTextBox {
  constructor(lines) {
    super(lines, { pauseWhileOpen: false, noticeHint: statusReadoutHint() });
  }

  input(...a) { super.input(...a); if (this.done) forgetStatusReadout(this); }
  dispose() { super.dispose(); forgetStatusReadout(this); }

  // A click is the world's swing while the world runs, so the readout leaves it to the host.
  click() { return false; }

  // A readout left for another window closes on return, or the pause latch stays up with nothing on screen.
  onReturn() { this.input(); }
}

export function statusReadoutRows({ lines, macroContext = null, entity, survival = null }) {
  const rows = [
    ...statusInfoRows(lines, macroContext),
    '',
    ...healthStatusRows(entity, lines),
  ];
  if (survival) rows.push('', ...survivalStatusRows(entity, survival.minutes, { rules: survivalRules(), ...survival }));
  return rows;
}

export function toggleStatusReadout({ mount, drop = null, ...rows }) {
  if (closeStatusReadout()) return false;
  const box = new StatusReadout(statusReadoutRows(rows));
  holdStatusReadout(box, drop);
  mount(box);
  return true;
}
