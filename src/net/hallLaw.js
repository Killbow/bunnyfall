// @ts-check
export const HALL_POWERS = Object.freeze({
  hall: Object.freeze([0]),
  heraldry: Object.freeze([0]),
  hallEntry: Object.freeze([0, 1]),
  decorate: Object.freeze([0, 1]),
  notes: Object.freeze([0, 1]),
});
export const hallMay = (rank, power) => (HALL_POWERS[power] ?? []).includes(rank);

export const GUILD_HALL_PRICE_MULT = 1.5;
export const guildHallPrice = (price) => (Number.isSafeInteger(price) && price > 0 ? price + Math.ceil(price / 2) : 0);
export const GUILD_HALL_ENTRIES = Object.freeze(['guild', 'public']);
export const GUILD_HALL_ENTRY_DEFAULT = 'guild';
export const guildHallEntryOk = (v) => typeof v === 'string' && GUILD_HALL_ENTRIES.includes(v);
export const GUILD_HALL_ENTRY_WORDS = Object.freeze({ guild: 'Members', public: 'Anyone' });
// The colon is outside every character id's shape (CHAR_ID_RE in server-account), so no character owns a hall.
export const guildHallOwner = (guildId) => `guild:${guildId}`;
