// @ts-check
import { t } from './textManager.js';

/**
 * @param {{ testRoom: boolean }} save
 * @param {{ realmCopy: boolean }} character
 * @returns {{ label: string, offlineOnly: boolean }}
 */
export function bringOnlineButton(save, { realmCopy }) {
  if (save.testRoom) return { label: t('menu.online.testRoomOffline', 'Test Room: offline only'), offlineOnly: true };
  if (realmCopy) return { label: t('menu.online.realmCopyOffline', 'Copied from online: offline only'), offlineOnly: true };
  return { label: t('menu.online.bring', 'Bring online'), offlineOnly: false };
}
