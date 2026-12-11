// @ts-check
import { ChoiceWindow } from '../ui/talkWindow.js';
import { t } from '../ui/textManager.js';
import { farmWordText } from '../net/farmLaw.js';
import { HOME_VERB } from '../homes/onlineHomes.js';
import { accountRefusalText } from '../net/accountClient.js';

export const FARM_CHORE_VERB = 'farm-chore';
/** @param {string} name */
export const farmChoreDoneText = (name) => t('farm.chore.done', 'You did today\'s chore at {farm}.', { farm: name });

/** @param {{ farms: () => any, say: (s: string) => void, show: (w: any) => void, begin?: (farm: any) => any, pals?: any }} deps */
export function createFarmDoor({ farms, say, show, begin, pals = null }) {
  let busy = false;
  const declined = new Set();
  const farmOf = (/** @type {any} */ bd) => {
    const F = bd?.townMapId ? farms() : null;
    if (!F) return null;
    return F.mineHere(bd.townMapId) ?? (begin ? F.marketHere?.(bd.townMapId) : null) ?? F.openHere?.(bd.townMapId) ?? null;
  };
  // An open farm (a calling's, net/callingLaw.js) offers the plain chore to a visitor, never Farming Mode.
  const modeFor = (/** @type {any} */ f) => (f?.open ? null : begin);
  // BUNNYFALL: critter friends' treats and baskets (world/critters/palFarm.js), at the player's own Company's farms.
  const palFarmOf = (/** @type {any} */ bd) => (pals?.shown() && bd?.townMapId ? farms()?.mineHere(bd.townMapId) ?? null : null);
  const open = (/** @type {any} */ bd) => { const f = farmOf(bd); return f && (modeFor(f) || !f.choreDone) ? f : null; };

  function run(/** @type {any} */ f) {
    const mode = modeFor(f);
    if (mode) { mode(f); return; }
    const F = farms();
    if (busy || !F) { say(F ? accountRefusalText('busy') : farmWordText('offline')); return; }
    busy = true;
    Promise.resolve(F.chore(f.mapId))
      .then((r) => {
        if (f.open && (r?.ok || r?.error === 'farm-chore-done')) declined.add(f.mapId);
        say(r?.ok ? farmChoreDoneText(f.name) : farmWordText(r?.error));
      }, () => say(farmWordText('offline')))
      .finally(() => { busy = false; });
  }

  return {
    sig: () => { const F = farms(); return F ? `${F.sig()}|${F.hereKey()}|${pals?.shown() ? 1 : 0}` : ''; },
    verb: FARM_CHORE_VERB,
    rows(/** @type {any} */ bd, /** @type {any[]|null} */ verbs, /** @type {string} */ mode, locked = false) {
      if (mode === 'steal' || !open(bd)) return verbs;
      const enter = locked ? [] : [{ id: HOME_VERB.enter, label: t('farm.door.goIn', 'Go in') }];
      const palRow = palFarmOf(bd) ? [{ id: pals.verb, label: pals.label() }] : [];
      return [...(verbs ?? enter), { id: FARM_CHORE_VERB, label: modeFor(farmOf(bd)) ? t('farm.mode.enter', 'Enter Farming Mode') : t('farm.door.chore', 'Do today\'s chore') }, ...palRow];
    },
    /**
     * @param {any} bd
     * @param {string|null} verb
     * @param {{ asked: boolean, listed: boolean, mode: string, onward: () => Promise<any> }} o
     */
    press(bd, verb, { asked, listed, mode, onward }) {
      if (pals && verb === pals.verb) {
        const f = palFarmOf(bd);
        if (f) pals.open(f); else say(farmWordText('farm-not-ours'));
        return true;
      }
      if (verb === FARM_CHORE_VERB) {
        const f = farmOf(bd);
        if (f && modeFor(f)) run(f);
        else if (f?.choreDone) say(farmWordText('farm-chore-done'));
        else if (f) run(f);
        else say(farmWordText('farm-not-ours'));
        return true;
      }
      if (verb != null || listed || asked || mode === 'steal') return false;
      const f = open(bd);
      if (!f || declined.has(f.mapId)) return false;
      if (modeFor(f)) { run(f); return true; }
      show(new ChoiceWindow({
        lines: [f.open ? t('farm.door.askOpen', '{farm} takes help from anyone. Today\'s chore here counts toward its harvest.', { farm: f.name })
          : t('farm.door.ask', 'Today\'s chore at {farm} is not done yet.', { farm: f.name })],
        options: [
          { code: 'KeyY', label: t('farm.door.askChore', 'Y: do today\'s chore'), action: () => run(f) },
          { code: 'KeyN', label: t('farm.door.askGoIn', 'N: go in'), action: () => { declined.add(f.mapId); Promise.resolve(onward()).catch((e) => console.error(e)); } },
        ],
      }));
      return true;
    },
  };
}
