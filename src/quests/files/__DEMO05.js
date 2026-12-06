// Translated from vendor/dfu-quests/Quests/__DEMO05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO05",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO05.txt",
  "cast": {
    "_TestBuilding_": {
      "place": "remote house2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0"
      ]
    },
    {
      "head": "_PlayerArrived_ task:",
      "do": [
        "pc at _TestBuilding_ set _ShowResult_"
      ]
    },
    {
      "head": "_ShowResult_ task:",
      "do": [
        "say 1050",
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
        "    You have been summoned to _TestBuilding_",
        " at __TestBuilding_ in ____TestBuilding_.",
        " Please make haste, %pcn. There's no time to lose!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "You have arrived at _TestBuilding_ in __TestBuilding_."
      ]
    }
  ]
};
