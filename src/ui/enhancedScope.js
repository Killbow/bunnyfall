let depth = 0;

export const inClassicScope = () => depth > 0;

export function classicScope(fn) {
  depth++;
  try { return fn(); } finally { depth--; }
}
