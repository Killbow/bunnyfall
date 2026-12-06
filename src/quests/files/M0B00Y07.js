// Translated from vendor/dfu-quests/Quests/M0B00Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y07",
  "title": "Unwanted Houseguest",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the animal that got into _house_ in __house_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your pay",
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
        "text": "The animal is dead and the client is safe, for now.",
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
      "place": "remote random"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_2dung_": {
      "clock": "1.00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Sabretooth_tiger"
    },
    "_bear_": {
      "foe": "is Grizzley_bear"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ ",
        "pick one of _monster1_ _monster2_ ",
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
        "killed 1 _monster_ saying 1011 ",
        "killed 1 _bear_ saying 1012 "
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
        "place foe _bear_ at _house_ "
      ]
    },
    {
      "head": "_monster2_ task:",
      "do": [
        "place foe _monster_ at _house_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 Every once in a while we get an idiot",
        "<ce>                 like this client. Some fool left his",
        "<ce>               back door open and a wild animal got in.",
        "<ce>                He seems rather confused as to whether",
        "<ce>                it is a bear or a tiger, but in either",
        "<ce>                  case, it wanted to eat him. We need",
        "<ce>                  you to go and slay the animal. Your",
        "<ce>                     standard fee is _gold_ gold.",
        "<ce>                         Want to take it %pcn?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Gotcha. Let the tiger have him. The",
        "<ce>                  guy is a fool for letting it in in",
        "<ce>                         the first place, eh?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Great. Go over to _house_ in",
        "<ce>                    __house_. I'll give you =2dung_",
        "<ce>                  days to kill it and get back to me."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        No great difficulties I",
        "<ce>                      trust? Thought not. Here's",
        "<ce>                           your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   I hear there's a tiger trapped in",
        "<ce>                      _house_. He's going to have",
        "<ce>                        to pay to get it slain."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "A tiger killed some poor bloke in his own home. A terrible tragedy."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Didn't you kill that rampaging tiger that got into _house_?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Good going with that tiger."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Tigers are tough. Maybe we should start you out with chipmunks. What a putz."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ in ___qgiver_ gave",
        " me the job of killing a tiger or bear",
        " that got into _house_",
        " in __house_. If I get back",
        " to him within =2dung_ days I get",
        " _gold_ gold pieces."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The _monster_ is dead."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                          The _bear_ is dead."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                      Hey, I just remembered, one",
        "<ce>                       of the members just found",
        "<ce>                       this map to ___newdung_.",
        "<ce>                   Don't kill everything in one day."
      ]
    }
  ]
};
