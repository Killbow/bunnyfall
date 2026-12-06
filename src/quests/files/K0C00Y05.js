// Translated from vendor/dfu-quests/Quests/K0C00Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y05",
  "title": "The Lost Child",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find _child_, said to be held by orcs in ___mondung_",
        "done": {
          "task": "_S.09_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "knight",
        "text": "Visit _knight_ at __knight_ in ___knight_ to hear the Fighters Guild's side",
        "optional": true,
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_S.06_"
        }
      },
      {
        "id": "decide",
        "text": "Find _child_ at _childlocale_ in __childlocale_, and decide who should keep the child",
        "optional": true,
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "any": [
            {
              "task": "_S.09_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "mark": "_childlocale_"
      },
      {
        "id": "home",
        "text": "Bring _child_ home to _qgiver_ in __qgiver_ within =queston_ days",
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "branches": [
      {
        "id": "child",
        "text": "_child_ is found. Will you take the child to _qgiver_?",
        "choices": [
          {
            "id": "take",
            "text": "Take _child_ to _qgiver_",
            "sets": "_S.09_"
          },
          {
            "id": "leave",
            "text": "Leave _child_ where the child is",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "rescued",
    "outcomes": [
      {
        "id": "reclaimed",
        "text": "You took _child_ out of the Fighters Guild's keeping and back to _qgiver_, fortune and all.",
        "on": {
          "all": [
            {
              "task": "_reward_"
            },
            {
              "task": "_S.08_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "The_Fighters_Guild": -3
        }
      },
      {
        "id": "rescued",
        "text": "_child_ is safe home with _qgiver_.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "left",
        "text": "You left _child_ in the Fighters Guild's keeping, safe from _qgiver_.",
        "on": {
          "all": [
            {
              "task": "_S.06_"
            },
            {
              "not": {
                "task": "_S.09_"
              }
            }
          ]
        },
        "pay": "none",
        "standing": {
          "The_Fighters_Guild": 3
        }
      },
      {
        "id": "failed",
        "text": "_child_ never came home.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Merchants"
  },
  "cast": {
    "_letter11_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_knight_": {
      "person": "face 216 faction The_Fighters_Guild remote"
    },
    "_child_": {
      "person": "faction Children female"
    },
    "_mondung_": {
      "place": "remote dungeon1"
    },
    "_childlocale_": {
      "place": "local house2"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 5"
    },
    "_S.04_": {
      "clock": "01:40 06:40"
    },
    "_warrior_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _childlocale_ person _child_ ",
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "pick one of _metal_ _S.01_ "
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
        "place npc _child_ at _mondung_ "
      ]
    },
    {
      "head": "_metal_ task:",
      "do": [
        "repute with _knight_ exceeds 10 do _S.03_ ",
        "place npc _child_ at _childlocale_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "start timer _S.04_ "
      ]
    },
    {
      "head": "_altsafe_ task:",
      "do": [
        "when _metal_ and not _S.03_",
        "start task _S.01_"
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "_letter11_ used do _S.05_ ",
        "give pc _letter11_ notify 1012 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "log 1013 step 1 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _knight_ ",
        "add dialog for location _childlocale_ ",
        "log 1019 step 2 ",
        "say 1014 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _child_ ",
        "prompt 1017 yes _S.09_ no _no_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.09_ and _S.04_ ",
        "create foe _warrior_ every 21 minutes 10 times with 20% success ",
        "change repute with _knight_ by -15 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "hide npc _child_ ",
        "say 1015 ",
        "add _child_ face "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _warrior_",
        "say 1018 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.09_ ",
        "give pc _gold_ ",
        "drop _child_ face",
        "end quest "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.01_ and _reward_ ",
        "change repute with _knight_ by +5 ",
        "change repute with _qgiver_ by +15 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _queston_ and _S.06_ and not _S.08_ ",
        "change repute with _knight_ by +20 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _queston_ and _S.09_ ",
        "say 1016 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.09_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I've appealed to The Fighters Guild,",
        "<ce>               but they apparently have their hands too",
        "<ce>               full rescuing high-born damsels and lads",
        "<ce>                in distress to bother themselves with a",
        "<ce>                  low-born child's disappearance. But",
        "<ce>                       my _child_ is all I have.",
        "<ce>                    Please, you'll find %g2 for me,",
        "<ce>                         won't you, my friend?",
        "                                     <--->",
        "<ce>                  Those infernal orcs have stolen my",
        "<ce>              little cousin and our so-called protectors,",
        "<ce>                  The Fighters Guild, refuse to take",
        "<ce>                       me seriously. _child_ is",
        "<ce>                     just a =child_, not worthy of",
        "<ce>                 their attention, but %g's all I have.",
        "<ce>                  Please, good %ra, will you help me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    A heart of stone, just like The",
        "<ce>                      Fighters Guild. What is an",
        "<ce>                  innocent child's life worth, anyhow?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Thank you, thank you. I can give",
        "<ce>                  you _gold_ gold pieces if you find",
        "<ce>                        _child_ -- that's all I",
        "<ce>                  have. Now, these orcs that took %g2",
        "<ce>                  are the ones camped out in stinking",
        "<ce>                      ___mondung_. I need to know",
        "<ce>                        whether _child_ is all",
        "<ce>                 right in =queston_ days or I'll send",
        "<ce>                 someone else. Please don't reduce me",
        "<ce>                      to that. %god go with you,",
        "<ce>                              good %pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        _child_, oh thank %god!",
        "<ce>                       %oth, my good, good %pcn,",
        "<ce>                    you are my savior. Here, here's",
        "<ce>                       your _gold_ gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_qgiver_ is quite distraught over the disappearance of _child_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_qgiver_ has given up ever finding _child_ again."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_qgiver_ and _child_ are reunited again, thanks to a %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You brought _child_ back to me, %pcf. What can I help you with in return?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     Don't you remember me, %pcf?",
        "<ce>                          _qgiver_? You said",
        "<ce>                        you'd get _child_ back",
        "<ce>                     for me, but failed to. I have",
        "<ce>                        nothing to say to you.",
        "<ce>                            Go to Oblivion."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_",
        " of __qgiver_, ___qgiver_",
        " has sent me to rescue %g3",
        " little cousin, _child_.",
        " Apparently, %g is being held by a",
        " group of orcs in ___mondung_.",
        " I have =queston_ days to save the child."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "                             __knight_",
        "                              ___knight_",
        " ",
        " Dear %pcn,",
        " ",
        "      _child_ has not been",
        " kidnapped by any tribe of orcs or any",
        " such thing. In fact, %g is with us, as",
        " protection against _qgiver_,",
        " who is a notorious drunk. If you want to",
        " see for yourself, with your own eyes,",
        " come on over to __knight_.",
        " ",
        "                            Yours respectfully,",
        " ",
        "                            _knight_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                   A courier bearing the heraldry of",
        "<ce>                  The Fighters Guild appears at your",
        "<ce>                      side. He hands you a letter",
        "<ce>                           and hurries off."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I received a letter",
        " from _knight_ a knight",
        " of The Fighters Guild, who says %g",
        " has the child I am supposed to rescue out",
        " of ___mondung_. According to",
        " _knight_, _child_ has",
        " been taken out of _qgiver_'s",
        " custody because the =qgiver_",
        " is a drunk. If I want to see for myself,",
        " _knight_ is in __knight_",
        " in ___knight_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                 I guess you received my letter, %pcf.",
        "<ce>             That's good. I'd hate it if you, for all the",
        "<ce>               best intentions, got involved in a pretty",
        "<ce>                       nasty situation. _child_",
        "<ce>                   is _qgiver_'s cousin, all right,",
        "<ce>                   but more importantly, the =child_",
        "<ce>              is heir to their grandparents' fortune. For",
        "<ce>                %g3 safety's sake, we've moved %g2 to a",
        "<ce>                  place in __childlocale_. I suppose",
        "<ce>                   I can tell you -- _childlocale_.",
        "<ce>              You'll improve your already good reputation",
        "<ce>               with The Fighters Guild if you just leave",
        "<ce>                         little _child_ alone."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                           Hi, I'm _child_.",
        "<ce>                         I'm seven years old.",
        "                                     <--->",
        "<ce>                        Hi. My name is _child_.",
        "<ce>               Want to hear a joke? Okay, here it goes.",
        "<ce>                                 %jok.",
        "                                     <--->",
        "<ce>                    My gramdaddy's richer than you.",
        "                                     <--->",
        "<ce>                    Hello, I'm not supposed to talk",
        "<ce>                 to strangers. But if I don't talk to",
        "<ce>                   strangers, then there's no one to",
        "<ce>                          talk to. My name is",
        "<ce>                               _child_.",
        "                                     <--->",
        "<ce>                      Hello, are you a %ra? I am",
        "<ce>                     too, and my name is _child_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                           _child_ runs away",
        "<ce>                     when you turn away from %g2."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                         Do you take _child_?"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                    The warrior bears the heraldry",
        "<ce>                        of The Fighters Guild."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " I have met with _knight_ of",
        " The Fighters Guild. %G told me that",
        " _child_ is being kept in safety at",
        " _childlocale_ in __childlocale_."
      ]
    }
  ]
};
