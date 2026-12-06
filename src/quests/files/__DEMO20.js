// Translated from vendor/dfu-quests/Quests/__DEMO20.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO20",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO20.txt",
  "cast": {},
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0"
      ]
    },
    {
      "head": "variable _atAnyHome_",
      "do": []
    },
    {
      "head": "variable _inWilderness_",
      "do": []
    },
    {
      "head": "_entersAnywhere task:",
      "do": [
        "when pc enters anywhere",
        "clear _inWilderness_",
        "clear _exitsAnywhere_"
      ]
    },
    {
      "head": "_exitsAnywhere_ task:",
      "do": [
        "when pc exits anywhere",
        "setvar _inWilderness_",
        "clear _atAnyHome_",
        "clear _entersAnywhere_",
        "clear _entersAnyHome_"
      ]
    },
    {
      "head": "_entersAnyHome_ task:",
      "do": [
        "when pc enters farmhome",
        "when pc enters wealthyhome",
        "when pc enters poorhome",
        "when pc enters tavernhome",
        "when pc enters templehome",
        "setvar _atAnyHome_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt",
        "  You must find any home location",
        "and also explore the wilderness."
      ]
    }
  ]
};
