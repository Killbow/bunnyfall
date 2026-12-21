const versionOf = (info) => (typeof info?.version === 'string' && /^\d+\.\d+\.\d+$/.test(info.version) ? info.version : null);

export function updateReadyText(info) {
  const v = versionOf(info);
  const name = v ? `Campfire: Embertales ${v}` : 'A new version of Campfire: Embertales';
  return info?.manual
    ? `${name} is out. Download it from the File menu when you are ready. Your saves stay where they are.`
    : `${name} is ready. It runs the next time you start, or now from File > Restart to Update. Save first.`;
}

/**
 * @param {any} shell
 * @param {(text: string) => void} say
 */
export function listenForShellUpdates(shell, say) {
  if (typeof shell?.onUpdateReady !== 'function' || typeof say !== 'function') return false;
  shell.onUpdateReady((info) => say(updateReadyText(info)));
  return true;
}
