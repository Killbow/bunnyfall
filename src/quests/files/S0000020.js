// Translated from vendor/dfu-quests/Quests/S0000020.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000020",
  "title": "Orcish Treaty",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000020.txt",
  "sheet": {
    "objectives": [
      {
        "id": "learn",
        "text": "Find out who holds the Emperor's letter, then return to Queen Mynisera",
        "done": {
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "step": 0
            }
          ]
        }
      },
      {
        "id": "gortwog",
        "text": "Give Queen Mynisera's letter to Gortwog in the hall of Orsinium",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_Orsinium_"
      },
      {
        "id": "letter",
        "text": "Find the Emperor's letter somewhere in Orsinium",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "any": [
            {
              "item": "EmperorsLetter"
            },
            {
              "task": "_S.06_"
            }
          ]
        },
        "mark": "_Orsinium_"
      },
      {
        "id": "return",
        "text": "Bring the Emperor's letter to Queen Mynisera",
        "open": {
          "item": "EmperorsLetter"
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "read",
        "text": "Queen Mynisera has the Emperor's letter at last: it warned that the Totem of Tiber Septim had been found.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "none"
      },
      {
        "id": "refused",
        "text": "You refused Queen Mynisera.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The Emperor's letter stayed in Orsinium.",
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
    "_Mynisera_": {
      "person": "named Mynisera atHome"
    },
    "_gortwog_": {
      "person": "face 88 named Gortwog atHome"
    },
    "_Orsinium_": {
      "place": "permanent OrsiniumCastle1"
    }
  },
  "stages": [
    {
      "head": "Item EmperorsLetter letter used 1021",
      "do": []
    },
    {
      "head": "Item GortwogsLetter letter used 1020",
      "do": []
    },
    {
      "head": null,
      "do": [
        "add _Mynisera_ as questor ",
        "add _gortwog_ as questor "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _Mynisera_ "
      ]
    },
    {
      "head": "MorgiahSatisfied _S.01_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _S.00_ and _S.09_ ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "until _S.02_ performed:",
      "do": [
        "clear _S.00_ _S.10_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "log 1010 step 0 ",
        "get item GortwogsLetter ",
        "reveal _Orsinium_ in province 26 at 146892 ",
        "say AcceptQuest "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting GortwogsLetter and _gortwog_ clicked ",
        "place item EmperorsLetter at _Orsinium_ marker 0",
        "say 1015 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting EmperorsLetter and _Mynisera_ clicked ",
        "start quest 988 988 ",
        "start task _S.07_ ",
        "say 1030 ",
        "change repute with _Mynisera_ by +15 ",
        "change repute with _gortwog_ by +10 ",
        "drop _gortwog_ as questor ",
        "drop _Mynisera_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "MyniseraSatisfied _S.07_",
      "do": []
    },
    {
      "head": "BarenziahSatisfied _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.08_ or _S.01_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.00_ and not _S.09_ ",
        "say 1040 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               So Morgiah says Gortwog has the emperor's",
        "<ce>               letter. Very interesting. I think I have a",
        "<ce>              way to get Gortwog to turn over that letter.",
        "<ce>                 Are you willing to brave the depths of",
        "<ce>                    Orsinium to try to retrieve it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 You are obviously not as loyal to the",
        "<ce>                     empire as I thought. Be gone."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Gortwog wants very badly to be recognized",
        "<ce>               by the empire. It would mean the beginning",
        "<ce>                of peace between the orcs and the other",
        "<ce>              races of the empire. Present this letter to",
        "<ce>                Gortwog. Hopefully it will persuade him",
        "<ce>                             to cooperate."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Mynisera, Queen Mother to King Gothryd",
        " of Daggerfall, has asked me to retrieve",
        " the stolen letter sent to her by the",
        " emperor. I have to go to the hall of",
        " Orsinium in Orsinium and give Gortwog,",
        " the orc warlord, a letter from her."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "So, Mynisera seeks to sweet-talk me.",
        " Bah! Her old letter is of no value to me",
        " anymore. She may have it. However, my",
        " people may not be so lenient toward a",
        " %ra wandering the halls of Orsinium.",
        " If you can survive my realm and find",
        " the letter, you may take it back to",
        " her. I will also consider you to be",
        " a worthy %ra."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "Lord Gortwog,",
        " King of Orcs,",
        " Warlord of the Subterranean Realms",
        " ",
        "    Hail and long life, King Gortwog. Long",
        " have you and the Orcish people sought",
        " formal recognition by the empire. My dead",
        " husband King Lysandus supported your claim",
        " to sovereign rule. I would now help you in",
        " your cause. Sadly, a minor missive from",
        " the emperor has been misplaced. For me to",
        " truly hold the trust and ear of Emperor",
        " Uriel Septim, I need to reclaim this note.",
        " Should you be able to place in my servant's",
        " hand this trifling letter, I would be far",
        " better able to forward your claim to the",
        " emperor and his court.",
        " ",
        " The Dowager Mynisera,",
        " Queen Mother to King Gothryd of Daggerfall"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Queen Mynisera,",
        " ",
        "    I have grave news. The Totem of Tiber",
        " Septim has been found. You know what this",
        " means. The power behind Tiber Septim could",
        " be unleashed upon Tamriel again. Rumor has it",
        " that Lord Woodborne, a minor lord of Wayrest,",
        " has possession of it. He will doubtless",
        " \"lose\" it soon. You must persuade him to turn",
        " it over to you or Lady Brisienna. The court of",
        " Wayrest has no love of King Lysandus, but you",
        " still have influence there. I am asking you to",
        " use it on my behalf.",
        " ",
        " Uriel Septim",
        " Emperor of Tamriel"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                    %pcf, this letter is dangerous.",
        "<ce>               Gortwog has undoubtedly sold copies of it",
        "<ce>               to everyone from Wayrest to the Underking.",
        "<ce>               After all, if the powers of the Iliac Bay",
        "<ce>               become embroiled in war over the Totem, he",
        "<ce>                      stands to gain quite a lot.",
        " ",
        "<ce>               Go now. You have done your job. I am sure",
        "<ce>               the Totem will find its way into your life",
        "<ce>               somehow. You seem to have a knack for such",
        "<ce>               things. Just remember, the only safe master",
        "<ce>                      of the Totem is the emperor."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>               You still don't know where the Emperor's",
        "<ce>                letter is. Come back when you know that."
      ]
    }
  ],
  "order": [
    "task:0",
    "task:1",
    "cast:_Mynisera_",
    "cast:_gortwog_",
    "cast:_Orsinium_",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14"
  ]
};
