// @ts-check
import { t } from '../../ui/textManager.js';
import { revenantsWithYou, stationRevenant, recallStationed, reconcileStations } from '../../revenants/revenantCompanions.js';
import { swornRevenants } from '../../revenants/revenant.js';
import { artOf } from '../../revenants/revenantArts.js';
import { stationKind, stationsOf, isStationBeast, KIND_WORDS, ROLE_WORDS, PLOUGH_BEDS } from '../../net/farm/stationLaw.js';
import { postIndexOf } from '../../world/farm/farmstead.js';
import { FARM_BED_SPACING } from '../../net/farmGardenLaw.js';

export const kindWord = (mobileType) => t(`farm.beast.kind.${stationKind(mobileType)?.key}`, KIND_WORDS[stationKind(mobileType)?.key] ?? 'beast');
const roleWord = (mobileType) => { const r = stationKind(mobileType)?.role; return r ? t(`farm.beast.role.${r}`, ROLE_WORDS[r]) : ''; };

/**
 * @param {{ garden: () => any, farm: () => ({ mapId: number } | null), now: () => number, say: (s: string) => void, busy: () => boolean,
 *   ask: (lines: string[], yes: () => void) => void, act: (action: any) => any, passive: boolean, beds: () => number[][] }} d
 */
export function createStationActs(d) {
  const entryAt = (post) => stationsOf(d.garden()).find((s) => s.post === post) ?? null;
  const mine = (entry) => !!entry && swornRevenants().some((r) => r.id === entry.revenantId);
  const candidate = () => revenantsWithYou().find((r) => isStationBeast(r.mobileType)) ?? null;

  return {
    label(id) {
      const post = postIndexOf(id), e = post >= 0 ? entryAt(post) : null;
      if (!e) return t('farm.beast.postEmpty', 'A beast post · bring a sworn beast and click it to station it');
      const line = t('farm.beast.stationed', '{name} the {kind}, {work}.', { name: e.name, kind: kindWord(e.kind), work: roleWord(e.kind) });
      return mine(e) ? `${line} ${t('farm.beast.callHint', 'Click to call it back.')}` : line;
    },
    target(tg, heights) {
      const post = postIndexOf(tg.id);
      if (post < 0) return tg;
      const e = entryAt(post), h = e ? heights.get(e.revenantId) : null;
      return h ? { ...tg, r: Math.max(tg.r, .9), h: Math.max(tg.h, h) } : tg;
    },
    use(target) {
      const post = postIndexOf(target.id); if (post < 0 || d.busy()) return;
      const e = entryAt(post);
      if (e) {
        if (!mine(e)) { d.say(t('farm.beast.notYours', '{name} stands here. It belongs to another Company member.', { name: e.name })); return; }
        d.ask([t('farm.beast.recallAsk', 'Call {name} back from its post?', { name: e.name }), t('farm.beast.recallMore', 'It will follow you again, or wait elsewhere if you have no room for another companion.')],
          () => d.act({ op: 'recall', revenantId: e.revenantId }));
        return;
      }
      const r = candidate();
      if (!r) { d.say(revenantsWithYou().length ? t('farm.beast.noBeast', 'None of the sworn companions with you is a beast that can stand at a post.') : t('farm.beast.noneWith', 'Walk a sworn beast to the post first: a wolf, a bear, a boar, a spider, a bat...')); return; }
      d.ask([t('farm.beast.stationAsk', 'Station {name} the {kind} at this post?', { name: r.name, kind: kindWord(r.mobileType) }),
        t('farm.beast.stationMore', 'It will stand here, {work}, until you call it back. It does not count as one of your companions.', { work: roleWord(r.mobileType) })],
      () => d.act({ op: 'station', post, revenantId: r.id, kind: r.mobileType, name: r.name, rank: r.rank, art: artOf(r) ?? null }));
    },
    done(action, data) {
      const farm = d.farm();
      if (action.op === 'station' && farm) {
        const r = swornRevenants().find((x) => x.id === action.revenantId);
        // A read may already have marked the station (reconcileStations), so the record is written only once.
        if (r && r.companion?.state !== 'station') stationRevenant(action.revenantId, farm.mapId, Math.floor(d.now()));
        d.say(t('farm.beast.chained', '{name} sniffs the post and lies down.', { name: action.name }));
        return true;
      }
      if (action.op === 'recall') {
        const place = recallStationed(action.revenantId);
        const name = data?.recalled?.name ?? '';
        d.say(place === 'away' ? t('farm.beast.recalledAway', '{name} leaves its post and will wait until you have room for it.', { name }) : t('farm.beast.recalled', '{name} shakes off the chain and comes to your heel.', { name }));
        return true;
      }
      return false;
    },
    // The service record wins over the local record for where a beast is stationed.
    sync(garden) {
      const farm = d.farm(); if (d.passive || !farm) return;
      const { home } = reconcileStations(farm.mapId, stationsOf(garden).map((s) => s.revenantId));
      for (const name of home) d.say(t('farm.beast.cameHome', '{name} has come home from the farm.', { name }));
    },
    ploughRow(index) {
      const beds = d.beds(), gardenBeds = d.garden().beds ?? {}, at = beds[index]; if (!at) return [];
      const wild = (i) => (gardenBeds[i] ?? null) === null;
      const chain = (axis) => {
        const other = axis === 0 ? 2 : 0, line = beds.map((p, i) => ({ p, i })).filter(({ p, i }) => Math.abs(p[other] - at[other]) < .3 && wild(i)).sort((a, b) => a.p[axis] - b.p[axis]);
        const k = line.findIndex((x) => x.i === index); if (k < 0) return [index];
        let lo = k, hi = k;
        while (lo > 0 && line[lo].p[axis] - line[lo - 1].p[axis] <= FARM_BED_SPACING + .15) lo--;
        while (hi < line.length - 1 && line[hi + 1].p[axis] - line[hi].p[axis] <= FARM_BED_SPACING + .15) hi++;
        const from = Math.max(lo, Math.min(k - Math.floor(PLOUGH_BEDS / 2), hi - PLOUGH_BEDS + 1));
        return line.slice(from, Math.min(hi + 1, from + PLOUGH_BEDS)).map((x) => x.i);
      };
      const a = chain(0), b = chain(2);
      return b.length > a.length ? b : a;
    },
  };
}
