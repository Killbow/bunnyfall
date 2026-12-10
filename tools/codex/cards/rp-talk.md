---
slug: rp-talk
title: "RP Talk: Speech Bubbles, Typing Dots, Voices, and Spoken Languages"
domain: multiplayer
kind: overview
parent: null
files:
  - src/net/talk/talkLaw.js
  - src/net/talk/talkBabble.js
  - src/net/talk/talkHost.js
  - src/net/talk/groupTyping.js
  - src/net/talk/talkBook.js
  - src/net/talk/talkWords.js
  - src/audio/talkBlips.js
  - src/ui/talk/talkBubbles.js
  - src/ui/talk/talkChip.js
  - src/ui/talk/voicePicker.js
  - src/ui/talk/talkFeatures.js
  - src/ui/nameLayer.js
  - src/ui/chatPanel.js
  - server/src/message/frames/chat.js
  - server/src/message/pose.js
  - server/src/social/chatLines.js
routes: []
tables: []
replacesBible: []
related:
  - chat-safety-overview
invariants:
  - "A Local chat line carries `vo` (voice code, `< VOICE_CODES`) and `lg` (language 1..9) only through `talkChatOf`, in `parseClient`, the relay's chat frame and `onlineFrames/chat.js`; `CONTENT.rpTalk` off drops both everywhere."
  - "Typing is the pose's `ty: 1` (`talkPoseOf` in `validPose`, `talkPoseChanged` in `poseChanged`), set by `talkHost.poseField` while a Local draft changed within `TALK_TYPING_MS`. Typing dots are enabled by default and have their own display preference."
  - "Scrambling happens on the listener: a word stays readable when `talkHash(lang:word) % 1000 / 1000 < skill / 100`; *actions* and ((asides)) are never scrambled. Speaking needs `TALK_SPEAK_MIN` (10)."
  - "The relay sends typing starts and stops to everyone in pose range, including the far tier of a crowded room."
  - "`world295` adds `vo` to Party and Company chat and routes `chatTyping` through the same verified memberships. Group voice has no language or distance filter."
  - "Group typing carries the channel and on or off state. The relay supplies sender and group identity. Clients show active members in the chat tab and above visible characters, and expire updates after 3500 ms without a refresh."
traps:
  - "Not secret against a modified client: the plain words travel to everyone in range; reports keep the stamped original (`raw`)."
  - "With talk on, `nameLayer` stops pumping bubbles from the chat log; `talkHost.heard` feeds them, Local lines only."
dfu: []
tags:
  - chat
  - roleplay
  - audio
---

Talk makes Local chat feel spoken. `talkHost.startTalk` (wired in `onlineSessionWorld.js` chatStart) hears each Local line before the chat log stores it: a line in a Daggerfall language (`TALK_LANGS`, the nine language skills) is scrambled by the listener's own skill and named "Kael, in Orcish"; a bubble over the speaker types out (`talkBubbles`, painted into the name layer's bubble via `setTalk`), stacked three deep, *actions* italic, faded by depth. The latest pose controls the dots, which can show alongside speech or with speech bubbles disabled.

The voice is a timbre, pitch and speed in one integer, stored per character in the save (`talkBook`, vendor `BunnyfallTalk`), picked with `/voice`, defaulting by race and gender. `talkBabble.babbleScore` times the letters and blips; `audio/talkBlips.playBabble` synthesizes them through the master bus (Sound volume), scaled by the `talkVoiceVolume` pref and distance.

Commands: `/orcish text`, `/say [orcish] text`, `[orcish] text` on Local, `/speak <language|common>` (sticky, also the chat box button), `/voice`. Speaking a language with someone in earshot ticks its skill once a minute.
