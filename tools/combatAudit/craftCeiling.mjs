// Combat audit helper (EQP): the largest craftMods value a LAWFUL craft can roll, read from the production craft law.
// server-account/src/profCraft.js rolls craftModsOf(plan, u, inspired, swing) with swing = CRAFTWORK_SWING (40) in
// Craftwork and CRAFT_SWING (20) otherwise; craftModRange(plan, swing) is its [lowest, highest] per stat. A stat's
// ceiling is the material lean (forms.js slotMix, materialStats.js budgets) times the swing, so a Daedric piece cannot
// reach +40 even though productRecord.js modsOk accepts any |value| <= 40 (EQP-01 covers forged values).
// Usage: craftStatMax({ ingot: 'ingot:daedric', forms: ['longsword'], stat: 'h', swing: CRAFTWORK_SWING })
import { FORMS } from '../../src/net/craft/forms.js';
import { planOf, craftModRange } from '../../src/net/craft/craftLaw.js';

/** Highest `stat` over every lawful pick set of the named forms (or every form of `kinds`) whose picks include `ingot`. */
export function craftStatMax({ ingot, forms = null, kinds = null, stat = 'h', swing }) {
  let best = -Infinity, at = null;
  for (const form of FORMS) {
    if (forms ? !forms.includes(form.id) : !kinds?.includes(form.kind)) continue;
    const slots = form.slots.filter((s) => s.options?.length);
    const walk = (i, picks) => {
      if (i === slots.length) {
        if (!Object.values(picks).includes(ingot)) return;
        const plan = planOf(form.id, picks);
        if (!plan.ok) return;
        const hi = craftModRange(plan, swing)[stat][1];
        if (hi > best) { best = hi; at = { form: form.id, picks: { ...picks } }; }
        return;
      }
      const s = slots[i];
      for (const o of s.optional || s.extra ? [undefined, ...s.options] : s.options) {
        const p = { ...picks };
        if (o !== undefined) p[s.id] = o;
        walk(i + 1, p);
      }
    };
    walk(0, {});
  }
  return { value: best, at };
}
