// Translated from vendor/dfu-quests/Quests/K0C01Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C01Y00",
  "title": "To Assist the Fate",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C01Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "stop",
        "text": "Make the ransom fail: slay =cousin_ in ___mondung2_, or steal the _gem_ meant to pay it",
        "done": {
          "any": [
            {
              "task": "_S.08_"
            },
            {
              "task": "_S.10_"
            },
            {
              "task": "_S.11_"
            }
          ]
        },
        "mark": "_mondung2_"
      },
      {
        "id": "victim",
        "text": "Or seek out _victim_ in ___mondung_ and end it there",
        "optional": true,
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "task": "_S.08_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in __qgiver_ with the news, or with the _gem_, within =queston1_ days",
        "open": {
          "any": [
            {
              "task": "_S.08_"
            },
            {
              "task": "_S.10_"
            },
            {
              "task": "_S.11_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_S.13_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "means",
        "text": "Three ways to make the ransom fail.",
        "choices": [
          {
            "id": "cousin",
            "text": "Slay =cousin_, who means to pay it",
            "sets": "_S.10_"
          },
          {
            "id": "gem",
            "text": "Steal the ransom _gem_",
            "sets": "_S.11_"
          },
          {
            "id": "victim",
            "text": "Seek out _victim_ in ___mondung_",
            "sets": "_S.08_"
          }
        ]
      }
    ],
    "success": "cousin",
    "outcomes": [
      {
        "id": "victim",
        "text": "_victim_ will not be coming home. It was the best money _qgiver_ ever spent.",
        "on": {
          "all": [
            {
              "task": "_S.08_"
            },
            {
              "any": [
                {
                  "task": "_pcgetsgold_"
                },
                {
                  "task": "_S.13_"
                }
              ]
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "cousin",
        "text": "=cousin_ is dead, and no one is left to pay _victim_'s ransom.",
        "on": {
          "all": [
            {
              "task": "_S.10_"
            },
            {
              "any": [
                {
                  "task": "_pcgetsgold_"
                },
                {
                  "task": "_S.13_"
                }
              ]
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "gem",
        "text": "You stole the ransom _gem_, and the ransom went unpaid without a drop of blood.",
        "on": {
          "task": "_S.13_"
        },
        "pay": "standard"
      },
      {
        "id": "kept",
        "text": "You kept the ransom _gem_ for yourself and never went back to _qgiver_.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The ransom was paid, and _victim_ came home.",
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
    "_letter15_": {
      "item": "letter used 1013"
    },
    "_gold_": {
      "item": "gold"
    },
    "_gem_": {
      "item": "gem"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_victim_": {
      "person": "face 1 group Group_7.0"
    },
    "_tg_": {
      "person": "faction The_Thieves_Guild local"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_mondung2_": {
      "place": "remote dungeon2"
    },
    "_queston1_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.05_": {
      "clock": "08:20 3.11:20"
    },
    "_cousin_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _gem_ at _mondung2_ ",
        "dialog link for location _mondung_ person _victim_ ",
        "dialog link for person _tg_ ",
        "start timer _queston1_ ",
        "reveal _mondung2_ ",
        "log 1010 step 0 ",
        "repute with _tg_ exceeds 10 do _S.03_ ",
        "place foe _cousin_ at _mondung2_ ",
        "place npc _victim_ at _mondung_ "
      ]
    },
    {
      "head": "_queston1_ task:",
      "do": [
        "have _gem_ set _S.15_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston2_",
      "do": []
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "start timer _S.05_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "_letter15_ used do _S.06_ ",
        "get item _letter15_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "reveal _mondung_ readmap",
        "log 1017 step 2 "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _victim_ ",
        "hide npc _victim_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _cousin_ ",
        "say 1018 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "killed 1 _cousin_ ",
        "say 1019 ",
        "start task _victory_"
      ]
    },
    {
      "head": "variable _victory_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "clicked item _gem_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _victory_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _victory_",
        "clear _clearclick_ _qgclicked_"
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "toting _gem_ and _qgiver_ clicked ",
        "give pc _gold_",
        "end quest "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.10_ or _S.08_"
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "make _gem_ permanent "
      ]
    },
    {
      "head": "variable _S.16_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               Imagine the purity of my delight when my",
        "<ce>               sniveling, cheating lover of the past two",
        "<ce>               years was abducted and presumably killed.",
        "<ce>               Then imagine my despair when I discovered",
        "<ce>                 that the =victim_ was still among the",
        "<ce>              living. Next, imagine my amusement when %g3",
        "<ce>             kidnappers demanded a ransom. Finally, please",
        "<ce>             imagine my annoyance when %g3 cousin actually",
        "<ce>              agreed to pay the ransom. This cannot be. I",
        "<ce>                 need someone to make certain that the",
        "<ce>                   ransoming fails. Will you help me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        %oth, what an attitude.",
        "<ce>                     Your selfish morality will get",
        "<ce>                        you in trouble some day."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                              %oth, %oth,",
        "<ce>                               and %oth.",
        "<ce>             The way I see it, there are three ways to stop",
        "<ce>             this ransoming. One is to make sure that dear",
        "<ce>                         _victim_ accidentally",
        "<ce>           dies before the ransom date in =queston1_ days. Of",
        "<ce>             course, I don't know where %g is, so that's a",
        "<ce>            difficult one. The next option is to see to %g3",
        "<ce>             cousin's accidental death within the same time",
        "<ce>                      frame. Now, =cousin_, that's",
        "<ce>                   the cousin, lives in ___mondung2_,",
        "<ce>             which is a well-fended fortress. So there's a",
        "<ce>            difficulty there. Finally, you could remove the",
        "<ce>                      _gem_ from ___mondung2_ that",
        "<ce>                     =cousin_ plans to use for the",
        "<ce>              ransom. Whatever way you do it, be back here",
        "<ce>            with the news in =queston1_ days or sooner, and",
        "<ce>                     you'll be _gold_ gold richer.",
        "<ce>                          Good luck, old %ra."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        So, poor _victim_ won't",
        "<ce>                 be coming home? Well done, my friend.",
        "<ce>               Here's the _gold_ gold pieces I promised.",
        "<ce>                        Best money I ever spent."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Poor _qgiver_. Grief is terrible. You know, %g looks ten years younger.",
        "<--->",
        "=cousin_ suspects that _qgiver_ doesn't really want _victim_ back."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_qgiver_ is furious with a %ra named %pcn for some reason."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It looks like _victim_ really never will come back to ___qgiver_.",
        "<--->",
        "_qgiver_ is now deeply in mourning for _victim_. It's very sad."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You saved me from that corpulent toad _victim_, %pcf. Don't think I forgot."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                I asked you to do one thing, and I gave",
        "<ce>                you three ways to do it. And you failed.",
        "<ce>                 Why should I talk to you, you pickled",
        "<ce>                          vat of dung patties?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " __qgiver_, ___qgiver_ has",
        " sent me to prevent %g3 unloved lover's",
        " ransom. I can find and slay this",
        " _victim_, but I have",
        " no clue of where %g is. Or I can go to",
        " ___mondung2_, %g3",
        " cousin, =cousin_'s",
        " stronghold and either slay %g2 or steal",
        " the _gem_ %g was going to use for",
        " ransom. In any case, I need to have",
        " something done and be back with old",
        " _qgiver_ in =queston1_ days",
        " when the ransom is due to be paid."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        _victim_'s heart gives",
        "<ce>                    out at the shock of seeing a %ra",
        "<ce>                               mercenary.",
        "                                     <--->",
        "<ce>                         \"Come violent death,\"",
        "<ce>                        _victim_ says, quaffing",
        "<ce>                    a draught of poison. \"I will be",
        "<ce>                       reunited with my true love",
        "<ce>                            _qgiver_ in the",
        "<ce>                              hereafter.\"",
        "                                     <--->",
        "<ce>                         \"Assassin! Assassin!\"",
        "<ce>                          _victim_ expires of",
        "<ce>                               hysteria."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%pcf,",
        " ",
        "     _victim_ is being held in",
        " ___mondung_. Do your worst.",
        " ",
        "     We don't mind. The kidnappers are bloody",
        " freelancers.",
        " ",
        " ",
        "<ce>                          The Thieves Guild"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                     A nondescript fellow slips a",
        "<ce>                    note into your hand, winks, and",
        "<ce>                                departs."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " I received a",
        " letter from the Thieves Guild. It",
        " seems that the kidnappers are not",
        " members of the Guild, so they have no",
        " compunction in giving me their",
        " location: ___mondung_.",
        " If I want to put an end to the unloved",
        " _victim_'s life, that's",
        " the place to do it."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                       Why, you bloody, bollocky",
        "<ce>                            %ra, that hurt!",
        "                                     <--->",
        "<ce>                        You probably think that",
        "<ce>                           hurts, don't cha?"
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                        _victim_'s cousin, %g3",
        "<ce>                 only hope, is launched into eternity.",
        "                                     <--->",
        "<ce>                           =cousin_ will not",
        "<ce>                        be ransoming anyone now."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                          You have found the",
        "<ce>                             _gem_ =cousin_",
        "<ce>                       was going to use to ransom",
        "<ce>                               _victim_."
      ]
    }
  ]
};
