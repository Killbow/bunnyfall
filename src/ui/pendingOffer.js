let lastPendingOfferSender = null;

export function noteOfferPending(sender) {
  lastPendingOfferSender = sender ?? null;
}

export function giveOffer() {
  const s = lastPendingOfferSender;
  const held = (q) => [...(q?.tasks?.values?.() ?? [])].some((t) => t.actions?.includes(s));
  // A sender already handed over, or of a quest no longer running, is let go and the press is the player's.
  if (s != null && (s.isComplete || s.parentQuest?.questComplete || s.parentQuest?.questTombstoned || s.parentQuest?.shelvedAt != null || (s.parentQuest?.tasks && !held(s.parentQuest)))) lastPendingOfferSender = null;
  if (lastPendingOfferSender != null) {
    lastPendingOfferSender.offerImmediatelyNow();
    lastPendingOfferSender = null;
    return true;
  }
  return false;
}

export const pendingOfferSender = () => lastPendingOfferSender;
export function clearPendingOffer() { lastPendingOfferSender = null; }
