import { FEATURES, resolveControl } from '../mods/features.js';

export const PRESET_ROWS = Object.freeze(['land-view-distance', 'grass', 'cloud-quality', 'ground-sharpness', 'water-quality', 'real-windows']);
export const PRESET_PARTS = Object.freeze(['steadyShadows']);

export const GRAPHICS_PRESETS = Object.freeze([
  Object.freeze({ id: 'low', label: 'Low', values: Object.freeze({ 'land-view-distance': 3, grass: 0.25, 'cloud-quality': 'lo', 'ground-sharpness': 'off', 'water-quality': 'simple', 'real-windows': 'off' }), parts: Object.freeze({ steadyShadows: false }) }),
  Object.freeze({ id: 'medium', label: 'Medium', values: Object.freeze({ 'land-view-distance': 4, grass: 0.5, 'cloud-quality': 'lo', 'ground-sharpness': 'default', 'water-quality': 'simple', 'real-windows': 'rooms' }), parts: Object.freeze({ steadyShadows: true }) }),
  Object.freeze({ id: 'high', label: 'High', values: Object.freeze({ 'land-view-distance': 5, grass: 1, 'cloud-quality': 'default', 'ground-sharpness': 'default', 'water-quality': 'full', 'real-windows': 'full' }), parts: Object.freeze({ steadyShadows: true }) }),
  Object.freeze({ id: 'ultra', label: 'Ultra', values: Object.freeze({ 'land-view-distance': 6, grass: 1, 'cloud-quality': 'hi', 'ground-sharpness': 'max', 'water-quality': 'full', 'real-windows': 'full' }), parts: Object.freeze({ steadyShadows: true }) }),
]);

export function presetAsRead(id, v) {
  const c = resolveControl(FEATURES.find((f) => f.id === id));
  return typeof c?.readOf === 'function' ? c.readOf(v) : v;
}

export function presetNow(valueOf, partOf, asRead = presetAsRead) {
  return GRAPHICS_PRESETS.find((p) => PRESET_ROWS.every((id) => String(valueOf(id)) === String(asRead(id, p.values[id])))
    && PRESET_PARTS.every((k) => String(partOf(k)) === String(p.parts[k]))) ?? null;
}
