// The prefab layouts as one chunk, fetched in one request (worldOfDaggerfall.js).
export default import.meta.glob('../../vendor/world-of-daggerfall/LocationPrefab/*.txt', { eager: true, query: '?raw', import: 'default' });
