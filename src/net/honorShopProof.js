import { _b64url } from './identityToken.js';
import { honorProofShape } from '../homes/honorShopLaw.js';

const enc = new TextEncoder();
const claim = (account, reward) => enc.encode(`bunnyfall:honor-shop:1:${account}:${reward}`);

export async function mintHonorProof(key, account, reward) {
  return _b64url.encode(new Uint8Array(await globalThis.crypto.subtle.sign('Ed25519', key, claim(account, reward))));
}

export async function verifyHonorProof(key, account, reward, proof) {
  if (!key || !honorProofShape(proof)) return false;
  try { return await globalThis.crypto.subtle.verify('Ed25519', key, _b64url.decode(proof), claim(account, reward)); }
  catch { return false; }
}
