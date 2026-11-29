import { diseaseCount, contractedMessageRecord, diseaseIncubating } from '../afflictions/diseases.js';
import { poisonCount } from '../afflictions/poisons.js';
import { expandQuestMessage } from '../systems/quest/questMacros.js';
import { t } from './textManager.js';

export const STATUS_INFO_ID = 22;

export function statusInfoRows(rows, questLike = null) {
  const src = rows(STATUS_INFO_ID) ?? [];
  const tokens = src.map((r) => ({ text: typeof r === 'string' ? r : String(r?.text ?? '') }));
  expandQuestMessage(questLike, tokens);
  return src.map((r, i) => (typeof r === 'string' ? tokens[i].text : { ...r, text: tokens[i].text }));
}

export const YOU_ARE_HEALTHY_ID = 18;
export const YOU_HAVE_BEEN_POISONED_ID = 117;
export const UNWELL_LINE_TEXT = 'You feel unwell.';

export function healthStatusRows(entity, rows) {
  if (diseaseCount(entity) === 0 && poisonCount(entity) === 0) return rows(YOU_ARE_HEALTHY_ID) ?? [];
  let tokens = null, unwell = false;
  for (const a of (entity?.activeEffects ?? [])) {
    if (!unwell && diseaseIncubating(a)) {
      unwell = true;
      const like = rows(YOU_ARE_HEALTHY_ID)?.[0];
      const text = t('status.health.unwell', UNWELL_LINE_TEXT);
      tokens = [...(tokens ?? []), like && typeof like === 'object' ? { ...like, text } : text];
    }
    if (a.kind === 'disease' && !a.ended && a.incubationOver && a.disease != null) {
      tokens = [...(tokens ?? []), ...(rows(contractedMessageRecord(a.disease)) ?? [])];
    }
  }
  const poisonActive = (entity?.activeEffects ?? [])
    .some((a) => a.kind === 'poison' && !a.ended && a.state !== 'waiting');
  if (poisonCount(entity) > 0 && poisonActive) {
    tokens = [...(tokens ?? []), ...(rows(YOU_HAVE_BEEN_POISONED_ID) ?? [])];
  }
  return (tokens && tokens.length) ? tokens : (rows(YOU_ARE_HEALTHY_ID) ?? []);
}
