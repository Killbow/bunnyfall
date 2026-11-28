// @ts-check
import { call } from './accountClient.js';
import { LOST_FINAL } from './lostLaw.js';

export const lostCall = (io, { day, pieces }) => call(io, '/v1/post/lost', { day, pieces });

/** @returns {'ok'|'refused'|'later'} */
export const lostAnswerOf = (/** @type {any} */ r) => (r?.ok ? 'ok' : LOST_FINAL.includes(r?.error) ? 'refused' : 'later');

/** @param {{ box: () => any, say?: (text: string) => void }} o */
export function lostSpoilsMail({ box, say = () => {} }) {
  return {
    ready: () => box()?.state === 'ready',
    /** @param {{ day: any, pieces: Array<{ i: number, item: any }> }} o */
    async send(o) {
      const io = box()?.ioOf?.() ?? null;
      if (!io?.secret) return /** @type {'later'} */ ('later');
      return lostAnswerOf(await lostCall(io, o));
    },
    sent: () => { box()?.refresh?.()?.catch?.(() => {}); },
    say,
  };
}
