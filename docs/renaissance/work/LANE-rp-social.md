# Lane rp-social

Branch `claude/lane-rp-social`. Items RP1 D3, RP5, RP6, RP7, RP9, RP10 (see ROADMAP.md, Roleplay table).

| ID | Status | Evidence and tests | What is left |
|---|---|---|---|
| RP1 D3 | done | The relay puts both account ids on contest frames (`sub`, `bsub` on ask and res, `sub` on no; `server/src/message/frames/rpr.js`), `validRprOut` keeps them, and `onRpr` drops any frame naming a blocked account (`rpRolls.js`). `tools/rpBlock.test.mjs` (relay frame, law and client; each of the three parts fails when reverted). `tools/rpBlockRelayProbe.mjs`: three clients (real `OnlineSession` and contest handler) on a local relay and account service; Cid blocked Ann and sees neither the ask nor the result, with a control that Cid hears Ann unblocked. With the relay change reverted the probe fails (Cid sees the result line). | Needs a relay deploy. Browser clients not used: the probe drives the real client network and contest code in node. |
