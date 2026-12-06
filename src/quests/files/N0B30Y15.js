// Translated from vendor/dfu-quests/Quests/N0B30Y15.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B30Y15",
  "title": "Rogue Imp",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B30Y15.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the spell-soaked imp that has taken over _palace_ of __palace_",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_palace_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your gold",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The imp that thought itself fit to rule is dead, and __palace_ is spared.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The imp still rules _palace_, and __palace_ suffers for it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 8 group Questor"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.02_": {
      "clock": "00:04 00:20"
    },
    "_Gothryd_": {
      "clock": "00:04"
    },
    "_S.08_": {
      "clock": "00:04"
    },
    "_S.09_": {
      "clock": "00:04"
    },
    "_imp_": {
      "foe": "is Imp"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _palace_ set _S.01_ ",
        "place foe _imp_ at _palace_ ",
        "create npc at _palace_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "start timer _S.02_ ",
        "cast Spell_Shield spell on _imp_ ",
        "cast Troll's_Blood spell on _imp_ ",
        "cast Shield spell on _imp_ ",
        "cast Shield spell on _imp_ ",
        "cast Invisibility spell on _imp_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "start timer _Gothryd_ ",
        "cast Shield spell on _imp_ ",
        "cast Troll's_Blood spell on _imp_ ",
        "cast Spell_Shield spell on _imp_ ",
        "cast Invisibility spell on _imp_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 1 _imp_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.04_ and not _S.03_ ",
        "clear _S.04_ _clearclick_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and _S.03_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_Gothryd_ task:",
      "do": [
        "start timer _S.08_ ",
        "cast Invisibility spell on _imp_ ",
        "cast Spell_Shield spell on _imp_ ",
        "cast Troll's_Blood spell on _imp_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "cast Spell_Shield spell on _imp_ ",
        "cast Troll's_Blood spell on _imp_ ",
        "cast Shield spell on _imp_ ",
        "cast Invisibility spell on _imp_ "
      ]
    },
    {
      "head": "variable _S.09_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       My name is _questgiver_.",
        "<ce>                    We need someone to kill a rogue",
        "<ce>                    imp for us. Are you interested?",
        "<ce>                     The job does pay _gold_ gold."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                               Too bad.",
        "                                     <--->",
        "<ce>                             What a pity.",
        "                                     <--->",
        "<ce>                      I see. Toddle off somewhere",
        "<ce>                            else then, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Fine attitude %pcn. There",
        "<ce>                    is one thing I did not tell you.",
        "<ce>                   This imp was a familiar to a very",
        "<ce>                    high-ranking mage. It seems the",
        "<ce>                  imp fell into an experimental spell",
        "<ce>                  and has been imbued with all manner",
        "<ce>                   of spell-like powers. You can find",
        "<ce>                      the creature at _palace_ of",
        "<ce>                        __palace_. Apparently it",
        "<ce>                thinks it is fit to rule. Do be careful",
        "<ce>                       %pcn. If you are not back",
        "<ce>               within =traveltime_ days, we shall assume",
        "<ce>                           that you are dead."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Tough little beggar, eh? Well you",
        "<ce>                    have certainly earned your pay."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Something's going on at _palace_ of __palace_. Something strange.",
        "<--->",
        "Everyone in __palace_ is wondering what's going on in _palace_ there."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Some kind of creature flew out of _palace_ of __palace_ and off to the south."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Thank %god that %ra mercenary was in __palace_ to slay that imp.",
        "<--->",
        "That imp could've caused some damage in __palace_ if that %ra hadn't helped."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I haven't forgotten you, %pcf. You're the %ra who slew that pesky imp."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    __palace_ was nearly destroyed",
        "<ce>                  by that imp, and you did nothing to",
        "<ce>                      help. That, to me, is quite",
        "<ce>                           despicable, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of the Mages",
        " Guild of ___questgiver_ has charged",
        " me with the duty of destroying a",
        " rogue imp. The beast is lurking",
        " in _palace_ of __palace_.",
        " I have =traveltime_ days to succeed."
      ]
    }
  ]
};
