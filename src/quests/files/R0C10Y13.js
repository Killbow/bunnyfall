// Translated from vendor/dfu-quests/Quests/R0C10Y13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y13",
  "title": "A Peace Offering",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y13.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Bring _questgiver_'s peace offering, a _item_, to _contact_ at the palace in __palace_",
        "done": {
          "task": "_pcgetsgold_"
        },
        "mark": "_palace_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_contact_ accepted the _item_, and the quarrel with _questgiver_ may have been a misunderstanding after all.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The peace offering never arrived, and _contact_ suspects one of _questgiver_'s tricks.",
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
      "item": "trinket"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "face 1 group Local_3.0 remote"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "place npc _contact_ at _palace_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _reward_ ",
        "change repute with _questgiver_ by +20 ",
        "end quest "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _contact_ say 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  I have a mission of some diplomatic",
        "<ce>                    importance. A gift of peace that",
        "<ce>                 needs be exchanged.  As a favor to me,",
        "<ce>                 would you bring my gift to my friend,",
        "<ce>                               _contact_?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Is it the price, the inconvenience,",
        "<ce>                  or the lowliness of the mission that",
        "<ce>                       irks you, %pcf? No matter,",
        "<ce>                     I can easily find another %ra",
        "<ce>                        interested in furthering",
        "<ce>                        his political standing."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                           Very good, %pcf.",
        "<ce>                Now, listen carefully: take this _item_",
        "<ce>            to the palace in __palace_ and find a =contact_.",
        "<ce>                   That will be _contact_. %G will be",
        "<ce>                 expecting you, and will likely reward",
        "<ce>                  you for your trouble.  You'd best be",
        "<ce>                  on your way.  Do not fail me, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     Quickly now, begone!  This is",
        "<ce>                   no time for idle conversation. You",
        "<ce>                            have work to do."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Oh, what a lovely _item_.",
        "<ce>                        It's from _questgiver_?",
        "<ce>                      Well, perhaps this was just",
        "<ce>                     a misunderstanding after all.",
        "<ce>                     Here's _reward_ gold for your",
        "<ce>                          good services, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I hear _contact_ is considering breaking allegiance with _questgiver_.",
        "<--->",
        "_questgiver_ better do something to cement relations with _contact_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_questgiver_ and _contact_ seem more estranged than ever.",
        "<--->",
        "I wouldn't be surprised if _contact_ and _questgiver_ broke ties altogether."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_contact_ is supposed to be very pleased with the present from _questgiver_.",
        "<--->",
        "Thank %god _questgiver_ got that _item_ to _contact_. Could've been nasty."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, it's my agent of peace. How goes it with you, my friend?",
        "<--->",
        "%oth, if it isn't my favorite courier. How are you doing?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   By failing to bring _contact_ the",
        "<ce>                      _item_ you promised to deliver,",
        "<ce>                 you've made my peace plans rather more",
        "<ce>                            difficult, %pcf.",
        "<ce>                            Out of my sight."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "_questgiver_ has",
        " implied a reward if I go",
        " to __palace_ palace",
        " to bring a peace offering, a _item_",
        " to _contact_.  I must be there in",
        " =queston_ days or less."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                           Did _questgiver_",
        "<ce>                       not give you something for",
        "<ce>                   me?  Damnation, if this is one of",
        "<ce>                             %g3 tricks ..."
      ]
    }
  ]
};
