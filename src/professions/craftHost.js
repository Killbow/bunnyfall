import { upgradeRecipeOf, upgradeRefusal, metalUpgradeCost, upgradeGold } from '../net/upgradeLaw.js';
import { upgradeMaterialItem } from './smithItems.js';
import { salvagesToMaterials, anySalvageRefusal, salvageForMaterials, yieldsText } from '../ui/salvageMaterials.js';
import { shardsText } from '../items/reforge.js';
import { accountRefusalText } from '../net/accountClient.js';
import { pricedStation, itemFeeValue } from './craftFees.js';

/** @param {{ player: () => any, forge: () => ({ fee: number }|null), book: () => any, saved: () => void, nameOf: (item: any) => string, worn: (item: any) => boolean, gold: () => number, pay: (n: number) => void }} deps */
export function createCraftHost(deps) {
  const pack = () => deps.player()?.items ?? [];
  const playerName = () => deps.player()?.name ?? null;
  return {
    upgradable() {
      return pack().filter((it) => it && !deps.worn(it) && !upgradeRefusal(it)).map((it) => {
        const next = upgradeRecipeOf(it);
        return { item: it, name: deps.nameOf(it), next, cost: metalUpgradeCost(next), gold: upgradeGold(next) };
      });
    },
    async upgrade(offer) {
      const f = pricedStation(deps.forge(), itemFeeValue(offer?.item));
      if (!f) return { ok: false, text: 'You are not at an anvil.' };
      const due = (f.fee > 0 ? f.fee : 0) + offer.gold;
      if (deps.gold() < due) return { ok: false, text: `The smith asks ${due} gold for that.` };
      const it = offer.item;
      if (!pack().includes(it) || deps.worn(it) || upgradeRecipeOf(it)?.id !== offer.next.id) return { ok: false, text: 'That piece has changed. Look again.' };
      const name = deps.nameOf(it);
      const r = await deps.book().upgrade(offer.next.id, `${it.templateIndex}:${it.material}:${pack().indexOf(it)}`);
      if (!r?.ok) return { ok: false, text: accountRefusalText(r?.error) };
      deps.pay(Math.min(due, deps.gold()));
      const took = pack().includes(it) && upgradeMaterialItem(it, offer.next);
      deps.saved();
      if (!took) return { ok: false, text: 'The upgrade was paid for, but the piece left your pack before it could be reworked.' };
      return { ok: true, text: `${name} is now ${deps.nameOf(it)} (+${r.data?.xp ?? 0} Smithing experience), for ${due} gold.` };
    },
    salvageable() {
      return pack().filter((it) => it && !anySalvageRefusal(it, playerName())).map((it) => ({ item: it, name: deps.nameOf(it), materials: salvagesToMaterials(it) }));
    },
    async salvage(items) {
      const r = await salvageForMaterials(items, { items: pack() }, playerName());
      if (!r.ok) return { ok: false, text: r.error === 'offline' ? 'Salvage into materials needs the server.' : accountRefusalText(r.error) };
      deps.saved();
      const got = [r.data ? yieldsText(r.data) : '', r.shards > 0 ? shardsText(r.shards) : ''].filter(Boolean).join(' and ');
      return { ok: true, text: `Salvaged ${r.count} ${r.count === 1 ? 'piece' : 'pieces'}${got ? ` for ${got}` : ''}.` };
    },
  };
}
