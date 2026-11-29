// @ts-check
// Sky date for a minute of the event clock. Both are pure functions of the relay clock, so every client agrees.
// Off, an event minute is its own sky minute.
import { skyClassicMinutes, wallMsForSkyMinutes } from '../net/skyLaw.js';
import { wallMsForClassicMinutes, sharedClassicMinutes } from '../net/wire.js';

let _on = false;

export function setSkyCalendar(on) { _on = !!on; }
export const skyCalendarOn = () => _on;

export const skyMinuteOfEvent = (eventMinutes) => (_on && Number.isFinite(eventMinutes) ? skyClassicMinutes(wallMsForClassicMinutes(eventMinutes)) : eventMinutes);
export const skySecondsOfEvent = (eventSeconds) => (_on && Number.isFinite(eventSeconds) ? skyClassicMinutes(wallMsForClassicMinutes(eventSeconds / 60)) * 60 : eventSeconds);

export const skyOfEventLaw = (eventMinutes) => skyClassicMinutes(wallMsForClassicMinutes(eventMinutes));
export const eventOfSkyLaw = (skyMinutes) => sharedClassicMinutes(wallMsForSkyMinutes(skyMinutes));
export const eventMinuteOfSky = (skyMinutes) => (_on && Number.isFinite(skyMinutes) ? eventOfSkyLaw(skyMinutes) : skyMinutes);
