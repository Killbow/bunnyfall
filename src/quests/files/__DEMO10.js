// Translated from vendor/dfu-quests/Quests/__DEMO10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO10",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO10.txt",
  "cast": {
    "_item1_": {
      "item": "organs"
    },
    "_item2_": {
      "item": "artifact Chrysamere"
    },
    "_tavern_": {
      "place": "local tavern"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "place item _item1_ at _tavern_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I need to find the item",
        " at _tavern_ in __tavern_."
      ]
    }
  ]
};
