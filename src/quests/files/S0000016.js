// Translated from vendor/dfu-quests/Quests/S0000016.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000016",
  "title": "Journey to Aetherius",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000016.txt",
  "sheet": {
    "objectives": [
      {
        "id": "mantella",
        "text": "Find the Mantella in the Mantellan Crux and touch it",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.01_"
        },
        "mark": "_L.00_"
      }
    ],
    "outcomes": [
      {
        "id": "daggerfall",
        "text": "Numidium rose for the Totem in King Gothryd's hand, and Daggerfall's rule spread across the Bay.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none"
      },
      {
        "id": "emperor",
        "text": "Numidium rose for the Totem in the Emperor's hand, and the Iliac Bay came back under the Empire.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "none"
      },
      {
        "id": "worms",
        "text": "The King of Worms took Numidium's power for himself and passed beyond mortal reach.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "none"
      },
      {
        "id": "orsinium",
        "text": "Numidium rose for Gortwog's Totem, and Orsinium stood as a nation among nations.",
        "on": {
          "task": "_S.12_"
        },
        "pay": "none"
      },
      {
        "id": "sentinel",
        "text": "Numidium rose for the Totem in Queen Akorithi's hand, and Sentinel's rule spread across the Bay.",
        "on": {
          "task": "_S.13_"
        },
        "pay": "none"
      },
      {
        "id": "underking",
        "text": "The Underking reclaimed his heart, the Mantella, and passed at last into death.",
        "on": {
          "task": "_S.14_"
        },
        "pay": "none"
      },
      {
        "id": "wayrest",
        "text": "Numidium rose for the Totem in King Eadwyre's hand, and Wayrest's rule spread across the Bay.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "The Mantella was never touched.",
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
    "_L.00_": {
      "place": "permanent MantellanCrux"
    },
    "_shedungent_": {
      "place": "permanent Shedungent1"
    },
    "_delay_": {
      "clock": "00:01 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _L.00_ ",
        "log 1010 step 0 ",
        "say 1012 ",
        "transfer pc inside _L.00_ marker 0"
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "play video 3 ",
        "say 1050 "
      ]
    },
    {
      "head": "FinishedMantellanCrux _S.01_",
      "do": [
        "start timer _delay_ ",
        "transfer pc inside _shedungent_ marker 0"
      ]
    },
    {
      "head": "GothrydGotTotem _S.02_",
      "do": [
        "when _S.20_ and _S.21_ "
      ]
    },
    {
      "head": "BrisiennaGotTotem _S.03_",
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
      "head": "GothrydEnding _S.09_",
      "do": [
        "when _S.01_ and _S.02_ and _delay_ ",
        "play video 14 "
      ]
    },
    {
      "head": "BrisiennaEnding _S.10_",
      "do": [
        "when _S.01_ and _S.03_ and _delay_ ",
        "play video 10 "
      ]
    },
    {
      "head": "KingOfWormsEnding _S.11_",
      "do": [
        "when _S.01_ and _S.04_ and _delay_ ",
        "play video 6 "
      ]
    },
    {
      "head": "GortwogEnding _S.12_",
      "do": [
        "when _S.01_ and _S.05_ and _delay_ ",
        "play video 8 "
      ]
    },
    {
      "head": "AkorithiEnding _S.13_",
      "do": [
        "when _S.01_ and _S.06_ and _delay_ ",
        "play video 9 "
      ]
    },
    {
      "head": "UnderkingEnding _S.14_",
      "do": [
        "when _S.01_ and _S.07_ and _delay_ ",
        "play video 15 "
      ]
    },
    {
      "head": "EadwyreEnding _S.15_",
      "do": [
        "when _S.01_ and _S.08_ and _delay_ ",
        "play video 7 "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _S.18_ or _S.19_ ",
        "say 1020 ",
        "end quest "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _S.09_ or _S.10_ or _S.11_ or _S.12_ "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.13_ or _S.14_ or _S.15_ "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when not _S.03_ and not _S.04_ and not _S.05_ "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when not _S.06_ and not _S.07_ and not _S.08_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Nulfaga has sent me to the Mantellan Crux",
        " to find the Mantella, the heart of the great",
        " Numidium. It is supposed to be a big, green",
        " gem. All I have to do is touch it."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>              Only Crowned Heads will hold the Totem True",
        "<ce>           First is One Who Killed, But Did Not Kill Another",
        "<ce>            Second is One Who Is Two Devoured By Its Young",
        "<ce>             Third is One Who Made One Slave and Many Free",
        "<ce>             Fourth and Fifth are Two Who Compete for Mud",
        "<ce>            Sixth is One Who Brings a Home to the Homeless",
        "<ce>        Seventh is One Who Lords All, But Does Not Lord At All",
        "<ce>                                    ",
        "<ce>          I do not know who of these seven is most worthy of",
        "<ce>          the Power, for too long have I let my passions make",
        "<ce>          me mad. Sometimes the fate of a world hangs on the",
        "<ce>           decision of one person. You have chosen who will",
        "<ce>          command great Numidium. You bear the burden for the",
        "<ce>                             consequences.",
        "<ce>                                    ",
        "<ce>         I send you now to the Mantellan Crux, the safeguarded",
        "<ce>           prison of the Mantella. Look for a green jewel of",
        "<ce>           unusual size. Merely touch the Mantella and it is",
        "<ce>            freed. You will be transported back to my side."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   Your work is done, %pcn. The world",
        "<ce>            is no longer as it once was. Such is the way of",
        "<ce>             things. Oh, and if you tell my lich statue to",
        "<ce>              shut up, the door to my chamber will open."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                  Nulfaga cackles, \"Not so fast, %pcn.",
        "<ce>          Don't you want to see the result of your handiwork?",
        "<ce>           Look now into the Book of the Time. Read upon its",
        "<ce>            pages the history of what shall pass within the",
        "<ce>           next few days. Read fate as it shall be recorded",
        "<ce>                       upon the Elder Scrolls.\""
      ]
    }
  ]
};
