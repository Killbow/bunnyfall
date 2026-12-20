// @ts-check
// BUNNYFALL: the Duty Finder's window, opened by the Hunters' Lodge clerk (guilds/bunnyServices.js). It lists the
// duties, the day's runs left, the party's ticket and a matched run. Built from the kit; what the buttons ask of the
// service comes from systems/duty/dutyHost.js. Card: tools/codex/cards/duty-finder.md.
import { openWindow, uiButton, uiPanel, uiNote, uiChip, uiEmpty, uiLoading, h, toast, UI } from './kit/kit.js';
import { DUTIES, dutyOf } from '../net/duty/dutyLaw.js';
import { DUTY_TEXT, dutyName, dutyBlurb } from '../systems/duty/dutyWords.js';

/** @param {{ host: any, party: () => { leads: boolean, members: string[] } | null }} o */
export function openDutyFinderWindow({ host, party }) {
  const body = h('div', { class: 'duty-body' }, uiLoading());
  const win = openWindow({ title: DUTY_TEXT.title(), body, size: 'md' });
  /** Runs a button's ask and says a refusal. @param {() => Promise<any>} ask */
  const act = (ask) => ask().then((r) => { if (r && r.ok === false) toast(DUTY_TEXT.refusal(r.error)); else draw(); return !!r?.ok; });

  function draw() {
    const s = host.state();
    body.replaceChildren();
    if (!s) { body.append(uiEmpty(DUTY_TEXT.refusal(undefined))); return; }
    const p = party();
    body.append(uiPanel({ note: DUTY_TEXT.sub() },
      h('p', {}, uiChip(DUTY_TEXT.runsLeft(s.left, s.max), s.left > 0 ? 'good' : 'bad')),
      s.left <= 0 ? uiNote(DUTY_TEXT.spent()) : null,
      uiNote(p && p.members.length > 1 ? DUTY_TEXT.party(p.members.length) : DUTY_TEXT.solo())));
    const run = s.run;
    if (run && (run.offered || run.entered)) {
      const name = dutyName(run.duty), here = host.inRun();
      const panel = uiPanel({ heading: name });
      if (here) panel.append(uiNote(DUTY_TEXT.inRun(name)), uiButton({ label: DUTY_TEXT.leaveRun(), kind: 'danger', onPress: () => { host.leaveRun(); win.close(); } }));
      else if (run.offered) panel.append(uiNote(DUTY_TEXT.ready(name, run.members.length)), uiButton({ label: DUTY_TEXT.enter(), kind: 'primary', onPress: () => act(() => host.enter(run)).then((ok) => { if (ok) win.close(); }) }));
      else panel.append(uiNote(DUTY_TEXT.backIn(name)), uiButton({ label: DUTY_TEXT.goBack(), onPress: () => act(() => host.enter(run)).then((ok) => { if (ok) win.close(); }) }));
      body.append(panel);
    }
    const ticket = s.ticket;
    if (ticket) {
      const panel = uiPanel({ heading: DUTY_TEXT.queued(dutyName(ticket.duty), ticket.members.length) });
      if (ticket.fill) panel.append(uiNote(DUTY_TEXT.queuedFill()));
      panel.append(h('div', { class: UI.bar },
        ticket.fill ? uiButton({ label: DUTY_TEXT.goAsWeAre(), kind: 'primary', onPress: () => act(() => host.goNow()) }) : null,
        uiButton({ label: DUTY_TEXT.leaveQueue(), onPress: () => act(() => host.leaveQueue()) })));
      body.append(panel);
    }
    for (const d of DUTIES) {
      const duty = dutyOf(d.key);
      if (!duty) continue;
      const note = [DUTY_TEXT.level(duty.level), DUTY_TEXT.bosses(duty.bosses.length), s.waiting?.[d.key] ? DUTY_TEXT.waiting(s.waiting[d.key]) : null].filter(Boolean).join(' · ');
      const busy = !!ticket || !!(run && run.offered) || s.left <= 0;
      body.append(uiPanel({ heading: dutyName(d.key), note },
        uiNote(dutyBlurb(d.key)),
        h('div', { class: UI.bar },
          uiButton({ label: DUTY_TEXT.queue(), title: DUTY_TEXT.queueHint(), disabled: busy, onPress: () => act(() => host.queue(d.key, true)) }),
          uiButton({ label: DUTY_TEXT.goAsWeAre(), title: DUTY_TEXT.goAsWeAreHint(), disabled: busy, onPress: () => act(() => host.queue(d.key, false)) }))));
    }
  }

  const unwatch = host.watch(() => { if (win.isOpen()) draw(); });
  void host.refresh().then(draw).catch(() => body.replaceChildren(uiEmpty(DUTY_TEXT.refusal(undefined))));
  const close = win.close;
  return { ...win, close: () => { unwatch(); close(); } };
}
