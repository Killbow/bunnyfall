import { t } from './textManager.js';

export const BRAND_LOGO_URL = new URL('../assets/branding/bunnyfall.png', import.meta.url).href;
export const BRAND_LOGO_OPTICAL_SHIFT = 0.02;
export const BRAND_LOGO_ALT = 'Campfire: Embertales';
export const brandLogoAlt = () => t('menu.brand.alt', BRAND_LOGO_ALT);

export function brandMark(doc = document) {
  const image = doc.createElement('img');
  image.src = BRAND_LOGO_URL;
  image.alt = brandLogoAlt();
  image.className = 'brand-logo';
  image.width = 1600;
  image.height = 534;
  image.draggable = false;
  return image;
}
