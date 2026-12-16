// @ts-check
// Pays a bard tip (decision D-9) from the character's realm purse through the account service (tavernTips.js). The
// gold is reserved from the purse while the service settles, refunded on a refusal, and asked again with the same
// request id when an answer is lost, so a tip is never paid twice.
import { mintTipRid } from '../net/tipLaw.js';
import { accountRefusalText } from '../net/accountClient.js';

/**
 * @param {{ door: { tip: (req: any) => Promise<any> }, realm: { act: (o: any) => Promise<any> },
 *   wallet: (region: number) => { pay: (n: number) => (() => void) }, character: () => (string|null), region: () => number, rand?: () => number }} deps
 */
export function createTipPay({ door, realm, wallet, character, region, rand = Math.random }) {
  return async (/** @type {{ to: string, gold: number, venue?: { mapId: number, buildingKey: number } }} */ { to, gold, venue }) => {
    const c = character();
    if (!c) return { ok: false, error: 'tip-realm' };
    const reg = region(), rid = mintTipRid(rand);
    const r = await realm.act({
      reserve: () => wallet(reg).pay(gold),
      call: (/** @type {any} */ at) => door.tip({ character: c, realm: at, to, gold, rid, region: reg, ...(venue ? { venue } : {}) }),
    });
    return r?.ok || r?.unknown ? r : { ...r, text: accountRefusalText(r?.error) };
  };
}
