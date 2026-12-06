// Translated from vendor/dfu-quests/Quests/B0B00Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B00Y01",
  "title": "Retribution",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B00Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Hunt down and slay the traitor =monster_ in ___mondun_",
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
        "text": "The traitor is dead, and the order's honor is answered.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The traitor =monster_ still lives, and the order's honor goes unanswered.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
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
    "_monster_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondun_ ",
        "log 1010 step 0 ",
        "place foe _monster_ at _mondun_ "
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
        "killed 1 _monster_ saying 1011 "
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
        "when not _mondead_ and _qgclicked_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    We have a traitor in __qgiver_,",
        "<ce>                 a villainous _monster_ who has turned",
        "<ce>                 against %g3 brethren. Our honor is at",
        "<ce>                         stake, %pct. Join our",
        "<ce>                            righteous fury.",
        "                                     <--->",
        "<ce>                      __qgiver_ has been betrayed",
        "<ce>                       by a perfidious _monster_.",
        "<ce>                  Will you help us track the cowardly",
        "<ce>                     villain down and destroy %g2?"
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
        "<ce>                 Very good. The traitor is a _monster_",
        "<ce>                     named =monster_ who has taken",
        "<ce>                      refuge in ___mondun_ to the",
        "<ce>                     %di. If you have not returned",
        "<ce>                 in =queston_ days, your honor will be",
        "<ce>               forfeit and another will take your place.",
        "<ce>                     Do not fail us in this, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                 The _monster_ is not dead. Do not try",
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
        "That _monster_ ran off to ___mondun_ like the hounds of hell were behind him.",
        "<--->",
        "_qgiver_ can't just let =monster_ go after what %g did to the %kno."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=monster_ is apparently tougher than _qgiver_ thought. What an escape.",
        "<--->",
        "=monster_ has moved north I hear, but %g3 memory still plagues the order."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=monster_'s story just proves it. You don't play around with the %kno.",
        "<--->",
        "I always thought the Order would be more merciful to a dolt like =monster_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You have proven yourself in the =monster_ affair. How can we help you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "__qgiver_ has been embarrassed by the =monster_ affair. What do you want now?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The %kno in ___qgiver_",
        " has sent me to find and slay a _monster_",
        " called =monster_ in",
        " %g3 hideout, ___mondun_. I have",
        " =queston_ days to accomplish this."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               You have slain =monster_, the _monster_."
      ]
    }
  ]
};
