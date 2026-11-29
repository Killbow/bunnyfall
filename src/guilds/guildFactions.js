// @ts-check
// A leaf with no imports, so the account service's graph reaches it and nothing past it.

export const MIN_REPUTATION = -100;
export const MAX_REPUTATION = 100;

export const RANK_REQ_REPUTATION = Object.freeze([0, 10, 20, 30, 40, 50, 60, 70, 80, 90]);

export const GUILD_FACTION_IDS = Object.freeze({
  FightersGuild: 41, MagesGuild: 40, ThievesGuild: 42, DarkBrotherhood: 108,
});

export const DIVINES = Object.freeze({
  Akatosh: 26, Arkay: 21, Dibella: 29, Julianos: 27,
  Kynareth: 35, Mara: 24, Stendarr: 33, Zenithar: 22,
});

export const ORDERS = Object.freeze({
  Horn: 411, Dragon: 368, Flame: 410, Hawk: 417, Owl: 413,
  Rose: 409, Wheel: 415, Candle: 408, Raven: 414, Scarab: 416,
});
