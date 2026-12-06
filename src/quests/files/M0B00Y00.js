// Translated from vendor/dfu-quests/Quests/M0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y00",
  "title": "Hunt for a Lycanthrope",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the lycanthrope in its lair, ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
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
        "text": "The beast is dead and the farmers are safe.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Guild gave the job to someone else.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_werewolf_": {
      "foe": "is Werewolf"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    },
    "_bear_": {
      "foe": "is Grizzley_bear"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _nomap_ ",
        "pick one of _S.06_ _S.07_ _S.08_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _werewolf_ saying 1020 ",
        "killed 1 _wereboar_ saying 1020 ",
        "killed 1 _bear_ saying 1021 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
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
      "head": "_S.06_ task:",
      "do": [
        "place foe _bear_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _wereboar_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _werewolf_ at _mondung_ "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _map_ and _pcgetsgold_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>          We've got a little job you might be interested in.",
        "<ce>            Seems there's a loup -- whatcha call your basic",
        "<ce>             werewolf, wereboar, or some kind o' werebeasty",
        "<ce>                 that's been bothering a lot of farmers",
        "<ce>              in the area, and we need someone to kill it.",
        "<ce>          It'll mean _reward_ gold in your pocket. That sound",
        "<ce>                          interesting to you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Fine. Guess someone else'll have to do it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Great. You'll find the loup over in",
        "<ce>                     ___mondung_. We need the poor",
        "<ce>                 brute dead in =1stparton_ days, so you",
        "<ce>                      better be on your way, kid."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>               Loup too much for you, kid, or didn't you",
        "<ce>               even try? Ah well, it's probably moved on",
        "<ce>                        by now anyhow. Too bad."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Good job, Loup-killer. Enjoy yer gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I've heard there's some kind of werewolf on the loose around here.",
        "<--->",
        "I hear the wereboar's found a lair in someplace called ___mondung_.",
        "<--->",
        "Didja hear that howling last night? Wolf howling?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Werewolves are real nomads, I guess. I hear our loup moved down south.",
        "<--->",
        "My cousin tells me that our wereboar was spotted down south a ways."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear they found out that werething was a priest during the day!",
        "<--->",
        "A lot of people feel safer knowing that werebeast is dead.",
        "<--->",
        "You heard about that werewolf some %ra hunted down?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>           Thanks for taking care of that werecritter %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Get outta here. You're so pathetic.",
        "<ce>                  You couldn't even handle a werewolf."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   The lycanthrope threat is ended."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                     This must be the \"werebeast\"",
        "<ce>                      everyone is afraid of. Just",
        "<ce>                       an ordinary grizzly bear."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___questgiver_ has hired",
        " me to kill a troublesome werewolf,",
        " wereboar, or whatever, in its lair,",
        " ___mondung_. The beast needs",
        " to be dead in =1stparton_ days",
        " time for me to collect my payment."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                    Here's a map to a place called",
        "<ce>                     ___newdung_.  All the killing",
        "<ce>                      and treasure you can handle.",
        "<ce>                          Knock yourself out."
      ]
    }
  ]
};
