// @ts-check
// The Dusk Dungeon host (systems/dusk/duskHost.js) put into the world: the account service, the party, the pack, the
// dungeon. One line in bootWorld (scenes/world.js) registers it; the Mages Guild row and the amulet's use come here.
import { createDuskHost } from './duskHost.js';
import { accountDusk } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { addItem } from '../../items/inventory.js';
import { nyxCoinsHeld, spendNyxCoins } from '../../world/wild/nyxShop.js';
import { mintDuskAmulet, spendDuskAmulet, setDuskAmuletOpener } from '../../items/duskAmulet.js';
import { mintMaterialItem } from '../../professions/profItems.js';
import { DUSK_CORE_KEY } from '../../net/dusk/duskLaw.js';
import { playDuskBurn } from '../../ui/dusk/duskBurn.js';
import { toast, confirmDialog } from '../../ui/kit/kit.js';
import { DUSK_TEXT } from './duskWords.js';

/**
 * @param {{ townTalk: any, playerEntity: any, modes: () => any, social: () => any, online: () => boolean,
 *   feet: () => number[]|null, saved?: () => void, pixelOfMapId?: (mapId: number) => ({ px: number, py: number } | null) }} w
 */
export function createDuskWiring(w) {
  const storage = appStorage();
  const api = accountDusk({ fetch: (u, i) => globalThis.fetch(u, i), storage });
  const items = () => (w.playerEntity.items ??= []);
  const here = () => { const m = w.modes(); return m?.mode === 'dungeon' ? m.dungeonLocation ?? null : null; };
  const host = createDuskHost({
    api,
    online: w.online,
    here,
    tokens: () => nyxCoinsHeld(items()),
    spendTokens: (n) => spendNyxCoins(items(), n),
    giveAmulet: () => { addItem(items(), mintDuskAmulet()); },
    spendAmulet: () => spendDuskAmulet(items()),
    giveCores: (n) => { for (let i = 0; i < n; i++) { const c = mintMaterialItem(DUSK_CORE_KEY); if (c) addItem(items(), c); } },
    party: () => { const s = w.social(); return s?.party ? s.party.members.map((/** @type {any} */ m) => String(m.acct)) : []; },
    enterRun: (run, n) => !!w.modes()?.enterDuskRun?.(run, n),
    foes: () => (here() ? w.modes()?.dungeonCtx?.foes ?? [] : []),
    feet: w.feet,
    play: (ms) => playDuskBurn({ ms }),
    ask: (text) => confirmDialog({ title: DUSK_TEXT.label(), text, confirm: DUSK_TEXT.joinGo(), cancel: DUSK_TEXT.joinStay() }),
    say: (text) => w.townTalk?.say?.(text),
    toast: (text) => { toast(text); },
    saved: () => w.saved?.(),
    pixelOfMapId: w.pixelOfMapId,
  });
  setDuskAmuletOpener(() => host.useAmulet());
  return {
    host,
    /** The Mages Guild's row (scenes/worldModes.js guild window hooks). */
    row: () => host.row(),
    /** The open run's ring on the maps (scenes/world.js puts it beside the bounty rings). */
    mapMarks: () => host.mapMarks(),
    exteriorSim() { host.tick(); },
    indoorFrame() { host.tick(); },
    dispose() { setDuskAmuletOpener(null); host.dispose(); },
  };
}
