// @ts-check
import { createIliacClaims } from '../iliacClaims.js';
import { readGambitReceipt } from './gambitReceipt.js';

export const GAMBIT_CLAIMS_KEY = 'kg6.gambitClaims';

/** @param {any} deps */
export const createGambitClaims = (deps) => createIliacClaims({ ...deps, read: readGambitReceipt, key: GAMBIT_CLAIMS_KEY });
