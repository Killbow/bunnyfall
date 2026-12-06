// @ts-check
// tinyQuest with a conversation for a party: two plain replies, then a party reply ("We will find it.") that needs
// everyone's agreement and a neutral one ("Not yet.").
import { tinyQuest } from './tinyQuest.mjs';

export function partyQuest() {
  const f = tinyQuest({ placed: false });
  /** @type {any} */ (f.stages[0]).talk = {
    _keeper_: [
      { id: 'hello', by: '_keeper_', say: 'You came together.', replies: [
        { text: 'Tell me about the ring.', to: 'ring' },
        { text: 'Go on.', to: 'ring' },
      ] },
      { id: 'ring', by: '_keeper_', say: 'Will you find it?', replies: [
        { text: 'We will find it.', party: true, do: [{ choose: ['help', 'yes'] }], to: 'thanks' },
        { text: 'Not yet.', to: 'hello' },
      ] },
      { id: 'thanks', by: '_keeper_', say: 'Thank you all.' },
    ],
  };
  return f;
}
