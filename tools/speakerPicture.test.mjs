// The talk figure wears the picture a Flat Replacer pack (Weeberfall) dressed a building's person in (ui/speakerStage.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { speakerPictureOf } from '../src/ui/speakerStage.js';

test('a person a mod dressed stands in the mod\'s picture; anyone else in their own billboard', () => {
  const d = { billboardArchiveIndex: 182, billboardRecordIndex: 3 };
  assert.deepEqual(speakerPictureOf({ flatSwap: { replaceArchive: 21869, replaceRecord: 12 } }, d), { archive: 21869, record: 12 });
  assert.deepEqual(speakerPictureOf({ flatSwap: null }, d), { archive: 182, record: 3 });
  assert.deepEqual(speakerPictureOf({}, d), { archive: 182, record: 3 });
});
