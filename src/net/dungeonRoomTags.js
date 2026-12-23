// @ts-check
// The size tag a dungeon's relay room carries: `dungeon:m<mapId>` for a dungeon built whole, and one letter after a
// dot for a dungeon laid out anew (world/smallerDungeons.js builtDungeonSize, world/dungeonShapes.js). Each layout keeps
// its own room, because the room's memory names foes and piles by their index in the layout.
// Keep this module free of imports: wire.js and mineWire.js (which wire.js imports) both read it.

export const DUNGEON_ROOM_TAGS = Object.freeze({
  medium: '.m', small: '.s',
  line: '.l', bend: '.b', tee: '.t', ring: '.r', zigzag: '.z', hook: '.h', cross: '.x',
});

const letters = Object.values(DUNGEON_ROOM_TAGS).map((tag) => tag.slice(1)).join('');
// The optional tag as regular expression source, for every pattern that admits a dungeon room key.
export const DUNGEON_TAG_SRC = `(?:\\.[${letters}])`;
export const dungeonRoomTag = (/** @type {string} */ size) => (Object.hasOwn(DUNGEON_ROOM_TAGS, size) ? DUNGEON_ROOM_TAGS[/** @type {keyof typeof DUNGEON_ROOM_TAGS} */ (size)] : '');
