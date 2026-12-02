// The 3D World Map's travel card (ui/worldMap3d/worldMapTravel.js) reckons by the Held Map's law (travel/travelCard.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldMapTravel, worldMapPick } from '../src/ui/worldMap3d/worldMapTravel.js';
import { travelTripOf } from '../src/travel/travelCard.js';
import { calculateTravelTime, calculateTripCost, travelDays } from '../src/travel/travel.js';
import { setTravelMapPopUpState, freshTravelMapPopUpState } from '../src/travel/travelMapState.js';

const place = { x: 140, y: 60, name: 'Deermont', regionName: 'Anticlere', summary: { mapID: 77, regionIndex: 21, mapIndex: 4 } };
const deps = (o = {}) => ({
  getPlayerPixel: () => ({ x: 100, y: 80 }), getClimateIndex: () => 0, playerEntity: () => null,
  gold: () => 5000, goldPieces: () => 5000, hasHorse: () => false, hasCart: () => false, hasShip: () => false, ...o,
});

test('the card reckons the trip as the Held Map does', (t) => {
  setTravelMapPopUpState(freshTravelMapPopUpState());
  t.after(() => setTravelMapPopUpState(freshTravelMapPopUpState()));
  const card = createWorldMapTravel(deps(), place), st = card.state();
  const time = calculateTravelTime({ x: 100, y: 80 }, { x: 140, y: 60 }, { speedCautious: st.opts.speedCautious, sleepModeInn: st.opts.sleepModeInn, travelShip: st.opts.travelShip, hasHorse: false, hasCart: false }, () => 0);
  assert.equal(st.trip.minutes, time.minutes);
  assert.equal(st.trip.days, travelDays(time.minutes));
  assert.equal(st.trip.totalCost, calculateTripCost(time.minutes, time.oceanPixels, { sleepModeInn: st.opts.sleepModeInn, hasShip: false, travelShip: st.opts.travelShip, freeTavernRooms: false }).totalCost);
  assert.match(card.html(), /Begin journey/);
  card.choose('sleepModeInn', !st.opts.sleepModeInn);
  assert.equal(card.state().trip.minutes, travelTripOf({ deps: deps(), dest: place, opts: st.opts, hasHorse: false, hasCart: false, hasShip: false }).minutes);
});

test('ill, it asks first; short of gold, it refuses; else it hands the pick to onTravel', () => {
  const poor = createWorldMapTravel(deps({ gold: () => 0, goldPieces: () => 0 }), place);
  assert.deepEqual(poor.begin(true), { ask: true });
  assert.match(poor.html(), /You are ill/);
  const r = poor.begin(false);
  assert.ok('refused' in r && /enough gold/.test(r.refused));
  const rich = createWorldMapTravel(deps(), place);
  const go = rich.begin(false);
  assert.ok('go' in go);
  assert.deepEqual(go.go.pick, worldMapPick(place));
  assert.deepEqual(go.go.pick, { pixel: { x: 140, y: 60 }, name: 'Deermont', region: 'Anticlere', mapId: 77, regionIndex: 21, locationIndex: 4 });
  assert.equal(go.go.computed.minutes, rich.state().trip.minutes);
  assert.equal(go.go.opts.playerControlled, false);
});

test('ports-only ship travel refuses a passage from a town with no port', () => {
  const settings = { shipTravelPortsOnly: true };
  const card = createWorldMapTravel(deps({ travelOptions: () => ({ settings }), currentLocationMapId: () => null }), place);
  if (card.state().opts.travelShip) card.choose('travelShip', false);
  card.choose('travelShip', true);
  assert.equal(card.state().opts.travelShip, false);
  assert.ok(card.state().notice);
});

test('a Travel Options journey is walked and costs nothing', () => {
  const settings = { cautiousTravel: true, stopAtInnsTravel: true, cautiousTravelMultiplier: 0.8, recklessTravelMultiplier: 1 };
  const card = createWorldMapTravel(deps({ travelOptions: () => ({ settings }), gold: () => 0, goldPieces: () => 0 }), place);
  if (card.state().opts.travelShip) card.choose('travelShip', false);
  assert.equal(card.state().trip.walked, true);
  const go = card.begin(false);
  assert.ok('go' in go, 'no gold is asked for a walked trip');
  assert.equal(go.go.opts.playerControlled, true);
  assert.equal(go.go.computed.minutes, card.state().trip.walkedMinutes);
});
