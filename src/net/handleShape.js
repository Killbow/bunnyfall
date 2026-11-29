// @ts-check
// A guest name has exactly one space and a handle has none, so the two name spaces cannot overlap.
export const GUEST_NAME_RE = /^\S+ \S+$/;

// No whitespace keeps a handle from reading as a guest name; the leading letter is only a product rule.
export const HANDLE_RE = /^[A-Za-z][^\s]{2,23}$/;

export const isGuestShaped = (name) => typeof name === 'string' && GUEST_NAME_RE.test(name);

export const isHandleShaped = (name) => typeof name === 'string' && HANDLE_RE.test(name);

export const handleLooksLikeEmail = (name) => typeof name === 'string' && name.includes('@');
