// Translated from vendor/dfu-quests/Quests/L0B00Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B00Y02",
  "title": "Disagreeable Competition",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B00Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "freelancer",
        "text": "Account =assassin_, the freelance assassin at work in ___mondung_",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "employer",
        "text": "Account =assassin_'s employer, =boss_, in ___stronghold_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_stronghold_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.07_"
        }
      }
    ],
    "success": "both",
    "outcomes": [
      {
        "id": "both",
        "text": "=assassin_ and =boss_ are both accounted, and the Brotherhood's monopoly stands.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "standard"
      },
      {
        "id": "partial",
        "text": "=assassin_ is dead but =boss_ lives. The Brotherhood called it enough, and paid nothing.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "=assassin_ still undercuts the Brotherhood.",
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
    "_letter_": {
      "item": "letter used 1011"
    },
    "_qgiver_": {
      "person": "face 110 group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_stronghold_": {
      "place": "remote dungeon2"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 5"
    },
    "_assassin_": {
      "foe": "is Assassin"
    },
    "_boss_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "give item _letter_ to _assassin_ ",
        "_letter_ used do _S.05_ ",
        "place foe _boss_ at _stronghold_ ",
        "place foe _assassin_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "variable _reward_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 1 _assassin_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "killed 1 _boss_ ",
        "say 1014 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "reveal _stronghold_ readmap",
        "log 1012 step 1 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.03_ and not _S.04_ and _qgclicked_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.03_ and _S.04_ and _qgclicked_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when not _S.03_ and not _S.04_ and _qgclicked_ ",
        "clear _qgclicked_ _S.08_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 There is another assassination group",
        "<ce>                      budding in %reg, which must",
        "<ce>                 be crushed before it can bloom. I want",
        "<ce>                 you to move in, account the assassin,",
        "<ce>                 and then the man or woman who ordered",
        "<ce>                  the assassination. You do have time",
        "<ce>                        for this endeavor, yes?",
        "                                     <--->",
        "<ce>                 The Dark Brotherhood has been the sole",
        "<ce>                 assassin's guild in Tamriel since the",
        "<ce>                   Second Era. We intend to keep that",
        "<ce>                monopoly. There is a freelance assassin",
        "<ce>                who has been flaunting us for some time,",
        "<ce>                         but =assassin_'s luck",
        "<ce>                  has ended. I want you to teach %g2 a",
        "<ce>                 permanent lesson, and then repeat the",
        "<ce>                    lesson for %g3 foolish employer."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    No? How strange and troubling."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Good. Now then, we know that the",
        "<ce>                         assassin, =assassin_,",
        "<ce>                  has pursued %g3 quarry to a dungeon",
        "<ce>                         called ___mondung_. If",
        "<ce>                  you have not found any clues to the",
        "<ce>                  employer's whereabouts, return here.",
        "<ce>                   I would, of course, prefer for you",
        "<ce>                         to account =assassin_",
        "<ce>                   and %g3 employer both, but I'd be",
        "<ce>                    reasonably satisfied with merely",
        "<ce>                    the freelancer's death. Take no",
        "<ce>                     longer than =queston_ days for",
        "<ce>                           both accountings."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Excellent, %pct. We would",
        "<ce>               have been happy with just the termination",
        "<ce>                       of =assassin_, but now the",
        "<ce>                        acquaintances of =boss_",
        "<ce>                will know that the Dark Brotherhood does",
        "<ce>                 not take well to amateur competition."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That =assassin_ has been a freelance assassin in %reg for years now.",
        "<--->",
        "=assassin_ isn't the best in the business, but %g has a lot of enthusiasm."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=assassin_ just proves you can work outside of the Brotherhood.",
        "<--->",
        "Apparently the Brotherhood can't stop all the freelancers in Tamriel."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=boss_ thought %g could save a few gold pieces by hiring =assassin_ ... idiot.",
        "<--->",
        "It just doesn't pay to use assassins other than the Brotherhood, ask =boss_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "And how are you, slayer of the rogue _assassin_?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>             You're that worthless thug who can't account",
        "<ce>                 a bumbling freelancer like =assassin_.",
        "<ce>                  Why should I waste my breath on you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the Dark",
        " Brotherhood in ___qgiver_",
        " has me paying a visit on =assassin_,",
        " a competing assassin, where %g is completing a contract",
        " in ___mondung_. If I can find any",
        " clues about =assassin_'s employer,",
        " I am to account him or her also.",
        " Either way, the whole bloody business needs",
        " to be done in =queston_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "After slaying %n,",
        " go to ___stronghold_ in",
        " the wilderness of %reg",
        " for your reward.",
        " ",
        " ",
        " =boss_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I found a note on =assassin_'s body.",
        " %G3 employer is =boss_, and %g3",
        " stronghold is ___stronghold_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      You have slain =assassin_.",
        "<ce>                    The Brotherhood will be pleased."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                    =boss_ has joined %g3 employee.",
        "<ce>                    The Brotherhood will be pleased."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                 We would have preferred it if you had",
        "<ce>                         accounted =assassin_'s",
        "<ce>                 boss as well. But it's enough to know",
        "<ce>                         that =assassin_ can no",
        "<ce>                    longer be counted as part of the",
        "<ce>                              competition."
      ]
    }
  ]
};
