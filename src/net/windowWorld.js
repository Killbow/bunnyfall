// @ts-check
// Offline a window holds the dungeon frame; online it holds the frame only while the player is dead.
import { sharedClockOn } from '../world/worldTick.js';

/**
 * @param {unknown} up
 * @param {unknown} alive
 */
export const windowHoldsDungeon = (up, alive) => !!up && !(sharedClockOn() && !!alive);
