// Translated from vendor/dfu-quests/Quests/__DEMO07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO07",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO07.txt",
  "cast": {
    "_dirtypit_": {
      "place": "local tavern"
    },
    "_king_": {
      "person": "named King_Gothryd"
    },
    "_queen_": {
      "person": "named Queen_Aubk-i atHome"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "create npc at _dirtypit_",
        "place npc _king_ at _dirtypit_"
      ]
    },
    {
      "head": "_clickedKing_ task:",
      "do": [
        "clicked npc _king_",
        "say 1030"
      ]
    },
    {
      "head": "_clickedQueen_ task:",
      "do": [
        "clicked npc _queen_",
        "say 1035"
      ]
    },
    {
      "head": "_clickedBoth_ task:",
      "do": [
        "when _clickedKing_ and _clickedQueen_",
        "say 1040",
        "remove log step 0",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt",
        "    You are to meet _king_",
        " at an inn, _dirtypit_ in __dirtypit_",
        " and visit _queen_ in Castle Daggerfall."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Hey %pcn, you just clicked on _king_!"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "Hey %pcn, you just clicked on _queen_!"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "Well done, %pcn. You have clicked on the",
        "King and Queen of Daggerfall."
      ]
    }
  ]
};
