// Translated from vendor/dfu-quests/Quests/L0B00Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B00Y03",
  "title": "A Renegade Mage",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B00Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account the renegade mage =mage_ in ___mondung_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=mage_'s light is snuffed out, and the Brotherhood and the Mages Guild are both pleased.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 2
        }
      },
      {
        "id": "failed",
        "text": "The renegade mage still rampages.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_mage_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "place foe _mage_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _mage_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "variable _ma1_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _S.04_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _S.02_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  The Mages Guild has come to us for",
        "<ce>                   a bit of messy business that's too",
        "<ce>                    gross and nasty for them to deal",
        "<ce>                     with. A renegade mage needs an",
        "<ce>                      accounting fast. Interested?",
        "                                     <--->",
        "<ce>                 We have the Mages Guild for a client",
        "<ce>                  again. Seems that one of their boys",
        "<ce>                  has been sniffing too much bat gut,",
        "<ce>                     and has gone off on a rampage.",
        "<ce>                        Sound interesting, %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         That's disappointing."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Good. Now, this mage -- the name is",
        "<ce>                             =mage_ -- has",
        "<ce>               absconded with a number of magic thingies",
        "<ce>                but the Mages Guild doesn't mind if you",
        "<ce>                 take whatever %g has stolen. They just",
        "<ce>              want %g2 dead. And you've only got =queston_",
        "<ce>                    days to bring in the accounting.",
        "<ce>                You'll find %g2 cowering down in a nasty",
        "<ce>                       place called ___mondung_.",
        "<ce>              Get back here with the world minus one rogue",
        "<ce>                 mage in =queston_ days. Mephala steady",
        "<ce>                            your arm, %pct."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   So, you put the spark out of that",
        "<ce>                         Sparkcaster, %pcf? Ah,",
        "<ce>                  Mephala is pleased with you, as are",
        "<ce>                             her children."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Mages Guild denies that =mage_ is beyond their control.",
        "<--->",
        "The Order of the Lamp is too official an organization to deal with =mage_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=mage_ has fled across the Bay. Who can say what %g3 plans are?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "=mage_, the common people say, was done in by the Order of the Lamp.",
        "<--->",
        "Who can say what would've happened if that _mage_ had been suffered to live."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Greetings and salutations. How may =qgiver_ assist thee, slayer of mages?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               You have failed your contract with us, so",
        "<ce>               we have failed our contract with the Mages",
        "<ce>               Guild. I have little but scorn for you at",
        "<ce>                            this time, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the Dark Brotherhood",
        " in __qgiver_, ___qgiver_",
        " has sent me to ___mondung_",
        " to deal with a renegade mage from",
        " the Mages Guild. I've =queston_ days to",
        " put the matter to rest."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    =mage_'s light is snuffed out.",
        "<ce>          The Brotherhood and the Mages Guild will be pleased."
      ]
    }
  ]
};
