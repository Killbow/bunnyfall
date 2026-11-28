import FISH_TEMPLATES_JSON from '../../vendor/iliac-puddle-no-more/ItemTemplates.json' with { type: 'json' };

export const FISH_GROUP = 'UselessItems2';
export const fishIconArchive = (templateIndex) => templateIndex;

export const DEEP_WATERS_FISH_TEMPLATES = Object.freeze(FISH_TEMPLATES_JSON.map((t) => Object.freeze({
  ...t, worldTextureArchive: fishIconArchive(t.index), worldTextureRecord: 0,
})));
