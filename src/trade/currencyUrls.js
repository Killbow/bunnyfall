// @ts-check
import { APP_ROOT } from '../platform/appRoot.js';

const root = () => APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/';
export const argentUrl = (r = root()) => new URL('art/bunnyfall-currency/imperial-argent.png', r).href;
export const duskTokenUrl = (r = root()) => new URL('art/bunnyfall-currency/dusk-token.png', r).href;
