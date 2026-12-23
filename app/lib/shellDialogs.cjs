// The cancel is always the safe answer, and on UNLOAD_ASK so is the default.
'use strict';

const UNLOAD_ASK = Object.freeze({
  type: 'question',
  buttons: Object.freeze(['Leave', 'Stay']),
  defaultId: 1,
  cancelId: 1,
  message: 'Leave the game?',
  detail: 'Progress since your last save will be lost.',
});
const leaves = (choice) => choice === 0;

const restartAsk = (version) => ({
  type: 'question',
  message: `Restart to install v${version}?`,
  detail: 'Embertales closes, installs the update and reopens by itself. Save your game first - progress since your last save is lost.',
  buttons: ['Restart', 'Not now'],
  defaultId: 0,
  cancelId: 1,
});

const reinstallAsk = () => ({
  type: 'question',
  message: 'Reinstall Campfire: Embertales?',
  detail: 'The newest installer downloads in your browser. Install it over this copy - your saves, settings and game files stay where they are.',
  buttons: ['Download', 'Cancel'],
  defaultId: 0,
  cancelId: 1,
});

const installFailedAsk = () => ({
  type: 'warning',
  message: 'The update could not be installed',
  detail: 'Embertales stays open on this version. Get the installer and run it yourself - your saves, settings and game files stay where they are.',
  buttons: ['Get the installer', 'Not now'],
  defaultId: 0,
  cancelId: 1,
});

const goesAhead = (response) => response === 0;

module.exports = { UNLOAD_ASK, leaves, restartAsk, reinstallAsk, installFailedAsk, goesAhead };
