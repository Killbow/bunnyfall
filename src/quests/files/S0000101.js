// Translated from vendor/dfu-quests/Quests/S0000101.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000101",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000101.txt",
  "sheet": {
    "objectives": [
      {
        "id": "hunted",
        "text": "Fight off the assassins Wayrest sends after the Totem",
        "open": {
          "task": "_S.00_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "over",
        "text": "The Totem is out of your hands, and the assassins Wayrest sends no longer hunt you.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "The hunt for the Totem ended unresolved.",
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
    "_S.01_": {
      "clock": "01:15 0 flag 1 range 0 1"
    },
    "_S.02_": {
      "clock": "444.10:40 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is 3 Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _F.00_ every 100 minutes 30 times with 5% success ",
        "start timer _S.02_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "injured _F.00_ ",
        "start timer _S.01_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clear _S.01_ _S.00_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "GothrydGotTotem _S.03_",
      "do": []
    },
    {
      "head": "KingOfWormsGotTotem _S.04_",
      "do": []
    },
    {
      "head": "GortwogGotTotem _S.05_",
      "do": []
    },
    {
      "head": "AkorithiGotTotem _S.06_",
      "do": []
    },
    {
      "head": "UnderkingGotTotem _S.07_",
      "do": []
    },
    {
      "head": "EadwyreGotTotem _S.08_",
      "do": []
    },
    {
      "head": "BrisiennaGotTotem _S.09_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.03_ or _S.04_ or _S.05_ or _S.06_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.07_ or _S.08_ or _S.09_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.10_ or _S.11_ ",
        "start task _S.02_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1015,
      "lines": [
        "<ce>                 King Eadwyre has sent us to kill you and",
        "<ce>                 deliver the Totem to him. Prepare to",
        "<ce>                              die, %pcn.",
        "                                     <--->",
        "<ce>                   We want the Totem. Actually to be",
        "<ce>                  precise, Queen Barenziah wants the",
        "<ce>                 Totem. She's willing to pay you with",
        "<ce>                 a quick death rather than a slow one.",
        "                                     <--->",
        "<ce>                  You must have had bad dealings with",
        "<ce>                  Wayrest. They sent us to murder you",
        "<ce>                       and bring back the Totem."
      ]
    }
  ]
};
