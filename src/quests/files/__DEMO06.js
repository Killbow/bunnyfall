// Translated from vendor/dfu-quests/Quests/__DEMO06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO006",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO06.txt",
  "cast": {
    "_S.01_": {
      "clock": "0.0:01 0.0:05"
    },
    "_S.02_": {
      "clock": "0.0:05"
    }
  },
  "stages": [
    {
      "head": "variable run",
      "do": []
    },
    {
      "head": null,
      "do": [
        "setvar run"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "when run",
        "say 1021",
        "start timer _S.01_"
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "say 1022",
        "start timer _S.02_"
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "say 1023"
      ]
    }
  ],
  "messages": [
    {
      "id": 1021,
      "lines": [
        "Timer1 Started"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "Timer2 Started"
      ]
    },
    {
      "id": 1023,
      "lines": [
        "Finished!"
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_S.01_",
    "cast:_S.02_",
    "task:1",
    "task:2",
    "task:3",
    "task:4"
  ]
};
