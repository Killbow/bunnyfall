import { getInt } from '../platform/settings.js';

export const FOV_MIN = 60;
export const FOV_MAX = 120;

export const fieldOfView = () => (getInt('Video', 'FieldOfView', FOV_MIN, FOV_MAX) * Math.PI) / 180;
