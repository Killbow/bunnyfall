// Translated from vendor/dfu-quests/Quests/M0B00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y06",
  "title": "Wild Animal",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the wild beast loose in _house_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ for your pay",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The beast is dead and the citizen's house is safe.",
        "on": {
          "task": "_S.02_"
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
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "local random"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_2dung_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_bear_": {
      "foe": "is Grizzley_bear"
    },
    "_tiger_": {
      "foe": "is Sabretooth_tiger"
    },
    "_harpy_": {
      "foe": "is Harpy"
    },
    "_spider_": {
      "foe": "is Spider"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _house_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _nomap_ ",
        "pick one of _monster1_ _monster2_ _monster3_ _monster4_ ",
        "create npc at _house_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _spider_ saying 1013 ",
        "killed 1 _tiger_ saying 1014 ",
        "killed 1 _harpy_ saying 1012 ",
        "killed 1 _bear_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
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
      "head": "_S.06_ task:",
      "do": [
        "when _map_ and _S.02_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    },
    {
      "head": "_monster1_ task:",
      "do": [
        "say 1021 ",
        "place foe _bear_ at _house_ "
      ]
    },
    {
      "head": "_monster2_ task:",
      "do": [
        "say 1022 ",
        "place foe _harpy_ at _house_ "
      ]
    },
    {
      "head": "_monster3_ task:",
      "do": [
        "say 1023 ",
        "place foe _spider_ at _house_ "
      ]
    },
    {
      "head": "_monster4_ task:",
      "do": [
        "say 1024 ",
        "place foe _tiger_ at _house_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            I am _qgiver_.",
        "<ce>                We have a request from a local citizen.",
        "<ce>                It seems a wild animal has gotten into",
        "<ce>                 his place. We need someone to go kill",
        "<ce>              the thing. The guild will pay _gold_ gold.",
        "<ce>                         Do you want it %pcn?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      I'm sure someone else will",
        "<ce>                      be willing to take care of",
        "<ce>                          this nuisance bear."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    \"OK, %pcf. Get over to _house_",
        "<ce>                 here in town. Get it done in one day.",
        "<ce>               Nobody wants an animal left roaming around",
        "<ce>                in their place. Come back here when the",
        "<ce>                 beast is dead and I'll have your pay",
        "<ce>                           waiting for you.\"",
        "<ce>                                    ",
        "<ce>                  _qgiver_ calls out, \"Hey, what kind",
        "<ce> of animal is it in _house_?\""
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Well done, %pcf.",
        "<ce>                       Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Did you hear? An animal got into a building in town. I hope they kill it soon."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That creature mauled some woman before being chased out of town. What a pity."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Fighters Guild killed that bear that got into _house_. It's a good thing we have them around."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Good job killin' that beast. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I hear that a critter ate the guy that owned the house. Gave us a bad rep. Try to do better next time."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_",
        " has asked me to slay a wild beast which",
        " has gotten into _house_. It's got to",
        " be done in one day."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                           The bear is dead."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                          The harpy is dead."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                          The spider is dead."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                          The tiger is dead."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                   You hear a voice call out from an",
        "<ce>                      upper floor, \"It's a bear.\""
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                   You hear a voice call out from an",
        "<ce>                      upper floor, \"It's a harpy.\""
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                   You hear a voice call out from an",
        "<ce>                     upper floor, \"It's a spider.\""
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>                   You hear a voice call out from an",
        "<ce>                      upper floor, \"It's a tiger.\""
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                 By the way, since you seemed to have",
        "<ce>                  so much fun with that beast, here's",
        "<ce>              a map to ___newdung_.  Knock yourself out."
      ]
    }
  ]
};
