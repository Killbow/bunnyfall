// @ts-check
import {
  openGuest, register, login, recover, readAccount, changePassword, logout, equipTitle, equipAura, equipIcon, equipGlyph, adoptIdentity, unlinkPatreon,
  newRecoveryCodes,
  chooseNameAs,
  storedSession, keepSession, forgetSession, accountRefusalText, handleShapeOk,
  PASSWORD_MIN_LEN,
} from '../net/accountClient.js';
import { handleLooksLikeEmail } from '../net/handleShape.js';
import { ACCEPTED, TERMS_URL, PRIVACY_URL, LEGAL_REQUIRED } from '../net/legalLaw.js';
import { t, localizedTable } from './textManager.js';
import { AURA_TEXT, TITLE_TEXT } from './playerBadge.js';
import { ICON_TEXT } from './profileIcons.js';

export const STAGES = Object.freeze([
  'loading',
  'out',
  'register',
  'login',
  'recover',
  'code',
  'in',
  'password',
  'codes',
]);

export const FIELDS = Object.freeze({
  register: ['handle', 'password', 'confirm'],
  login: ['handle', 'password'],
  recover: ['handle', 'code', 'password', 'confirm'],
  password: ['oldPassword', 'password', 'confirm'],
  codes: ['oldPassword', 'code'],
});

export const FIELD_SPEC = Object.freeze({
  handle: { get label() { return t('account.field.handle', 'Username'); }, secret: false, max: 24, get hint() { return t('account.field.handleHint', 'One word, 3 to 24 characters, starting with a letter.'); } },
  password: { get label() { return t('account.field.password', 'Password'); }, secret: true, max: 200, get hint() { return t('account.field.passwordHint', 'At least {min} characters.', { min: PASSWORD_MIN_LEN }); } },
  confirm: { get label() { return t('account.field.confirm', 'Repeat password'); }, secret: true, max: 200, hint: '' },
  oldPassword: { get label() { return t('account.field.oldPassword', 'Current password'); }, secret: true, max: 200, hint: '' },
  code: { get label() { return t('account.field.code', 'Recovery code'); }, secret: false, max: 40, get hint() { return t('account.field.codeHint', 'One of the recovery codes you wrote down.'); } },
});

export const AGREEMENTS = Object.freeze({
  register: LEGAL_REQUIRED ? ['terms', 'privacy'] : [],
});

export const AGREEMENT_SPEC = Object.freeze({
  terms: { get label() { return t('account.agree.terms', 'Terms of Service'); }, url: TERMS_URL },
  privacy: { get label() { return t('account.agree.privacy', 'Privacy Policy'); }, url: PRIVACY_URL },
});

export const LOCAL_REFUSALS = localizedTable({
  'confirm-mismatch': () => t('account.local.confirmMismatch', 'Those two passwords are not the same.'),
  'handle-shape': () => t('account.local.handleShape', 'Usernames must be 3 to 24 characters long, start with a letter, and contain no spaces.'),
  'password-short': () => t('account.local.passwordShort', 'Passwords must be at least {min} characters long.', { min: PASSWORD_MIN_LEN }),
  'code-empty': () => t('account.local.codeEmpty', 'Type the recovery code you were given.'),
  'password-empty': () => t('account.local.passwordEmpty', 'Type your password.'),
  'handle-empty': () => t('account.local.handleEmpty', 'Type your username.'),
  'terms-unticked': () => t('account.local.termsUnticked', 'Read and agree to the Terms of Service to create an account.'),
  'privacy-unticked': () => t('account.local.privacyUnticked', 'Read and agree to the Privacy Policy to create an account.'),
});

export function codesOf(d) {
  if (Array.isArray(d?.recoveryCodes)) return d.recoveryCodes.filter((c) => typeof c === 'string' && c);
  return typeof d?.recoveryCode === 'string' && d.recoveryCode ? [d.recoveryCode] : [];
}

export function recoveryCodesText(handle, codes) {
  return [
    t('account.codes.fileHead', 'Campfire: Embertales recovery codes for {name}', { name: handle || '?' }),
    t('account.codes.fileNote', 'Each code works once if you forget your password. Keep this file somewhere safe.'),
    '',
    ...codes.map((c, i) => `${i + 1}. ${c}`),
    '',
  ].join('\n');
}

export const recoveryCodesFileName = (handle) => `dfo-recovery-codes-${String(handle || 'account').replace(/[^\w-]+/g, '').toLowerCase() || 'account'}.txt`;

export const NAME_AS_NOTE = Object.freeze({
  account: 'Others now see your account name.',
  character: 'Others now see the name of the character you play online.',
});

/**
 * @param {object} deps
 * @param {object} deps.io
 * @param {object} deps.storage
 * @param {() => void} [deps.onChange]
 * @param {() => number} [deps.now]
 */
export function AccountFlow({ io, storage, onChange = () => {}, now = () => Date.now() }) {
  const self = {
    stage: /** @type {string} */ ('loading'),
    account: /** @type {any} */ (null),
    wardrobe: /** @type {any} */ (null),
    patreon: /** @type {any} */ (null),
    patreonWaiting: false,
    error: '',
    note: '',
    recoveryCodes: /** @type {string[]|null} */ (null),
    codesFor: '',
    busy: false,
    values: /** @type {Record<string,string>} */ ({}),
    agreed: /** @type {Record<string,boolean>} */ ({}),
  };

  const changed = () => { onChange(); };
  const secret = () => storedSession(storage)?.secret ?? null;
  const door = () => ({ ...io, secret: secret() });

  function go(stage, { error = '', note = '' } = {}) {
    self.stage = stage;
    self.error = error;
    self.note = note;
    self.values = {};
    self.agreed = {};
    if (stage !== 'code') { self.recoveryCodes = null; self.codesFor = ''; }
    changed();
  }

  function refuse(error) {
    self.error = error;
    self.busy = false;
    changed();
    return false;
  }

  function signedOut(message) {
    forgetSession(storage);
    self.account = null;
    self.wardrobe = null;
    self.patreon = null; self.patreonWaiting = false;
    self.busy = false;
    go('out', { error: message });
    return false;
  }

  async function ask(fn) {
    const r = await fn();
    if (!r.ok && r.error === 'auth') { signedOut(accountRefusalText('auth')); return null; }
    return r;
  }

  self.set = (field, value) => {
    self.values[field] = value;
    if (self.error) { self.error = ''; changed(); }
  };

  self.agree = (key, on) => {
    self.agreed[key] = on === true;
    if (self.error) { self.error = ''; changed(); }
  };

  self.go = (stage) => {
    if (self.busy) return;
    go(stage);
  };

  self.start = async () => {
    const asked = secret();
    if (!asked) { go('out'); return; }
    self.stage = 'loading'; changed();
    const r = await ask(() => readAccount(door()));
    if (!r) return;
    if (!r.ok) {
      go('in', { error: accountRefusalText(r.error) });
      self.account = storedSession(storage);
      changed();
      return;
    }
    self.account = r.data.account;
    adoptIdentity(storage, { name: r.data.account?.name, kind: r.data.account?.kind, glyphs: r.data.wardrobe?.glyphs, glyphsOff: r.data.wardrobe?.glyphsOff, aura: auraStated(r.data.wardrobe), icon: iconStated(r.data.wardrobe), secret: asked });
    self.wardrobe = r.data.wardrobe ?? null;
    self.patreon = r.data.patreon ?? null;
    go('in');
  };

  self.patreonOpened = () => {
    if (self.stage !== 'in') return;
    self.patreonWaiting = true;
    self.error = '';
    self.note = t('account.flow.patreonFinish', 'Finish on Patreon, then come back here.');
    changed();
  };

  self.refresh = async () => {
    if (self.busy || self.stage !== 'in') return false;
    const asked = secret();
    if (!asked) return false;
    const r = await ask(() => readAccount(door()));
    if (!r || !r.ok || self.stage !== 'in' || secret() !== asked) return false;
    const was = self.patreon;
    const d = r.data;
    self.account = d.account;
    adoptIdentity(storage, { name: d.account?.name, kind: d.account?.kind, glyphs: d.wardrobe?.glyphs, glyphsOff: d.wardrobe?.glyphsOff, aura: auraStated(d.wardrobe), icon: iconStated(d.wardrobe), secret: asked });
    self.wardrobe = d.wardrobe ?? null;
    self.patreon = d.patreon ?? null;
    if (self.patreonWaiting && self.patreon?.linked && (!was?.linked || String(was.titles) !== String(self.patreon.titles))) {
      self.patreonWaiting = false;
      self.note = self.patreon.titles?.length ? t('account.flow.patreonLinkedTitle', 'Patreon linked. Choose your title under Title.') : t('account.flow.patreonLinked', 'Patreon linked. Your title will unlock once your pledge includes one.');
    }
    changed();
    return true;
  };

  self.unlinkPatreon = async () => {
    if (self.busy || self.stage !== 'in') return false;
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => unlinkPatreon(door()));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      self.wardrobe = { ...(self.wardrobe ?? {}), titles: r.data.titles, title: r.data.title, glyphs: r.data.glyphs, ...glyphHalf(r.data), ...auraHalf(r.data) };
      self.patreon = r.data.patreon ?? null;
      self.patreonWaiting = false;
      self.busy = false;
      self.note = t('account.flow.patreonUnlinked', 'Patreon unlinked.');
      adoptIdentity(storage, { glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff, aura: auraStated(r.data), icon: iconStated(r.data), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  self.equip = async (title) => {
    if (self.busy || self.stage !== 'in') return false;
    const want = self.wardrobe?.title === title ? null : (title ?? null);
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => equipTitle(door(), want));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      self.wardrobe = { ...(self.wardrobe ?? {}), titles: r.data.titles, title: r.data.title, glyphs: r.data.glyphs, ...glyphHalf(r.data), ...auraHalf(r.data) };
      self.busy = false;
      self.note = want ? t('account.flow.wearing', 'Wearing {what}.', { what: TITLE_TEXT[want] ?? want }) : t('account.flow.titleRemoved', 'Title removed.');
      adoptIdentity(storage, { glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff, aura: auraStated(r.data), icon: iconStated(r.data), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  self.toggleGlyph = async (glyph) => {
    if (self.busy || self.stage !== 'in') return false;
    const on = (self.wardrobe?.glyphsOff ?? []).includes(glyph);
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => equipGlyph(door(), glyph, on));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      self.wardrobe = { ...(self.wardrobe ?? {}), titles: r.data.titles, title: r.data.title, glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff ?? [], ...auraHalf(r.data) };
      self.busy = false;
      self.note = on ? t('account.flow.glyphShown', 'Glyph shown.') : t('account.flow.glyphHidden', 'Glyph hidden.');
      adoptIdentity(storage, { glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff, aura: auraStated(r.data), icon: iconStated(r.data), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  const glyphHalf = (d) => (Array.isArray(d?.glyphsOff) ? { glyphsOff: d.glyphsOff } : {});
  const auraHalf = (d) => (Array.isArray(d?.auras) ? { auras: d.auras, aura: d.aura ?? null, insignia: Array.isArray(d.insignia) ? d.insignia : [], ...iconHalf(d) } : {});
  const iconHalf = (d) => (Array.isArray(d?.icons) ? { icons: d.icons, icon: d.icon ?? null } : {});
  function auraStated(d) { return Array.isArray(d?.auras) ? (d.aura ?? null) : undefined; }
  function iconStated(d) { return Array.isArray(d?.icons) ? (d.icon ?? null) : undefined; }
  self.wearAura = async (aura) => {
    if (self.busy || self.stage !== 'in') return false;
    const want = self.wardrobe?.aura === aura ? null : (aura ?? null);
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => equipAura(door(), want));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      self.wardrobe = { ...(self.wardrobe ?? {}), titles: r.data.titles, title: r.data.title, glyphs: r.data.glyphs, ...glyphHalf(r.data), ...auraHalf(r.data) };
      self.busy = false;
      self.note = want ? t('account.flow.wearing', 'Wearing {what}.', { what: AURA_TEXT[want] ?? want }) : t('account.flow.auraRemoved', 'Aura removed.');
      adoptIdentity(storage, { glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff, aura: auraStated(r.data), icon: iconStated(r.data), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  self.wearIcon = async (icon) => {
    if (self.busy || self.stage !== 'in') return false;
    const want = self.wardrobe?.icon === icon ? null : (icon ?? null);
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => equipIcon(door(), want));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      self.wardrobe = { ...(self.wardrobe ?? {}), titles: r.data.titles, title: r.data.title, glyphs: r.data.glyphs, ...glyphHalf(r.data), ...auraHalf(r.data) };
      self.busy = false;
      self.note = want ? t('account.flow.wearing', 'Wearing {what}.', { what: ICON_TEXT[want] ?? want }) : t('account.flow.iconRemoved', 'Icon removed.');
      adoptIdentity(storage, { glyphs: r.data.glyphs, glyphsOff: r.data.glyphsOff, aura: auraStated(r.data), icon: iconStated(r.data), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  self.chooseName = async (as) => {
    if (self.busy || self.stage !== 'in' || !self.account) return false;
    if ((self.account.nameAs ?? 'account') === as) return false;
    const asked = secret();
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      const r = await ask(() => chooseNameAs(door(), as));
      if (!r) return false;
      if (!r.ok) return refuse(accountRefusalText(r.error));
      const nameAs = r.data?.nameAs === 'character' ? 'character' : 'account';
      self.account = { ...self.account, nameAs };
      self.busy = false;
      self.note = NAME_AS_NOTE[nameAs];
      const was = storedSession(storage)?.nameAsAt;
      adoptIdentity(storage, { nameAsAt: Math.max(now(), Number.isSafeInteger(was) ? was + 1 : 0), secret: asked });
      changed();
      return true;
    } catch {
      return refuse(accountRefusalText('offline'));
    }
  };

  self.submit = async () => {
    if (self.busy) return false;
    self.busy = true; self.error = ''; self.note = ''; changed();
    try {
      if (self.stage === 'register') return await doRegister();
      if (self.stage === 'login') return await doLogin();
      if (self.stage === 'recover') return await doRecover();
      if (self.stage === 'password') return await doPassword();
      if (self.stage === 'codes') return await doNewCodes();
      return refuse('');
    } finally {
      self.busy = false;
      changed();
    }
  };

  const v = (k) => (self.values[k] ?? '').trim();
  const pw = (k) => self.values[k] ?? '';

  function localRefusal(fields, agreements = []) {
    if (fields.includes('handle') && !v('handle')) return LOCAL_REFUSALS['handle-empty'];
    if (fields.includes('handle') && !handleShapeOk(v('handle'))) return LOCAL_REFUSALS['handle-shape'];
    if (fields.includes('code') && !v('code')) return LOCAL_REFUSALS['code-empty'];
    if (fields.includes('oldPassword') && !pw('oldPassword')) return LOCAL_REFUSALS['password-empty'];
    if (fields.includes('password') && !pw('password')) return LOCAL_REFUSALS['password-empty'];
    if (fields.includes('password') && [...pw('password')].length < PASSWORD_MIN_LEN) return LOCAL_REFUSALS['password-short'];
    if (fields.includes('confirm') && pw('password') !== pw('confirm')) return LOCAL_REFUSALS['confirm-mismatch'];
    for (const key of agreements) if (self.agreed[key] !== true) return LOCAL_REFUSALS[`${key}-unticked`];
    return null;
  }

  async function doRegister() {
    const bad = localRefusal(FIELDS.register, AGREEMENTS.register);
    if (bad) return refuse(bad);
    if (handleLooksLikeEmail(v('handle'))) return refuse(accountRefusalText('handle-email'));

    if (!secret()) {
      const made = await ask(() => openGuest(io, null, ACCEPTED));
      if (!made) return false;
      if (!made.ok) return refuse(accountRefusalText(made.error));
      keepSession(storage, made.data);
    }

    const r = await ask(() => register(door(), v('handle'), pw('password'), ACCEPTED));
    if (!r) return false;
    if (!r.ok) return refuse(accountRefusalText(r.error));

    self.recoveryCodes = codesOf(r.data);
    self.codesFor = typeof r.data.handle === 'string' ? r.data.handle : v('handle');
    self.stage = 'code';
    self.values = {};
    self.agreed = {};
    self.error = '';
    changed();
    return true;
  }

  async function doLogin() {
    const bad = localRefusal(FIELDS.login);
    if (bad) return refuse(bad);
    const r = await ask(() => login(io, v('handle'), pw('password')));
    if (!r) return false;
    if (!r.ok) return refuse(accountRefusalText(r.error));
    keepSession(storage, r.data);
    await self.start();
    return true;
  }

  async function doRecover() {
    const bad = localRefusal(FIELDS.recover);
    if (bad) return refuse(bad);
    const r = await ask(() => recover(io, v('handle'), v('code'), pw('password')));
    if (!r) return false;
    if (!r.ok) return refuse(accountRefusalText(r.error));
    keepSession(storage, r.data);
    const codes = codesOf(r.data);
    if (!codes.length) {
      await self.start();
      if (self.stage === 'in' && !self.error && Number.isSafeInteger(r.data.codesLeft)) {
        self.note = t('account.flow.recoveredLeft', 'Your new password is set. You have {n, plural, one {# recovery code} other {# recovery codes}} left.', { n: r.data.codesLeft });
        changed();
      }
      return true;
    }
    self.recoveryCodes = codes;
    self.codesFor = typeof r.data.handle === 'string' ? r.data.handle : v('handle');
    self.stage = 'code';
    self.values = {};
    self.error = '';
    changed();
    return true;
  }

  async function doNewCodes() {
    const bad = localRefusal(FIELDS.codes);
    if (bad) return refuse(bad);
    const r = await ask(() => newRecoveryCodes(door(), pw('oldPassword'), v('code')));
    if (!r) return false;
    if (!r.ok) return refuse(accountRefusalText(r.error));
    const codes = codesOf(r.data);
    if (!codes.length) return refuse(accountRefusalText('server'));
    self.recoveryCodes = codes;
    self.codesFor = self.account?.handle ?? '';
    self.stage = 'code';
    self.values = {};
    self.error = '';
    changed();
    return true;
  }

  async function doPassword() {
    const bad = localRefusal(FIELDS.password);
    if (bad) return refuse(bad);
    const r = await ask(() => changePassword(door(), pw('oldPassword'), pw('password')));
    if (!r) return false;
    if (!r.ok) return refuse(accountRefusalText(r.error));
    go('in', { note: t('account.flow.passwordChanged', 'Your password was changed. Every other device has been signed out.') });
    return true;
  }

  self.acknowledgeCode = async () => {
    if (self.stage !== 'code') return;
    self.recoveryCodes = null;
    self.codesFor = '';
    self.note = ''; self.error = '';
    await self.start();
  };

  self.say = (sentence, bad = false) => {
    if (self.stage !== 'code') return;
    self.error = bad ? sentence : '';
    self.note = bad ? '' : sentence;
    changed();
  };

  self.signOut = async (all = false) => {
    if (self.busy) return;
    self.busy = true; changed();
    try {
      await logout(door(), all).catch(() => {});
    } finally {
      forgetSession(storage);
      self.account = null;
      self.wardrobe = null;
      self.patreon = null; self.patreonWaiting = false;
      self.busy = false;
      go('out', { note: all ? t('account.flow.signedOutAll', 'Signed out everywhere.') : t('account.flow.signedOut', 'Signed out.') });
    }
  };

  return self;
}
