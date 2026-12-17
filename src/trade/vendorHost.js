import { accountRefusalText } from '../net/accountClient.js';
import { vendorFullText } from '../net/vendorLaw.js';
import { clearVendorWaypoint, isVendorWaypoint, setVendorWaypoint, vendorWaypointKey } from '../maps/vendorWaypoint.js';
import { itemPicture } from '../ui/menuPicture.js';
import { itemLookRows } from '../items/itemLook.js';
import { REGION_NAMES } from '../formats/mapsFile.js';
import { homeMayEnter as vendorDoorOpen } from '../net/homeLaw.js';
import { goldText as vendorGoldText } from '../net/marketLaw.js';
import { createMarketArrivals } from '../net/marketArrivals.js';
import { t } from '../ui/textManager.js';
import { isStallId } from '../net/counterStallLaw.js';
import { counterRefusalText, stallTitle } from './counter/counterWords.js';
import { createVenueHost } from '../homes/venueHost.js';
import { openVenueWindow, openVenueDirectory } from '../ui/venueWindow.js';
import { payVenueTip } from './tavernSocial.js';

/** @param {any} host */
export function createVendorHost(host) {
  const {
    _townOfMapId, maps, marketBook, marketDrop, marketGoods, marketHubs, marketMint, marketPutBack, marksBook,
    noticeBook, playerTravelPixel, profBook, showNoticeWindow, townTalk, checkpointGateOpen
  } = host;
  const arrivals = createMarketArrivals({
    book: marketBook, settle: () => marketBook.settle(marketMint, marketPutBack, marketDrop),
    ready: () => checkpointGateOpen?.() === true && globalThis.document?.visibilityState !== 'hidden',
  });
  if (marketBook && typeof checkpointGateOpen === 'function') arrivals.start();
  const vendorRegionHere = () => { const p = playerTravelPixel(); try { const r = p ? maps.getRegionIndexAt(p.x, p.y) : null; return Number.isInteger(r) && r >= 0 ? r : null; } catch { return null; } };
  const vendorTownOf = (map) => _townOfMapId.get(Number(map) >>> 0)?.name || 'a town';
  const vendorNameOf = (it) => { try { return marketGoods.goodName(it); } catch { return 'a piece'; } };
  const vendorItemStats = itemLookRows;
  // A market stall's refusals (stall-full, stall-place, a stall no longer standing) speak of the stall (Counter C).
  const vendorSaid = (r, ok, vendor = null) => (r?.ok ? { ok: true, text: ok } : { ok: false, text: r?.error === 'vendor-full' ? vendorFullText(r.max)
    : isStallId(vendor?.id) ? counterRefusalText(r?.error, { stall: true }) : accountRefusalText(r?.error) });
  const collectedAtPress = async (delivery) => {
    const c = await marketBook.collectGood(delivery);
    if (c?.ok || c?.error === 'market-gone') return true;
    arrivals.soon();
    return false;
  };
  const vendorBuy = async (vendor, row, units = 1) => {
    const hub = marketHubs[row.region];
    const n = Math.max(1, Math.min(Number(row.units) > 1 ? Number(row.units) : 1, Math.trunc(Number(units)) || 1));
    const total = row.price * n;
    const what = n > 1 ? `${n} × ${vendorNameOf(row.item)}` : vendorNameOf(row.item);
    const r = await marketBook.buy({ region: row.region, listing: row.id, units: n, max: total, hubs: hub ? { [row.region]: hub } : {}, currency: 'gold', vendor }, marketMint);
    if (r?.ok && r.data?.delivery?.id && !(await collectedAtPress(r.data.delivery.id))) {
      return { ok: true, text: t('vendor.buy.onWay', 'Bought {name} for {price}. It will reach your pack on its own.', { name: what, price: vendorGoldText(total) }) };
    }
    return vendorSaid(r, t('vendor.buy.done', 'Bought {name} for {price}.', { name: what, price: vendorGoldText(total) }), vendor);
  };
  const vendorTake = async (row) => {
    const r = await marketBook.cancel(row.id, marketMint);
    if (r?.ok && r.data?.delivery?.id && !(await collectedAtPress(r.data.delivery.id))) {
      return { ok: true, text: t('vendor.take.onWay', '{name} will return to your pack on its own.', { name: vendorNameOf(row.item) }) };
    }
    return vendorSaid(r, `${vendorNameOf(row.item)} is back in your pack.`);
  };
  const vendorCollectGold = async () => {
    const region = vendorRegionHere();
    if (region == null) return { ok: false, text: t('vendor.collect.noBank', 'You can only collect your takings in a region with a bank.') };
    const r = await marketBook.collectGold(region);
    return vendorSaid(r, t('vendor.collect.done', 'Your takings are in your account in {region}.', { region: REGION_NAMES[region] ?? t('vendor.collect.thisRegion', 'this region') }));
  };
  const vendorPut = async (vendor, item, price, count = Infinity) => {
    const g = marketGoods.good(item, count);
    if (!g?.offered || !(g.pick >= 0)) return { ok: false, text: accountRefusalText('market-good-gone') };
    const region = vendorRegionHere() ?? 0;
    const r = await marketBook.list({ region, kind: 'item', item: g.offered, pick: g.pick, price, hubs: {}, currency: 'gold', vendor }, null, g);
    const units = Number(g.offered?.stackCount) > 1 ? Number(g.offered.stackCount) : 1;
    return vendorSaid(r, units > 1
      ? t('vendor.put.stackDone', '{n} × {name} is up for sale at {price} each.', { n: units, name: vendorNameOf(item), price: vendorGoldText(price) })
      : t('vendor.put.done', '{name} is up for sale at {price}.', { name: vendorNameOf(item), price: vendorGoldText(price) }), vendor);
  };
  const vendorWaypointOn = (row) => {
    const ok = setVendorWaypoint({ map: row.map, buildingKey: row.buildingKey, owner: row.owner ?? '', town: vendorTownOf(row.map) });
    if (ok) townTalk.say(`Waypoint set: ${row.owner ?? 'a trader'}'s house in ${vendorTownOf(row.map)}. A gold coin marks it on your world map.`);
    return ok;
  };
  const vendorReachable = async (region) => {
    const r = await marketBook.vendors(region);
    if (!r?.ok) return r;
    const partyNames = (host.social?.others?.() ?? []).map((m) => m.name).filter((n) => typeof n === 'string' && n.length > 0);
    const rows = (r.data?.rows ?? []).filter((row) => !row.home || vendorDoorOpen(row.home, { partyNames }));
    return { ...r, data: { ...r.data, rows } };
  };
  const vendorMarketOpen = () => !!marketBook && profBook?.state.open === true && marksBook?.state?.open !== false;
  const vendorBoardHost = (region) => ({
    mode: 'board', region, regionName: REGION_NAMES[region] ?? 'the region',
    read: () => vendorReachable(region), nameOf: vendorNameOf, townOf: vendorTownOf, stats: vendorItemStats,
    picture: (it, wake) => itemPicture(it, { onReady: wake }),
    waypoint: vendorWaypointOn, waypointKey: () => vendorWaypointKey(), clearWaypoint: () => clearVendorWaypoint(),
  });
  const openHomeVendorWindow = ({ vendor, own = false, owner = '' } = {}) => {
    if (!vendorMarketOpen() || !noticeBook || !vendor) return false;
    // A market stall (Counter C) is a trader too: its page is named for the stall, and its goods stay up while it stands.
    const stall = isStallId(vendor.id);
    const who = stall ? stallTitle(owner, own) : own ? 'Your trader' : `${owner || 'A'}'s trader`;
    return showNoticeWindow({
      town: { name: who, mapId: 0 },
      traderOnly: { title: who, sub: own ? 'What you have put up for sale here. Visitors buy it at this stall.' : 'Goods for sale, paid from your purse.' },
      vendors: {
        mode: 'stall', own, owner, ...(stall ? { stockTip: t('vendor.stall.stockTip', 'Each piece stays up while your stall stands, then waits at any bank as returned goods.') } : {}),
        read: async () => {
          const r = await marketBook.vendorStock(vendor);
          const v = r?.ok ? r.data?.vendor : null;
          if (v && isVendorWaypoint(v.map, v.buildingKey)) clearVendorWaypoint();
          return r;
        },
        nameOf: vendorNameOf, stats: vendorItemStats, purse: () => marketBook.purse(vendorRegionHere() ?? 0),
        picture: (it, wake, box) => itemPicture(it, { onReady: wake, box }),
        buy: (row, units) => vendorBuy(vendor, row, units), take: (row) => vendorTake(row),
        goods: () => marketGoods.goods(), put: (item, price, count) => vendorPut(vendor, item, price, count),
        settle: () => arrivals.sweep(),
      },
    });
  };
  // Venues (RP11-RP15): the menu is this trader's stock, ordered with vendorBuy; tips go through the tavern's payer.
  const venues = createVenueHost({
    api: host.venueApi ?? null, character: () => host.character?.() ?? null, myAccount: () => host.social?.acct ?? null,
    menuRead: (v) => marketBook?.vendorStock(v) ?? Promise.resolve({ ok: false, error: 'offline' }), nameOf: vendorNameOf, gold: vendorGoldText,
    buy: (v, row) => vendorBuy(v, row, 1), tip: payVenueTip, townOf: vendorTownOf, refusal: accountRefusalText,
    waypoint: (o) => setVendorWaypoint(o), window: { open: openVenueWindow, directory: openVenueDirectory },
  });
  return { venues, openHomeVendorWindow, vendorBoardHost, vendorCollectGold, vendorItemStats, vendorMarketOpen, vendorNameOf, vendorReachable, vendorRegionHere, vendorSaid, vendorTake, vendorTownOf, vendorWaypointOn };
}
