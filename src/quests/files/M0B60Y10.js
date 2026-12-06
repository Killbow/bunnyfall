// Translated from vendor/dfu-quests/Quests/M0B60Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B60Y10",
  "title": "Hunt for an Atronach",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B60Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the atronach a rogue mage summoned into __dungeon_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "any": [
            {
              "task": "_S.12_"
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
        "id": "discretion",
        "text": "The client wants the rogue summoner's work kept quiet.",
        "choices": [
          {
            "id": "keep",
            "text": "Keep it quiet and take the fee",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Tell the Mages Guild about the summoner",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "quiet",
        "text": "The atronach is gone, and so is any word of it.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard",
        "standing": {
          "The_Fighters_Guild": 2
        }
      },
      {
        "id": "reported",
        "text": "The atronach is gone, and the Mages Guild knows who summoned it.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Mages_Guild": 5,
          "The_Fighters_Guild": -2
        }
      },
      {
        "id": "failed",
        "text": "The atronach still stands in __dungeon_.",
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
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_fire_": {
      "foe": "is Fire_atronach"
    },
    "_flesh_": {
      "foe": "is Flesh_atronach"
    },
    "_iron_": {
      "foe": "is Iron_atronach"
    },
    "_ice_": {
      "foe": "is Ice_atronach"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _nomap_ ",
        "pick one of _S.04_ _S.05_ _S.06_ _S.07_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _ice_ saying 1011 ",
        "killed 1 _fire_ saying 1011 ",
        "killed 1 _flesh_ saying 1011 ",
        "killed 1 _iron_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _clearclick_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "place foe _iron_ at _dungeon_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _ice_ at _dungeon_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _flesh_ at _dungeon_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _fire_ at _dungeon_ "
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
      "head": "_S.10_ task:",
      "do": [
        "when _map_ and _S.02_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _nomap_ and _S.02_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.10_ or _S.11_ ",
        "give pc _gold_",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                We have a new client who wants someone",
        "<ce>                to hunt down an atronach, an elemental",
        "<ce>              golem type critter. The pay is _gold_ gold.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     You must prefer the low-risk",
        "<ce>                       jobs, like hunting rats."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  A young dandy what I have sworn to",
        "<ce>                   keep unnamed, was screwing around",
        "<ce>               with magic, illegally. Like a melonhead,",
        "<ce>                  he up and conjures an atronach. The",
        "<ce>                thing's gotta be destroyed before those",
        "<ce>                Mages Guild blokes find out. The thing",
        "<ce>                 fled into the depths of ___dungeon_.",
        "<ce>                      If you can do this quest in",
        "<ce>                    =2dung_ days, you'll get paid."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          Bang-up job, %pct.",
        "<ce>                    Those Mages Guild bananas ain't",
        "<ce>                   wise to our client's shenanigans.",
        "<ce>                     He'll be happy to pay up the",
        "<ce>                          _gold_ gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                The Viscount's son has not been himself",
        "<ce>                lately. That's what he gets for trying",
        "<ce>                to learn magic. Ought to stick to what",
        "<ce>                            he knows best."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                  The Mages Guild has requested that",
        "<ce>                         %t %rn give them the",
        "<ce>                  right to punish the Viscount's son.",
        "<ce>                   It seems he summoned an atronach",
        "<ce>                           which went rogue."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                  The Viscount's son joined the Mages",
        "<ce>                 Guild recently. Wonder why he changed",
        "<ce>                         his mind about them?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                       Atronachs zero, %pcf one.",
        "<ce>               You'll go far in the guild at this rate."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  You shouldn't have taken the job to",
        "<ce>               kill the atronach if you couldn't handle",
        "<ce>     it. Now the Viscount's son faces charges of illegal sorcery."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " The Fighters Guild of ___qgiver_",
        " hired me to discreetly off an atronach",
        " some non-guild mage summoned up.",
        " It's holed up in __dungeon_.",
        " I have =2dung_ days to finish the task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         The atronach is dead.",
        "<ce>                       Hopefully the Mages Guild",
        "<ce>                       won't find out about it."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                       And, since you was such a",
        "<ce>                     sport about it, here's a map",
        "<ce>                     to a place called ___newdung_",
        "<ce>                      that's supposed to be chock",
        "<ce>                     full o' loot.  Knock yerself",
        "<ce>                              out, %pcf."
      ]
    }
  ]
};
