// Translated from vendor/dfu-quests/Quests/M0B50Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B50Y09",
  "title": "Hunt for a Gargoyle",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B50Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the gargoyle that lairs in ___dungeon_",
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
              "task": "_victory_"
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
        "id": "payment",
        "text": "The merchant's purse is light for a gargoyle.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the fee, as agreed",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Waive it for the Guild's good name",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "fee",
        "text": "The gargoyle is rubble and the fee is paid.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "waived",
        "text": "The gargoyle is rubble, and the Guild's name is the better for it.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Fighters_Guild": 5
        }
      },
      {
        "id": "failed",
        "text": "The gargoyle still lairs in ___dungeon_.",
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
      "place": "remote dungeon8"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_end_": {
      "clock": "00:00"
    },
    "_monster_": {
      "foe": "is Gargoyle"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ ",
        "place foe _monster_ at _dungeon_ "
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
        "killed 1 _monster_ saying 1011 "
      ]
    },
    {
      "head": "_victory_ task:",
      "do": [
        "when _S.01_ and _qgclicked_",
        "give pc _gold_ ",
        "start timer _end_"
      ]
    },
    {
      "head": "_end_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _clearclick_ "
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
        "when _map_ and _victory_ ",
        "reveal _newdung_ readmap",
        "say 1080"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              A certain merchant needs to have a monster,",
        "<ce>               a gargoyle to be precise, dispatched. The",
        "<ce>               pay is a modest _gold_ gold pieces. Can I",
        "<ce>                     have your help in this matter?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Hmmm. Not the brave, heroic",
        "<ce>                             sort I guess."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               It seems this merchant hired a wizard to",
        "<ce>                build him a grand mansion. Then the poor",
        "<ce>               fool tried to cheat the mage of his wages.",
        "<ce>               The wizard grew angry and animated one of",
        "<ce>                the stone gargoyles on the new mansion.",
        "<ce>                   It has been attacking the merchant",
        "<ce>                   ceaselessly. Go out to ___dungeon_",
        "<ce>                     and kill the thing. You've got",
        "<ce>                   =2dung_ days to complete the task."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Hail to the hero, %pcn!",
        "<ce>                     Well done! This paltry fee of",
        "<ce>                    _gold_ is hardly a worthy reward",
        "<ce>                            for such a deed."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                  The Mages Guild has refused to kill",
        "<ce>                that rampaging gargoyle. They claim it's",
        "<ce>                    not their fault. Lazy bastards."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 Some merchant was killed recently. I",
        "<ce>                 hear that a gargoyle was seen hovering",
        "<ce>                             over his body."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                The Fighters Guild took out a gargoyle.",
        "<ce>                  Those guys are good to have around."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                   Well done with the gargoyle %pcn."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  That gargoyle killed the merchant.",
        "<ce>                  You should never have taken the job.",
        "<ce>                    Now you've made yourself and the",
        "<ce>                            guild look bad."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " The Fighters Guild of ___qgiver_",
        " charged me with the duty of destroying a",
        " gargoyle that lairs in ___dungeon_.",
        " I have =2dung_ days to finish the task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The _monster_ is dead.",
        "<ce>                         Hopefully that foolish",
        "<ce>                       merchant has learned never",
        "<ce>                            to cheat a mage."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                     Maybe this map to ___newdung_",
        "<ce>                    will sweeten the deal a little."
      ]
    }
  ]
};
