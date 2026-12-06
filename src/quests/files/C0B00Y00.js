// Translated from vendor/dfu-quests/Quests/C0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B00Y00",
  "title": "The Haunted House",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "exorcise",
        "text": "Rid _house_ in __house_ of its undead haunt",
        "done": {
          "task": "_S.06_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your temple fee",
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
        "text": "The haunt in _house_ is no more, and incense burns at the altar for its spirit.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_house_ still belongs to the dead.",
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
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "face 1 group Questor"
    },
    "_house_": {
      "place": "remote house2"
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
        "give pc _gold_ ",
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
        "killed 1 _zombie_ ",
        "killed 1 _skeleton_ ",
        "killed 1 _wraith_ ",
        "killed 1 _ghost_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _zombie_ saying 1011 ",
        "injured _wraith_ saying 1011 ",
        "injured _skeleton_ saying 1011 ",
        "injured _ghost_ saying 1011 "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _questdone_ and not _S.06_ ",
        "clear _questdone_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       A house over in __house_",
        "<ce>            is being haunted by some sort of undead. We need",
        "<ce>           someone to exorcise the spirit. Are you up to it?",
        "<ce>                      It pays _gold_ gold pieces."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>           No shame in that. I'll keep an eye open for jobs",
        "<ce>                          more to your liking."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            Remember, if the haunt is too tough for you to",
        "<ce>          handle yourself, just get out of there. No one will",
        "<ce>          blame you for saving your skin. The place is called",
        "<ce>                     _house_ and it's in __house_.",
        "<ce>           You have =traveltime_ days or we send someone else",
        "<ce>                           out to do the job."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          So the haunt is no more. I will burn incense at the",
        "<ce>             altar for its spirit. Here is your temple fee."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The ghost of _house_ cannot be killed, they say."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The ghost of _house_ will keep coming back.",
        "<--->",
        "The spirits of _house_ are still not at rest."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_house_ is clean at last.",
        "<--->",
        "The spirits of _house_ are at last at rest."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How may I help you, o exorciser of _house_?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "_house_ is still haunted, and I should speak with thee?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_",
        " in ___qgiver_",
        " sent me on an errand to rid",
        " _house_ in __house_",
        " of an undead haunt. I have",
        " =traveltime_ days to do the job."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>          I am the ancestor of the builder of this house. It",
        "<ce>           now belongs to the dead. Let all living creatures",
        "<ce>                            shun this place."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          I can see why you didn't stick around to fight that",
        "<ce>                thing, %pcn. You have the thanks of the",
        "<ce>            temple for at least finding out about the haunt.",
        "<ce>                          Here's 2 gold coins."
      ]
    }
  ],
  "order": [
    "cast:_gold_",
    "task:0",
    "cast:_qgiver_",
    "cast:_house_",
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
    "task:13"
  ]
};
