// Translated from vendor/dfu-quests/Quests/S0000977.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000977",
  "title": "Curse of Daggerfall",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000977.txt",
  "sheet": {
    "objectives": [
      {
        "id": "curse",
        "text": "Keep off Daggerfall's streets at night until Lysandus's ghost is laid to rest",
        "done": {
          "task": "_S.00_"
        },
        "mark": "_daggerfall_"
      }
    ],
    "outcomes": [
      {
        "id": "lifted",
        "text": "The curse is lifted: Lysandus's dead no longer walk Daggerfall's streets at night.",
        "on": {
          "task": "_S.00_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "The dead still walk Daggerfall's streets at night.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_daggerfall_": {
      "place": "permanent DaggerfallCity1"
    },
    "_delay_": {
      "clock": "00:04 00:15 flag 12 range 0 0"
    },
    "_S.05_": {
      "clock": "00:01 0 flag 9 range 0 1"
    },
    "_F.00_": {
      "foe": "is Ghost"
    },
    "_wraith_": {
      "foe": "is Wraith"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "pc at _daggerfall_ set _S.02_ "
      ]
    },
    {
      "head": "LiftedCurse _S.00_",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "daily from 05:00 to 19:00 "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when not _S.01_ and _S.02_ ",
        "create foe _wraith_ every 21 minutes indefinitely with 50% success ",
        "create foe _F.00_ every 31 minutes indefinitely with 50% success ",
        "play sound vengence 5 0"
      ]
    },
    {
      "head": "variable _delay_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.01_ or not _S.02_ ",
        "clear _S.03_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": []
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": []
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": []
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": []
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": []
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Ghosts are haunting the streets of Daggerfall.",
        "<--->",
        "Don't walk the streets of Daggerfall at night.",
        "<--->",
        "<ce>      The ghost of King Lysandus haunts his old capital at night.",
        "<ce>                           No one knows why."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": []
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": []
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": []
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": []
    }
  ]
};
