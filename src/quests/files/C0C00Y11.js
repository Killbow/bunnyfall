// Translated from vendor/dfu-quests/Quests/C0C00Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0C00Y11",
  "title": "The Spook",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0C00Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "exorcise",
        "text": "Rid _house_ in __house_ of its undead haunting",
        "done": {
          "task": "_S.06_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The haunt in _house_ is laid, and _qgiver_ will speak well of you to the hierarchs.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "tried",
        "text": "You came back with the haunt still in _house_. At least you tried.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_house_ is still haunted.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "remote house2"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_ghost_": {
      "foe": "is Ghost"
    },
    "_skeleton_": {
      "foe": "is Skeletal_warrior"
    },
    "_wraith_": {
      "foe": "is Wraith"
    },
    "_zombie_": {
      "foe": "is Zombie"
    }
  },
  "stages": [
    {
      "head": "Item boobyprize gold range 2 to 2",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ ",
        "pick one of _S.02_ _S.03_ _S.04_ _S.05_ ",
        "pc at _house_ set _S.08_ ",
        "create npc at _house_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _questdone_ and _S.06_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "place foe _ghost_ at _house_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "place foe _skeleton_ at _house_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "place foe _wraith_ at _house_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _zombie_ at _house_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "killed 1 _ghost_ ",
        "killed 1 _skeleton_ ",
        "killed 1 _wraith_ ",
        "killed 1 _zombie_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _wraith_ saying 1011 ",
        "injured _zombie_ saying 1011 ",
        "injured _ghost_ saying 1011 ",
        "injured _skeleton_ saying 1011 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "start task _try_"
      ]
    },
    {
      "head": "variable _try_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _try_ and _questdone_ and not _S.06_ ",
        "say 1012 ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _questdone_ and not _S.06_ ",
        "clear _questdone_ _clearclick_ "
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
      "head": "_S.13_ task:",
      "do": [
        "when _map_ and _questdone_ ",
        "say 1080 ",
        "reveal _newdung_ readmap"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        You are not a member of",
        "<ce>                            __qgiver_, %pcn.",
        "<ce>                        However, you seem honest",
        "<ce>                      enough. I'll tell you what.",
        "<ce>                        A house over in __house_",
        "<ce>                        is being haunted by some",
        "<ce>                        sort of undead. We need",
        "<ce>                        someone to exorcise the",
        "<ce>                         spirit. Do this and it",
        "<ce>                         may change how we feel",
        "<ce>                               about you."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       This isn't going to look",
        "<ce>                           good to __qgiver_."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       If the haunt is too tough",
        "<ce>                      for you to handle yourself,",
        "<ce>                       don't do anything stupid.",
        "<ce>                       Go to _house_ in __house_.",
        "<ce>                    You have =traveltime_ days or we",
        "<ce>                        send someone else out to",
        "<ce>                              do the job."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    So you exorcised the place, eh?",
        "<ce>                    This will look good for you when",
        "<ce>                   I speak with the temple hierarchs."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_house_ is haunted by many powerful, evil spirits, they say."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_house_ is still haunted, despite the attempts of ==qgiver_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "At last, _house_ has only good, household spirits within."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Oh, hullo, my friend, the exorcist. How may I help thee?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I gave thee a chance before, and it was a waste of breath.",
        "<--->",
        "Do you think that I forgot _house_ already, %pct?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_,",
        " in ___qgiver_ has given",
        " me the chance to rid _house_",
        " in __house_ of an",
        " undead haunting. I have =traveltime_",
        " days to do the job."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      In life I built this house.",
        "<ce>                     What right do the living have",
        "<ce>                    to interrupt my deathly dreams?"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                    Well, at least you tried. I'll",
        "<ce>                     not speak ill of you, but that",
        "<ce>                      is all I can promise, %pcn."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                      In addition, here is a map",
        "<ce>                           to ___newdung_, an",
        "<ce>                    unclean pit of a place if there",
        "<ce>                     ever was one.  Do %reg a favor",
        "<ce>                       and exterminate the vermin",
        "<ce>                             infesting it."
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_qgiver_",
    "cast:_house_",
    "cast:_newdung_",
    "cast:_traveltime_",
    "cast:_ghost_",
    "cast:_skeleton_",
    "cast:_wraith_",
    "cast:_zombie_",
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
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17"
  ]
};
