// Translated from vendor/dfu-quests/Quests/L0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B00Y00",
  "title": "A Renegade Member",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Find and slay the traitor hiding in ___mondun_",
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
        "text": "The traitor is settled, protesting to the last that the real traitor was someone else.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The traitor still breathes, and your honor is forfeit.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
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
    "_assassin_": {
      "foe": "is Assassin"
    },
    "_nightblade_": {
      "foe": "is Nightblade"
    },
    "_acrobat_": {
      "foe": "is Acrobat"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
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
        "killed 1 _nightblade_ saying 1021 ",
        "killed 1 _battlemage_ saying 1021 ",
        "killed 1 _acrobat_ saying 1021 ",
        "killed 1 _assassin_ saying 1021 "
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
        "place foe _nightblade_ at _mondun_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _battlemage_ at _mondun_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _acrobat_ at _mondun_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _assassin_ at _mondun_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                There is a traitor in the Brotherhood.",
        "<ce>               You will perform the necessary accounting",
        "<ce>                   on this liability, will you not?",
        "                                     <--->",
        "<ce>                 From time to time, the Brotherhood is",
        "<ce>                 forced to do an accounting in our own",
        "<ce>                books. A traitor has been found within",
        "<ce>                our order who must be settled. You have",
        "<ce>                    been selected to do the honors."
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
        "<ce>                   Very good. The traitor has taken",
        "<ce>                         refuge in ___mondun_",
        "<ce>                 to the %di. If you have not returned",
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
        "That assassin ran off to ___mondun_ like the hounds of hell were behind him.",
        "<--->",
        "_qgiver_ can't just let that traitor go, after what %g did to the Brotherhood."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That traitor is apparently tougher than _qgiver_ thought. What an escape.",
        "<--->",
        "<ce>              The nightblade has moved north I hear, but",
        " the memory still plagues the Brotherhood."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The traitor's story just proves it: you don't play around with the Brotherhood.",
        "<--->",
        "I never thought the Brotherhood would be merciful to a dolt like that traitor assassin."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What do you need, o slayer of the traitor?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  I am ill at ease speaking with you.",
        "<ce>                  After all, I trusted you to account",
        "<ce>                       that traitor, didn't I?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood in ___qgiver_ has",
        " sent me to find and slay a traitor to the guild.",
        " The rogue assassin is hiding out in ___mondun_.",
        " I have =queston_ days to accomplish this."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                        \"I am not...the traitor",
        "<ce>                     you...think I am. The...real",
        "<ce>            traitor is...\" The contract has been fulfilled."
      ]
    }
  ]
};
