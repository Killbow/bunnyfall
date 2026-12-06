// Translated from vendor/dfu-quests/Quests/R0C10Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y11",
  "title": "Contraband Goods",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _item_ to _qgfriend_ at __qgfriend_ in ___qgfriend_",
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_qgfriend_ has the _item_, and _questgiver_'s little errand is run.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item_ never reached _qgfriend_, and _questgiver_ will remember it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_item_": {
      "item": "ring"
    },
    "_questgiver_": {
      "person": "group Questor anyInfo 1011"
    },
    "_qgfriend_": {
      "person": "group Local_3.0 remote anyInfo 1012"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1015 step 0 ",
        "get item _item_ ",
        "create npc _qgfriend_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _qgfriend_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -30 ",
        "end quest "
      ]
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   You are not by any chance free to",
        "<ce>                    run a little errand for me? It's",
        "<ce>                   very simple, I would do it myself",
        "<ce>                     or have one of my runners take",
        "<ce>                   care of it, but we are all so very",
        "<ce>                 busy. It would mean an extra _reward_",
        "<ce>                    gold pieces. That's not too bad.",
        "<ce>                           Are you available?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         No? %god save me from",
        "<ce>                            idle %ra hands."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   What luck. Now, take this _item_",
        "<ce>                         and go to ___qgfriend_",
        "<ce>                     to a place called __qgfriend_.",
        "<ce>                       There's an odd =qgfriend_",
        "<ce>                        there named _qgfriend_.",
        "<ce>                       Give %g2 the _item_ and %g",
        "<ce>                    will give you the _reward_ gold.",
        "<ce>                    Oh, and you need to be there in",
        "<ce>                  =queston_ days, but that should not",
        "<ce>                  be a problem. You have sturdy young",
        "<ce>                       legs. Off with you, what."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                          You look like %pcf,",
        "<ce>                        but you can't be.  %pcn",
        "<ce>                     is on the way to ___qgfriend_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  _questgiver_ hired you as a runner?",
        "<ce>                  Ah, the _item_ I've been expecting.",
        "<ce>                Very good. Here's your gold. Thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_questgiver_ is still in the smuggling business, I hear.",
        "<--->",
        "There's been an extraordinary increase in smuggling lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I heard someone came across a _item_ out in the middle of nowhere.",
        "<--->",
        "_questgiver_ is mad as hell at some incompetent %ra courier."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some =qgfriend_ was just here, waving around some _item_.",
        "<--->",
        "<ce>             I guess _questgiver_ didn't steal that _item_",
        "<ce>                      after all, or else %g ate it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I recognize those sturdy young legs. How are you, my old courier?",
        "<--->",
        "Come back to visit your old employer, have you, %pcf?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      I remember you. You're the",
        "<ce>                       %ra who failed that simple",
        "<ce>                     delivery assignment.  %oth, I",
        "<ce>                         have no time for you."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%G's a thoroughly-respectable ruler, with kleptomaniac tendencies.",
        "<--->",
        "A big-time jewelry smuggler, from what I hear."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "One of _questgiver_'s fences. _qgfriend_ practically lives at __qgfriend_.",
        "<--->",
        "That =qgfriend_? _qgfriend_ is a fence for a den of smugglers at __qgfriend_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_ of",
        " __questgiver_ has asked me",
        " to deliver a certain _item_ to",
        " an associate named _qgfriend_.",
        " _qgfriend_'s current haunt is",
        " __qgfriend_ in ___qgfriend_,",
        " a journey of about =queston_ days.",
        " That's how long I have, anyway."
      ]
    }
  ]
};
