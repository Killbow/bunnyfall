// Translated from vendor/dfu-quests/Quests/N0B40Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B40Y07",
  "title": "Banish Daedra",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B40Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "bind",
        "text": "Draw blood from =daedra_ in ___mondung_, then read _qgiver_'s scroll to bind it",
        "done": {
          "task": "_S.08_"
        },
        "fail": {
          "task": "_S.05_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "banish",
        "text": "Cast the standard Banish Daedra on =daedra_. _qgiver_ wants it banished, not slain.",
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.10_"
        },
        "fail": {
          "task": "_S.06_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.10_"
        },
        "done": {
          "any": [
            {
              "task": "_reward_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "name",
        "text": "_qgiver_ wants back the scroll with =daedra_'s true name, to call it again.",
        "choices": [
          {
            "id": "keep",
            "text": "Give the scroll back",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Burn it, and the daedra stays in Oblivion",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "returned",
        "text": "=daedra_ is banished, and _qgiver_ has its true name for next time.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "burned",
        "text": "=daedra_ is banished, and its true name is ash.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "Generic_Temple": 3,
          "The_Mages_Guild": -2
        }
      },
      {
        "id": "slain",
        "text": "You killed =daedra_ instead of banishing it, and _qgiver_ showed you the door.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "=daedra_ still vexes ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_book_": {
      "item": "book"
    },
    "_spellScroll_": {
      "item": "letter used 1030"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dummydaedra_": {
      "person": "face 249 factiontype Daedra remote"
    },
    "_mondung_": {
      "place": "remote dungeon9"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_daedra_": {
      "foe": "is Frost_daedra"
    },
    "_firedaedra_": {
      "foe": "is Fire_daedra"
    }
  },
  "stages": [
    {
      "head": "Place aide remote dungeon",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "get item _spellScroll_ ",
        "place foe _daedra_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.10_ and not _S.06_ ",
        "give pc _book_ ",
        "unset _qgclicked_ ",
        "end quest "
      ]
    },
    {
      "head": "_out_ task:",
      "do": [
        "remove foe _daedra_"
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "take _spellScroll_ from pc ",
        "say 1050",
        "create foe _firedaedra_ every 1 minutes 1 times with 100% success",
        "say 1051 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "killed 1 _daedra_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _daedra_ ",
        "_spellScroll_ used do _S.08_ "
      ]
    },
    {
      "head": "until _S.07_ performed:",
      "do": [
        "_spellScroll_ used do _S.05_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "cast Banish_Daedra spell do _out_ ",
        "restrain foe _daedra_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _qgclicked_ and _S.06_ ",
        "say 1040 ",
        "end quest "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _out_ and not _S.06_ ",
        "say 1060 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I don't know if you can assist me at",
        "<ce>                        all, %pcf. I'm looking",
        "<ce>                  for a mage powerful enough to cast",
        "<ce>                  the spell Banish Daedra with little",
        "<ce>                     chance of failure. Could you?",
        "                                     <--->",
        "<ce>                   Banish Daedra is one of the most",
        "<ce>                  difficult of the standard circinate",
        "<ce>                  spells to cast. Few spells require",
        "<ce>                  more innate magicka and skill. You",
        "<ce>                  wouldn't happen to be able to cast",
        "<ce>                       Banish Daedra, would you?",
        "                                     <--->",
        "<ce>                  It is a great irony that summoning",
        "<ce>                    a daedra is a relatively simple",
        "<ce>                  matter, but banishing them, not so.",
        "<ce>                    You wouldn't happen to have the",
        "<ce>                 power to cast the standard circinate",
        "<ce>                    spell Banish Daedra, would you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Ah, well, the search goes on."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   I sincerely hope you're not lying",
        "<ce>                     about this. I don't want this",
        "<ce>                    particular daedra slain, for I",
        "<ce>                   may need its services later, but",
        "<ce>                    it's a vexatious presence right",
        "<ce>                    now. And don't make up a spell",
        "<ce>                    like Banish Daedra in the Spell",
        "<ce>                   Maker. It has to be the standard,",
        "<ce>                  basic circinate spell. Now, because",
        "<ce>                    I was the one who summoned this",
        "<ce>                 daedra, I can make your job somewhat",
        "<ce>                    easier, but you must follow my",
        "<ce>               instructions exactly.  Take this scroll,",
        "<ce>                 which contains a spell to momentarily",
        "<ce>                  imprison the daedra using its true",
        "<ce>                 name.  Before using it, however, you",
        "<ce>                 must be sure to draw blood from your",
        "<ce>                  target, or it may backfire with un-",
        "<ce>                 predictable results.  Once the daedra",
        "<ce>                 is imprisoned, Banish Daedra has very",
        "<ce>                 little chance of failing.  The daedra",
        "<ce>                  in question is over in ___mondung_.",
        "<ce>                I'll expect you back in =queston_ days.",
        "<ce>                        Good luck to you, %pct."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Well done, %pct. Now, I",
        "<ce>                   don't have any gold to offer you,",
        "<ce>                   but here's a book I particularly",
        "<ce>                               enjoyed."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Daedra seem to be attracted to ___mondung_. Must be something spiritual about it.",
        "<--->",
        "<ce>      Old _qgiver_ is forever summoning things up and",
        "<ce>                           getting %g2-self in trouble."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The daedric stars last night shone particularly bright."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_qgiver_'s daedra is gone for now. But daedra have a habit of returning.",
        "<--->",
        "___mondung_ is relatively purged of daedric influence, at least for now."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Are you enjoying that book, %pcf? I found it rather illuminating, myself."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     If you didn't have the spell",
        "<ce>                   Banish Daedra, you shouldn't have",
        "<ce>                    taken the quest. Now leave me."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the Mages",
        " Guild in ___qgiver_",
        " has sent me to ___mondung_",
        " where I am to cast the spell Banish",
        " Daedra on a daedra. _qgiver_",
        " gave me a scroll with a spell to",
        " imprison the daedra briefly in order",
        " to make it easier to banish, but the spell",
        " will only work if I first draw blood.",
        " Within =queston_ days, I am to return, mission successful."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Zanoth na' =daedra_.",
        " Zanoth na' ==dummydaedra_.",
        " Senet seneth mor."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  You blundering fool, I specifically",
        "<ce>                instructed you to banish =daedra_, not",
        "<ce>                  kill it.  Now I will have to go to",
        "<ce>                    the trouble of learning another",
        "<ce>                  daedra's true name.  Your presence",
        "<ce>                   here has become oppressive, %pcf.",
        "<ce>                         Please leave at once."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                     A burst of flame consumes the",
        "<ce>                   scroll as you read the last word."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                          I am =firedaedra_.",
        "<ce>                           Who calls me from",
        "<ce>                         my home in Oblivion?"
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                        The daedra =daedra_ has",
        "<ce>                      been properly banished back",
        "<ce>                       to the Plane of Oblivion.",
        "   "
      ]
    }
  ],
  "order": [
    "cast:_book_",
    "cast:_spellScroll_",
    "cast:_qgiver_",
    "cast:_dummydaedra_",
    "cast:_mondung_",
    "task:0",
    "cast:_queston_",
    "cast:_daedra_",
    "cast:_firedaedra_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13"
  ]
};
