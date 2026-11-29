// @ts-check
// The account service refuses a new account unless the versions the form sends equal these (legalRefusal in
// server-account/src/accounts.js). A new version is a deploy of both ends.
export const TERMS_VERSION = '2026-10-17';

export const PRIVACY_VERSION = '2026-10-17';

export const LEGAL_VERSION_RE = /^\d{4}-\d{2}-\d{2}$/;

export const LEGAL_REQUIRED = false;

// The URLs are absolute because the desktop app loads the game from its own scheme.
export const TERMS_URL = 'https://dagg.campfirerp.com/terms/';
export const PRIVACY_URL = 'https://dagg.campfirerp.com/privacy/';

export const ACCEPTED = Object.freeze({ terms: TERMS_VERSION, privacy: PRIVACY_VERSION });
