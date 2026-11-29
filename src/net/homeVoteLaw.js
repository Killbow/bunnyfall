// @ts-check
export const HOME_VOTE_DOWN = -1;
export const HOME_VOTE_UP = 1;
export const homeVoteOk = (v) => v === HOME_VOTE_DOWN || v === HOME_VOTE_UP || v === 0;
export const HOME_VOTES_MAX = 30;
export const HOME_VOTES_WINDOW_S = 3600;
export const HOME_VOTE_AGE_S = 7 * 86_400;
export const HOME_VOTE_OWNER_MAX = 64;
export const homeVoteOwnerOk = (o) => typeof o === 'string' && o.length > 0 && o.length <= HOME_VOTE_OWNER_MAX;

export const homeScoreOf = (raw) => (Number.isSafeInteger(raw) ? raw : 0);
export const homeMyVoteOf = (raw) => (raw === HOME_VOTE_DOWN || raw === HOME_VOTE_UP ? raw : 0);
export const HOME_SHUN_AT = -5;
export const homeShunned = (score) => homeScoreOf(score) <= HOME_SHUN_AT;

export function homeDecorShown(home) {
  if (!home) return true;
  if (home.mine === true || home.member === true || home.insider === true || home.decorator === true) return true;
  return !homeShunned(home.score);
}

export const decorStaysShunned = (piece) => piece?.station === 'vendor';

export const homeScoreText = (score) => {
  const n = homeScoreOf(score);
  return n > 0 ? `+${n}` : String(n);
};
export const homeVotesLine = (score, mine = 0) => `Votes: ${homeScoreText(score)}${mine === HOME_VOTE_UP ? ' (you voted up)' : mine === HOME_VOTE_DOWN ? ' (you voted down)' : ''}`;
export const homeShunnedInsiderLine = (score, hall = false) => `Votes: ${homeScoreText(score)}. ${hall ? "Your hall's" : "Your home's"} decorations are hidden from other players.`;
export const HOME_SHUNNED_LINE = 'Its decorations are hidden: the town has voted it down.';
export const homeVoteRefusalLine = (error) => (error === 'homes-need-account' ? 'Voting on homes needs a username and password. Add them to this account to vote.'
  : error === 'no-home' ? HOME_VOTE_GONE_LINE : null);
export const HOME_VOTE_GONE_LINE = 'Nobody owns that home any more.';
export const homeVotedLine = (vote, score) => (vote === HOME_VOTE_UP ? `You voted this home up. Its votes: ${homeScoreText(score)}.`
  : vote === HOME_VOTE_DOWN ? `You voted this home down. Its votes: ${homeScoreText(score)}.`
    : `You took your vote back. Its votes: ${homeScoreText(score)}.`);
