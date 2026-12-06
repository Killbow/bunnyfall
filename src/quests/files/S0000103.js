// Translated from vendor/dfu-quests/Quests/S0000103.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000103",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000103.txt",
  "sheet": {
    "objectives": [
      {
        "id": "hunted",
        "text": "Fight off the vampires the King of Worms sends after the Totem",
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
        "text": "The Totem is out of your hands, and the vampires the King of Worms sends no longer hunt you.",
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
      "clock": "44.10:40 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is 3 Vampire"
    },
    "_F.01_": {
      "foe": "is 2 Ancient_vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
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
      "head": "_S.03_ task:",
      "do": [
        "daily from 04:10 to 20:50 "
      ]
    },
    {
      "head": "until _S.03_ performed:",
      "do": [
        "start task _S.04_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _F.00_ every 1440 minutes 20 times with 5% success ",
        "create foe _F.01_ every 1440 minutes 10 times with 3% success "
      ]
    },
    {
      "head": "GothrydGotTotem _S.05_",
      "do": []
    },
    {
      "head": "KingOfWormsGotTotem _S.06_",
      "do": []
    },
    {
      "head": "GortwogGotTotem _S.07_",
      "do": []
    },
    {
      "head": "AkorithiGotTotem _S.08_",
      "do": []
    },
    {
      "head": "UnderkingGotTotem _S.09_",
      "do": []
    },
    {
      "head": "EadwyreGotTotem _S.10_",
      "do": []
    },
    {
      "head": "BrisiennaGotTotem _S.11_",
      "do": []
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.05_ or _S.06_ or _S.07_ or _S.08_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.09_ or _S.10_ or _S.11_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.12_ or _S.13_ ",
        "start task _S.02_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1015,
      "lines": [
        "<ce>                  None may defy the King of Worms and",
        "<ce>                  live to tell of it. You have denied",
        "<ce>                    him the Totem of Tiber Septim.",
        "<ce>                  Therefore I will slay you and bring",
        "<ce>                              it to him.",
        "                                     <--->",
        "<ce>                 I will take the Totem and drink from",
        "<ce>               your veins on this night. Just surrender",
        "<ce>                  and it will be relatively painless.",
        "                                     <--->",
        "<ce>                  The King of Worms wants the Totem.",
        "<ce>                   Since he has no reason to believe",
        "<ce>                 that you might give it to him of your",
        "<ce>                 own free will, I am here to kill you."
      ]
    }
  ]
};
