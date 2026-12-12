// Translated from vendor/fortsofdaggerfall/FODMSC01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMSC01",
  "title": "Scout the Fort",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMSC01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodQuestFort"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_scouted_ task:",
      "do": [
        "fort scouted at _fort_",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_blown_ task:",
      "do": [
        "fort lord slain at _fort_",
        "say 1040",
        "change repute with _questgiver_ by -2",
        "end quest"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _qgclicked_ and _scouted_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _scouted_",
        "say 1030",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "change repute with _questgiver_ by -2",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>Before I throw men at __fort_ in",
        "<ce>____fort_, I want to know what they will",
        "<ce>be throwing back. Climb to the top of",
        "<ce>its keep, take a good look and come back",
        "<ce>to me in one piece. And leave their lord",
        "<ce>alone: a dead lord puts the whole place",
        "<ce>on guard. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I will find someone with quieter",
        "<ce>feet."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Up to the top of the keep at __fort_, a",
        "<ce>good look, then out alive. Do not touch",
        "<ce>their lord. It is marked on your map. I",
        "<ce>need your report within =deadline_ days,",
        "<ce>%pcn, not a day later."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>Too late, %pcn, or too loud. Either way",
        "<ce>they know we are coming, and your report",
        "<ce>is worth nothing to me now."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Good. Towers, walls, where the archers",
        "<ce>stand... I know what waits at __fort_",
        "<ce>now. Take this, %pcn."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>They say the Marshal has someone watching",
        "<ce>the walls of __fort_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>The Marshal knows every tower of",
        "<ce>__fort_ now, they say."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants a scout's",
        " report on __fort_ in ____fort_:",
        " reach the top of its keep and",
        " get out alive, without killing",
        " its lord. =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have seen __fort_ from the top",
        " of its keep. Now to get out alive",
        " and report to the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>From the top of the keep you see all of",
        "<ce>__fort_. Enough: get out alive",
        "<ce>and report back."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>No report yet? The top of that keep,",
        "<ce>%pcn. That is all I ask."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>The lord of __fort_ is dead.",
        "<ce>The Marshal wanted him unaware, and the",
        "<ce>scouting is ruined."
      ]
    }
  ]
};
