// Translated from vendor/dfu-quests/Quests/G0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "G0B00Y00",
  "title": "The Arm of Fury",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/G0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the Order's traitor in the hideout, ___mondun_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondun_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The traitor is dead, and Kynareth's fury is appeased.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The traitor lives, and the Kynaran Order's fury goes unanswered.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondun_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_nightblade_": {
      "foe": "is Nightblade"
    },
    "_assassin_": {
      "foe": "is Assassin"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    },
    "_knight_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondun_ ",
        "log 1010 step 0 ",
        "pick one of _S.05_ _S.06_ _S.07_ _S.08_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _mondead_ and _qgclicked_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _assassin_ saying 1020 ",
        "killed 1 _knight_ saying 1020 ",
        "killed 1 _spellsword_ saying 1020 ",
        "killed 1 _nightblade_ saying 1020 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _assassin_ at _mondun_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _knight_ at _mondun_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _spellsword_ at _mondun_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _nightblade_ at _mondun_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               Our order demands retribution on a former",
        "<ce>                member who has turned traitor. Will you",
        "<ce>                  be the strong arm of our fury, %pcf?",
        "                                     <--->",
        "<ce>                  The Goddess has spoken to us in our",
        "<ce>                 auguries, and she demands the blood of",
        "<ce>                 the foul villain who has profaned her",
        "<ce>                  name. Help us to appease our angered",
        "<ce>                           mistress Kynareth."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 An ignoble reply. I expected better."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Very good. The traitor is a killer",
        "<ce>                   who has taken refuge in ___mondun_",
        "<ce>                  to the %di. If you have not returned",
        "<ce>                 in =queston_ days, your honor will be",
        "<ce>               forfeit and another will take your place.",
        "<ce>                     Do not fail us in this, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  The traitor is not dead. Do not try",
        "<ce>                       to convince me otherwise."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Well done. You have reason to be proud."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That skulker ran off to ___mondun_ like the hounds of hell were behind him.",
        "<--->",
        "<ce>             _qgiver_ can't just let the shiftless bum go",
        "<ce>                after what %g did to the Kynaran Order."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The traitor is apparently tougher than _qgiver_ thought. What an escape.",
        "<--->",
        "The renegade has moved north I hear, but the memory still plagues the order."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The traitor's story just proves it: you don't play around with the Kynaran Order.",
        "<--->",
        "I always thought the Order would be more merciful to that dolt."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, you slew that traitor for the Order. The least I can do is say hello."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You let that traitor go. I have nothing to say to you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Kynaran Order in ___qgiver_",
        " has sent me to find and slay a traitor",
        " to the Order in a hideout,",
        " ___mondun_. I have",
        " =queston_ days to accomplish this."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    \"So...the Kynaran Order...sent",
        "<ce>                    you to kill...me. Tell them...I",
        "<ce>                           spit on their...\"",
        "<ce>                          The traitor is dead."
      ]
    }
  ]
};
