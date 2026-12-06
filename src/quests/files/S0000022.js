// Translated from vendor/dfu-quests/Quests/S0000022.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000022",
  "title": "Lysandus' Revelation",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000022.txt",
  "sheet": {
    "objectives": [
      {
        "id": "wait",
        "text": "Return to Medora in Direnni Tower once the month has passed",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.02_"
        }
      },
      {
        "id": "tomb",
        "text": "Find King Lysandus's true tomb and sprinkle the Dust on his corpse",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.05_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "spoke",
        "text": "The Dust calmed Lysandus's shade enough to speak, and he named the man who murdered him.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "Lysandus's shade was never soothed.",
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
    "_spider_": {
      "item": "lich_dust"
    },
    "_medora_": {
      "person": "named Medora atHome"
    },
    "_S.00_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _medora_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _S.01_ and _S.00_ ",
        "log 1011 step 1 ",
        "get item _spider_ ",
        "say AcceptQuest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when not _S.00_ and _S.01_ ",
        "say RefuseQuest ",
        "clear _S.01_ _S.03_ "
      ]
    },
    {
      "head": "LysandusSatisfied _S.04_",
      "do": [
        "have _spider_ set _S.05_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "start quest 15 15 ",
        "take _spider_ from pc ",
        "play video 5 ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and not _S.05_ ",
        "clear _S.04_ _S.06_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     I thought I told you it would",
        "<ce>                    take a month. The powder is not",
        "<ce>                      ready yet. Come back later."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   The powder is ready. All you need",
        "<ce>                    to do is sprinkle it on his true",
        "<ce>                   corpse. I must warn you. It will",
        "<ce>                  not put his shade to rest, but will",
        "<ce>                  soothe it sufficiently to allow you",
        "<ce>                 a chance to speak with him. The final",
        "<ce>                  exorcism is for Lysandus to choose.",
        "<ce>                                    ",
        "<ce>                  I do not know where he was buried.",
        "<ce>                 I do know that it is not on the field",
        "<ce>                 of Cryngaine where they erected that",
        "<ce>                  monument to him. If you do speak to",
        "<ce>                   him... could you tell him I still",
        "<ce>                     love him? Death will not be a",
        "<ce>                        barrier to us for long."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Medora has told me it would take her",
        " a month to prepare the Dust. When this",
        " time has passed, I should visit her",
        " again at her home in the Direnni Tower."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " Medora has given me a powder that will",
        " soothe the spirit of Lysandus. However,",
        " it will not lay his shade to rest, but",
        " only calm it. Now I need only to find",
        " his tomb and use it."
      ]
    }
  ]
};
