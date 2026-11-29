// @ts-check
export const GROWTH_PAGE_SECTIONS = Object.freeze(['level', 'specs', 'firmament', 'captain'].map((id) => Object.freeze([id])));
export const SPEC_LANDINGS = Object.freeze({ 'specs:arcane': 'arcane', 'specs:martial': 'martial' });
export const growthPageAt = (at) => at === 'growth' || GROWTH_PAGE_SECTIONS.some(([id]) => id === at) || Object.hasOwn(SPEC_LANDINGS, at ?? '');
