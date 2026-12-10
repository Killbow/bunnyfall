// The pause window the door last opened, kept apart from the door so a tutorial page can ask without loading it.
let shownWindow = null;
export const pauseFlowShowing = () => !!shownWindow && !shownWindow.done;
export const rememberPauseWindow = (win) => { if (win) shownWindow = win; return win; };
