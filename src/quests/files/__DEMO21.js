// Translated from vendor/dfu-quests/Quests/__DEMO21.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO21",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO21.txt",
  "cast": {
    "_rat_": {
      "foe": "is Giant_rat"
    },
    "_timer1_": {
      "clock": "0.0:15"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "create foe _rat_ every 2 minutes indefinitely with 100% success ",
        "start timer _timer1_"
      ]
    },
    {
      "head": "_timer1_ task:",
      "do": [
        "say 1030",
        "remove foe _rat_",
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
        "    Survive the wave of rats until they flee!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "The rats all scurry back to their holes!"
      ]
    }
  ]
};
