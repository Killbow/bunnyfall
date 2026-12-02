// @ts-check
// BUNNYFALL (2026-12-02, the owner: the 3D world map travels from its own card): the travel card's law, shared by the
// Held Map (ui/heldMap.js) and the 3D World Map (ui/worldMap3d/worldMapTravel.js), so both reckon a journey, its fare,
// its Travel Options walk, the ship rules and the gold check the same way. The immersive pop-ups (carriages, a ship
// captain's passage) stay the Held Map's own (travel/immersiveTravel.js).
import { calculateTravelTime, calculateTripCost, travelDays } from './travel.js';
import { guildFastTravel } from '../guilds/guildVariants.js';
import { isPlayerControlledTravel, shipTravelRefusal, scaleTripCost, SHIP_REFUSAL_TEXT } from '../ui/travelPopUp.js';
import { t } from '../ui/textManager.js';

export const TRAVEL_GOLD_ONLY_TEXT = () => t('heldMap.tavernGoldOnly', 'You do not have enough gold. Taverns only accept gold pieces.');

/**
 * The trip for these options: time, fare, days and, under Travel Options' player-controlled journeys, the walked time.
 * @param {{ deps: any, dest: { x: number, y: number }, opts: any, hasHorse: boolean, hasCart: boolean, hasShip: boolean,
 *   settings?: any, coords?: boolean, journey?: (start: any, dest: any, o: any) => any }} a
 */
export function travelTripOf({ deps, dest, opts, hasHorse, hasCart, hasShip, settings = null, coords = false, journey = null }) {
  const start = deps.getPlayerPixel();
  const reckon = journey ?? ((s, d, o) => calculateTravelTime(s, d, o, deps.getClimateIndex));
  const time = reckon(start, dest, { speedCautious: opts.speedCautious, sleepModeInn: opts.sleepModeInn, travelShip: opts.travelShip, hasHorse, hasCart });
  // Guild fast travel applies between travel time and trip cost, as DFU orders them, so the fare shrinks too.
  const entity = deps.playerEntity?.() ?? null;
  const minutes = guildFastTravel(entity, time.minutes);
  const cost = calculateTripCost(minutes, time.oceanPixels, {
    sleepModeInn: opts.sleepModeInn, hasShip, travelShip: opts.travelShip, freeTavernRooms: !!deps.freeTavernRooms?.(),
  });
  const trip = { ...time, minutes, ...scaleTripCost(cost, settings, entity), days: travelDays(minutes), online: !!deps.noWorldTime?.(), walked: false, walkedMinutes: 0 };
  if (settings && (coords || isPlayerControlledTravel(settings, opts))) {
    const w = calculateTravelTime(start, dest, {
      speedCautious: opts.speedCautious && !settings.cautiousTravel,
      sleepModeInn: opts.sleepModeInn && !settings.stopAtInnsTravel,
      travelShip: opts.travelShip, hasHorse, hasCart,
    }, deps.getClimateIndex);
    const mins = guildFastTravel(entity, w.minutes);
    const mult = ((opts.speedCautious && settings.cautiousTravel) ? settings.cautiousTravelMultiplier : settings.recklessTravelMultiplier) * 2;
    trip.walked = true;
    trip.walkedMinutes = Math.trunc(mins / mult);
  }
  return trip;
}

/**
 * Flips one of the card's options (speedCautious, travelShip, sleepModeInn) in place, or refuses with the reason.
 * Camping out drops a ship passage the ports rule would refuse.
 * @param {{ opts: any, key: string, settings?: any, shipCtx: () => any }} a
 * @returns {string | null} the refusal, or null once flipped
 */
export function toggleTravelOpt({ opts, key, settings = null, shipCtx }) {
  if (key === 'travelShip' && !opts.travelShip && settings?.shipTravelPortsOnly) {
    const refusal = shipTravelRefusal({ settings, ...shipCtx() });
    if (refusal) return SHIP_REFUSAL_TEXT[refusal];
  }
  opts[key] = !opts[key];
  if (key === 'sleepModeInn' && !opts.sleepModeInn && settings?.shipTravelPortsOnly && shipTravelRefusal({ settings, ...shipCtx() })) opts.travelShip = false;
  return null;
}

/** A paid trip the purse cannot cover, or null: a walked trip pays nothing. @param {any} deps @param {any} trip */
export function travelGoldRefusal(deps, trip) {
  if (trip.walked) return null;
  const total = deps.gold?.() ?? 0;
  const pieces = deps.goldPieces?.() ?? total;
  return total < trip.totalCost || pieces < trip.piecesCost ? TRAVEL_GOLD_ONLY_TEXT() : null;
}

/** True when the card must ask "You are ill" before it sets out. @param {any} deps */
export const travelNeedsIllConfirm = (deps) => (deps.diseaseCount?.() ?? 0) > 0 || (deps.poisonCount?.() ?? 0) > 0;

/**
 * What `onTravel` is handed for a place's trip.
 * @param {{ opts: any, settings?: any, trip: any }} a
 */
export function travelBeginArgs({ opts, settings = null, trip }) {
  return {
    opts: { speedCautious: opts.speedCautious, sleepModeInn: opts.sleepModeInn, travelShip: opts.travelShip, playerControlled: isPlayerControlledTravel(settings, opts) },
    computed: { minutes: trip.walked ? trip.walkedMinutes : trip.minutes, oceanPixels: trip.oceanPixels, piecesCost: trip.piecesCost, totalCost: trip.totalCost },
  };
}
