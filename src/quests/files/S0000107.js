// Translated from vendor/dfu-quests/Quests/S0000107.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000107",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000107.txt",
  "sheet": {
    "objectives": [
      {
        "id": "favour",
        "text": "Win Queen Aubk-i's gratitude for your news of Nulfaga",
        "done": {
          "started": true
        }
      }
    ],
    "outcomes": [
      {
        "id": "grateful",
        "text": "Queen Aubk-i thinks the better of you for looking in on Nulfaga.",
        "on": {
          "started": true
        },
        "pay": "own"
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_aubki_": {
      "person": "named Queen_Aubk-i atHome"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "change repute with _aubki_ by +8 ",
        "end quest "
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
      "lines": []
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
