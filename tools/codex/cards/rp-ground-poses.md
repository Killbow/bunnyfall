---
slug: rp-ground-poses
title: "RP Ground Poses: Sit on the Ground and Kneel"
domain: multiplayer
kind: subcard
parent: community-arc-overview
files:
  - src/net/groundPoseLaw.js
  - src/rp/groundPoseHost.js
  - src/net/onlineWorld.js
  - src/net/onlineSessionWorld.js
  - src/net/peerBodies.js
  - src/net/remotePlayers.js
  - src/player/seatPose.js
routes: []
tables: []
related:
  - rp-rolls-checks-contests-fortunes
invariants:
  - "The pose field `gp` is 1 (sit on the ground) or 2 (kneel), absent when standing; validPose drops anything else and poseChanged counts it."
  - "lerpPose copies `gp` and DISCRETE_POSE lists it: a field missing there never reaches a peer's `shown`, which is what is drawn."
  - "The /sit and /kneel gestures ask for the pose (parseChatLine gives `verb`); the online frame anchors it on the next sample and ends it by groundPoseEnds: a step over GROUND_MOVE_M (0.08 m), a rise over 0.25 m, a swing, cast or shot, a blow taken, death, a room change, a mount, a climb or a seat."
  - "Peers: 2D dolls and class sprites sink by GROUND_SINK (0.75 m sit, 0.45 m kneel) through seatedSink; 3D rigs crouch (the sneak idle) for a kneel and sit through the seat solver with GROUND_SIT_SHAPE."
traps:
  - "Online only: the player's own view does not change, and offline nothing is held. Escape does not stand the body up (a step does)."
  - "The 3D sit shape is not yet judged in a browser (no Morrowind data in the test container)."
dfu: []
tags:
  - roleplay
  - pose
---

# RP Ground Poses

`/sit` or `/kneel` says the gesture line and asks `ownGroundPose` (groundPoseHost.js, one a page) for the pose. Each online frame `onlineWorld.js` samples the body (position, swing, cast and shot counters, health, room, riding, climbing) and puts `gp` on the pose while it holds; a chair seat stands it up.

Tests: `tools/groundPose.test.mjs` (law, wire, host, peers, and a bench run on the real motor). `tools/rpSocialRelayProbe.mjs` shows a second client's drawn pose following it through a local relay; `tools/groundPoseShot.mjs` screenshots the 2D form.
