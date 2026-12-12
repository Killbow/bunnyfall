// @ts-check
// BUNNYFALL: every Company's calling room, by Company tag (net/callingLaw.js). A room is one definition: its model and
// lights, where its keeper stands, its pressable pieces, what grows with the Company's work, and what each piece does.
// The host (callingRoomHost.js) stands whichever one a hall's Company has.
import { HOS_ROOM } from './hos.js';
import { TACC_ROOM } from './tacc.js';
import { TWC_ROOM } from './twc.js';
import { FRAT_ROOM } from './frat.js';
import { STAR_ROOM } from './star.js';
import { ORC_ROOM } from './orc.js';

/** @type {Readonly<Record<string, any>>} */
export const CALLING_ROOMS = Object.freeze({ HOS: HOS_ROOM, TACC: TACC_ROOM, TWC: TWC_ROOM, FRAT: FRAT_ROOM, STAR: STAR_ROOM, ORC: ORC_ROOM });
