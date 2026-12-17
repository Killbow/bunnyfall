// Where a home's yard decorations may stand (src/homes/homeYards.js yardWhyNot): anywhere outdoors within the reach the
// account service keeps (DECOR_YARD_POS_MAX on each axis from the house's frame), up to the height limit. Roads, the
// neighbours' ground and the house's own footprint do not refuse a piece.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yardLot, yardWhyNot, yardLotEdges, YARD_REACH, YARD_OFF_LOT, YARD_TOO_HIGH } from '../src/homes/homeYards.js';
import { DECOR_YARD_POS_MAX, DECOR_YARD_HIGH, decorYardPlaceOf } from '../src/net/decorLaw.js';

// A 10 x 8 m house whose frame stands at (100, 0, 200) in the block.
const at = [100, 0, 200];
const box = [96, 0, 197, 106, 6, 205];
const lot = yardLot(at, box, undefined, null, YARD_REACH);
const foot = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

test('the yard reaches as far as the account service keeps a piece', () => {
  assert.equal(YARD_REACH, DECOR_YARD_POS_MAX);
  assert.deepEqual(lot.lot, [-YARD_REACH, -YARD_REACH, YARD_REACH, YARD_REACH]);
  assert.equal(yardLotEdges(lot).length, 4);
});

test('a piece places on the road, next door and against the house', () => {
  // Inside the house footprint, beside it, and 30 m out where a street or a neighbour would be: all accepted.
  for (const pos of [[0, 0, 0], [5.5, 0, 0], [30, 0, -30], [-40, 0, 12], [YARD_REACH - 1, 0, YARD_REACH - 1]]) {
    assert.equal(yardWhyNot(pos, lot, foot), null, `pos ${pos}`);
    // The account service keeps the same place (server-account/src/decor.js reads decorYardPlaceOf).
    assert.ok(decorYardPlaceOf({ pos, rot: [0, 0, 0], scale: 1, paid: 0 }), `kept ${pos}`);
  }
});

test('the old house-plus-6 m lot no longer bounds the yard', () => {
  const old = yardLot(at, box);
  assert.equal(yardWhyNot([20, 0, 0], old, foot), YARD_OFF_LOT);
  assert.equal(yardWhyNot([20, 0, 0], lot, foot), null);
});

test('past the reach, or above the height limit, a piece is still refused', () => {
  assert.equal(yardWhyNot([YARD_REACH + 1, 0, 0], lot, foot), YARD_OFF_LOT);
  assert.equal(yardWhyNot([0, 0, -YARD_REACH - 1], lot, []), YARD_OFF_LOT);
  assert.equal(yardWhyNot([0, DECOR_YARD_HIGH + 0.5, 0], lot, foot), YARD_TOO_HIGH);
  assert.equal(yardWhyNot([0, 0, 0], null, foot), YARD_OFF_LOT);
});
