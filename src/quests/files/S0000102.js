// Translated from vendor/dfu-quests/Quests/S0000102.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000102",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000102.txt",
  "sheet": {
    "objectives": [
      {
        "id": "hunted",
        "text": "Fight off the orcs Gortwog sends after the Totem",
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
        "text": "The Totem is out of your hands, and the orcs Gortwog sends no longer hunt you.",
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
      "foe": "is 3 Orc_warlord"
    },
    "_F.01_": {
      "foe": "is 3 Orc_shaman"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _F.01_ every 100 minutes 15 times with 3% success ",
        "create foe _F.00_ every 100 minutes 15 times with 3% success ",
        "start timer _S.02_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "injured _F.01_ ",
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
        "<ce>                   Gortwog says you must die. We can",
        "<ce>                  keep all of your stuff, except the",
        "<ce>                      Totem, which is his bounty.",
        "                                     <--->",
        "<ce>                     You %ra have never given orcs",
        "<ce>                   the proper respect. It will be a",
        "<ce>                     pleasure to kill you for King",
        "<ce>                   Gortwog and bring him the Totem.",
        "                                     <--->",
        "<ce>                     King Gortwog says you are an",
        "<ce>                      untrustworthy %ra. I am to",
        "<ce>                   kill you and take him the Totem."
      ]
    }
  ]
};
