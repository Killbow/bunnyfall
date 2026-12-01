// @ts-check
// BUNNYFALL RP suite: the storyteller's word from the relay (net/storytellerLaw.js), checked and paced coming in as a
// chat line is, then handed to the game's storyteller host (src/rp/storyteller/storytellerHost.js) through onStory.
// OnlineSession._frame calls it through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { tokenGate } from '../wire.js';
import { storyOut, STORY_IN_HZ_MAX } from '../storytellerLaw.js';

export function storyFrame(m, room, now, primary) {
  const w = storyOut(m);
  if (!w) return;
  const g = tokenGate(this._storyIn, now, STORY_IN_HZ_MAX);
  this._storyIn = g.bucket;
  if (!g.pass) return;
  this._deliver('story', () => this.onStory?.(w, room, primary));
}
