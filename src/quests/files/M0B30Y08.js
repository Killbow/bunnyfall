// Translated from vendor/dfu-quests/Quests/M0B30Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B30Y08",
  "title": "Domestic Squabble",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B30Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Put the dead husband haunting _house_ in __house_ to rest. He walks after dark.",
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
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "task": "_mapvict_"
            }
          ]
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The widow's husband rests at last.",
        "on": {
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "task": "_mapvict_"
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The zombie still haunts _house_.",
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
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Zombie"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _house_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _map_ _nomap_ _nomap_ ",
        "pc at _house_ set _S.04_ ",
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
        "killed 1 _monster_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ and _nomap_",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_mapvict_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ and _map_",
        "give pc _gold_ ",
        "reveal _newdung_ readmap",
        "say 1080",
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
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "daily from 05:00 to 19:00 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and not _S.05_ ",
        "place foe _monster_ at _house_ "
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
      "head": "_S.09_ task:",
      "do": [
        "when _map_ and _S.02_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Bit of a rummy domestic squabble, %pcf.",
        "<ce>                   Seems that this woman in __house_",
        "<ce>                has asked that someone rid her place of",
        "<ce>               her husband. The only problem is that he",
        "<ce>               is dead. Are you willing to take this on?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                Too bad. Normally only the temples get",
        "<ce>                jobs like this. You've passed up a good",
        "<ce>                               one %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Her husband is a zombie. He hides out",
        "<ce>               somewhere during day. She never sees him",
        "<ce>                 in _house_ then. At night he wanders",
        "<ce>                 around the place. Put him out of his",
        "<ce>               misery and get back here in =2dung_ days,",
        "<ce>                  and it's worth _gold_ gold to you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               Was the old boy as foul-smelling as they",
        "<ce>                say? Like a drawer of knickers left in",
        "<ce>                  the rain for a month. Well, here is",
        "<ce>                            your pay, %pcn."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                 Did you hear? Some old biddy says her",
        "<ce>                husband has returned from the grave to",
        "<ce>                              haunt her."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 They found a woman dead in her home.",
        "<ce>                  The rotted corpse of her long-dead",
        "<ce>                    husband was found next to her."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 I hear the Fighters Guild sent some",
        "<ce>                tough over to take care of that zombie.",
        "<ce>                    They're a good lot, the guild."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  You did well with that zombie %pcn."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                The zombie was too much, huh? Shouldn't",
        "<ce>                     ever take a job you can't do."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " the Fighters Guild of ___qgiver_",
        " hired me to rid _house_ in",
        " __house_ of a zombie that is",
        " haunting it. I have =2dung_ days",
        " to finish the task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The _monster_ is dead.",
        "<ce>                      His wife can sleep safely."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                       Hey %pcf, if you thought",
        "<ce>                     zombie-killing was fun, take",
        "<ce>                    this map to a monster-infested",
        "<ce>                       hole called ___newdung_.",
        "<ce>                       Should be a vacation for",
        "<ce>                            a %ra like you."
      ]
    }
  ]
};
