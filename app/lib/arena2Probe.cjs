// One question per process, so the shell can kill it at its deadline when a disk or share hangs.
'use strict';

const { answerArena2 } = require('./arena2Detect.cjs');

process.parentPort.once('message', ({ data }) => {
  let answer;
  try {
    answer = answerArena2(data, (found) => process.parentPort.postMessage({ found }));
  } catch {
    answer = { failed: true };
  }
  process.parentPort.postMessage({ answer });
});
