// Translated from vendor/dfu-quests/Quests/Q0C00Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y07",
  "title": "The Imprisoned Witch",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "free",
        "text": "Find _witch_, imprisoned in ___mondung_, and give her the _clothes_ to disguise her",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "return",
        "text": "Bring _witch_ back to ==qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_witch_ is home with her sisters, and ==qgiver_ owe you their respect.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The days ran out before _witch_ was brought home to ==qgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_clothes_": {
      "item": "womens_robe"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_witch_": {
      "person": "face 1 faction The_Prostitutes female remote"
    },
    "_daedra_": {
      "person": "face 105 factiontype Daedra"
    },
    "_mondung_": {
      "place": "remote dungeon3"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guard_": {
      "foe": "is Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _daedra_ ",
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "get item _clothes_ ",
        "place npc _witch_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "toting _clothes_ and _witch_ clicked ",
        "create foe _guard_ every 2 minutes 30 times with 50% success msg 1012 ",
        "hide npc _witch_ ",
        "say 1011 ",
        "add _witch_ face "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _S.03_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _queston_ and _S.01_ ",
        "say 1013 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                          Our sister _witch_",
        "<ce>                    has been imprisoned. We need",
        "<ce>                   someone like thee to rescue her.",
        "<ce>                           Art thou willing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       Thou hast a heart of ice,",
        "<ce>                           %pcf. For shame."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   If thou does this for us, we will",
        "<ce>                   be very grateful indeed. Give her",
        "<ce>                  these clothes to disguise her when",
        "<ce>                     you find her in ___mondung_.",
        "<ce>                 We will expect both of you back here",
        "<ce>                   in =queston_ days if not sooner."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          _witch_, it does my",
        "<ce>                 heart good to see thee here and well.",
        "<ce>                         %pcf, you have today",
        "<ce>                         earned the respect of",
        "<ce>                              ==qgiver_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "After they've finished interrogating _witch_, she's fire food.",
        "<--->",
        "There's going to be a hanging or a burning for _witch_ real soon."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_witch_'s execution was quite a sight. Fun for the whole family.",
        "<--->",
        "_witch_ is just ash now. All her spells couldn't help her."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_witch_ got away. They say ==qgiver_ was behind it.",
        "<--->",
        "_witch_ was never brought to justice. Never even really tortured."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "_witch_ is recovering nicely, %pcf, you'll be glad to know."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                          Our sister _witch_",
        "<ce>                    is dead, burned alive. Perhaps",
        "<ce>                   thou could've saved her, perhaps",
        "<ce>                  not. But you are not welcome here.",
        "<ce>                  Perhaps not for quite a long time."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " ==qgiver_ have sent",
        " me to ___mondung_",
        " where _witch_, a",
        " sister of the witches has been",
        " imprisoned. I am to give her",
        " a _clothes_ to disguise",
        " her, and return to ==qgiver_",
        " before =queston_ days",
        " have passed."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          ==qgiver_ sent you?",
        "<ce>                        Praise ==daedra_! I'll",
        "<ce>                         put on the _clothes_",
        "<ce>                     and we can slip out of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                          \"It's _witch_, the",
        "<ce>                        prisoner! Stop! Witch!\"",
        "                                     <--->",
        "<ce>                       \"No more prison for you,",
        "<ce>                           _witch_! Straight",
        "<ce>                       to execution this time!\"",
        "                                     <--->",
        "<ce>                             \"Halt! You're",
        "<ce>                               _witch_!\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      \"I think I can get back to",
        "<ce>                         ==qgiver_ from here,\"",
        "<ce>                          _witch_ thanks you",
        "<ce>                         and goes on her way."
      ]
    }
  ]
};
