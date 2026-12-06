// Translated from vendor/dfu-quests/Quests/A0C00Y17.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y17",
  "title": "The Escort",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y17.txt",
  "sheet": {
    "objectives": [
      {
        "id": "escort",
        "text": "Escort _questgiver_ safely to _destination_ in __destination_",
        "done": {
          "task": "_S.06_"
        },
        "fail": {
          "task": "_yes_"
        },
        "mark": "_destination_"
      },
      {
        "id": "defend",
        "text": "Fight off the hunters who want _questgiver_",
        "open": {
          "task": "_no_"
        },
        "done": {
          "all": [
            {
              "task": "_no_"
            },
            {
              "any": [
                {
                  "foeDead": "_guards_"
                },
                {
                  "foeDead": "_mages_"
                },
                {
                  "foeDead": "_F.01_"
                },
                {
                  "foeDead": "_F.03_"
                },
                {
                  "task": "_S.06_"
                }
              ]
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "hunters",
        "text": "Armed hunters demand you turn _questgiver_ over to them.",
        "choices": [
          {
            "id": "protect",
            "text": "Stand and fight for your client",
            "sets": "_no_"
          },
          {
            "id": "surrender",
            "text": "Turn _questgiver_ over",
            "sets": "_yes_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "defended",
        "text": "You fought off the hunters and brought _questgiver_ safely to _destination_.",
        "on": {
          "all": [
            {
              "task": "_S.06_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "delivered",
        "text": "You brought _questgiver_ safely to _destination_.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You turned _questgiver_ over to the hunters and watched your client die.",
        "on": {
          "task": "_yes_"
        },
        "pay": "betrayal"
      },
      {
        "id": "late",
        "text": "_questgiver_ gave up on you and went on alone.",
        "on": {
          "task": "_S.20_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_questgiver_ never reached _destination_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mage_": {
      "person": "faction The_Mages_Guild remote"
    },
    "_thief_": {
      "person": "faction The_Thieves_Guild remote"
    },
    "_darkb_": {
      "person": "faction The_Dark_Brotherhood remote"
    },
    "_destination_": {
      "place": "remote random"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_extratime_": {
      "clock": "03:00 0 flag 1 range 0 1"
    },
    "_mages_": {
      "foe": "is 2 Mage"
    },
    "_F.01_": {
      "foe": "is 2 Thief"
    },
    "_guards_": {
      "foe": "is 2 Warrior"
    },
    "_F.03_": {
      "foe": "is 2 Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pick one of _S.01_ _S.02_ _S.14_ _S.03_ ",
        "hide npc _questgiver_ ",
        "add _questgiver_ face ",
        "create npc at _destination_ "
      ]
    },
    {
      "head": "variable _traveltime_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "create foe _guards_ every 5 minutes 5 times with 20% success "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "create foe _mages_ every 5 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "create foe _F.01_ every 5 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "injured _mages_ saying 1021 ",
        "injured _guards_ saying 1020 ",
        "injured _F.03_ saying 1023 ",
        "injured _F.01_ saying 1022 ",
        "prompt 1019 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "give pc _gold_ ",
        "drop _questgiver_ face ",
        "place npc _questgiver_ at _destination_ ",
        "end quest "
      ]
    },
    {
      "head": "_extratime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "start timer _extratime_ ",
        "say 1030 ",
        "drop _questgiver_ face "
      ]
    },
    {
      "head": "until _yes_ performed:",
      "do": [
        "pc at _destination_ set _S.06_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1040 "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _yes_ and _S.01_ ",
        "legal repute +10 ",
        "restrain foe _guards_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _yes_ and _S.02_ ",
        "change repute with _mage_ by +10 ",
        "restrain foe _mages_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _yes_ and _S.03_ ",
        "change repute with _thief_ by +10 ",
        "restrain foe _F.01_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "create foe _F.03_ every 5 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _yes_ and _S.14_ ",
        "change repute with _darkb_ by +10 ",
        "restrain foe _F.03_ "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _no_ and _S.03_ ",
        "change repute with _thief_ by -20 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _no_ and _S.01_ ",
        "legal repute -20 "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _no_ and _S.02_ ",
        "change repute with _mage_ by -20 "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _no_ and _S.14_ ",
        "change repute with _darkb_ by -20 "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _traveltime_ and not _S.06_ ",
        "say 1050 ",
        "drop _questgiver_ face ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                          I am _questgiver_.",
        "<ce>              I am in need of an escort. Would you protect",
        "<ce>                  me on my journey to __destination_?",
        "<ce>               It's less than =traveltime_ days from here.",
        "                                     <--->",
        "<ce>                       My name is _questgiver_.",
        "<ce>                  I have to get out of ___questgiver_",
        "<ce>             right away. I want to hire you to guard me on",
        "<ce>                     my journey to __destination_.",
        "<ce>                   I can pay you _gold_ gold pieces.",
        "                                     <--->",
        "<ce>             You have to help me! My name is _questgiver_.",
        "<ce>                 I need to get to __destination_ within",
        "<ce>                =traveltime_ days and I need an escort."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   I guess I'll have to find someone",
        "<ce>                   else to protect me on my journey.",
        "                                     <--->",
        "<ce>                            Heartless oaf!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Blessings upon you, %pcn.",
        "<ce>                  I travel light, so I'm ready to go.",
        "<ce>                    I know you don't work for free.",
        "<ce>                      Take me to _destination_ in",
        "<ce>              __destination_ and I'll pay you _gold_ gold",
        "<ce>                           when we get there."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Ah! _destination_! You",
        "<ce>                    have fulfilled your part of the",
        "<ce>                      bargain. Here is the gold I",
        "<ce>                             promised you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   I hear the guards are looking for",
        "<ce>                 _questgiver_. %G had to flee town.",
        "                                     <--->",
        "<ce>                 Don't you know? The Thieves Guild is",
        "<ce>                   after _questgiver_. Or was it the",
        "<ce>                      Dark Brotherhood? I forget.",
        "                                     <--->",
        "<ce>                     I heard _questgiver_ has been",
        "<ce>                   forced to marry. %G has to get to",
        "<ce>                       __destination_ before the",
        "<ce>                       pregnancy begins to show."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                     They caught _questgiver_. %G",
        "<ce>                      will stand trial next week."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                    Did you hear? Some %ra smuggled",
        "<ce>                     _questgiver_ out of town just",
        "<ce>                   in time. Otherwise they would have",
        "<ce>                         beheaded %g2 for sure."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                   Thanks for getting me out of that",
        "<ce>                     town, %pcf. I have recommended",
        "<ce>                     you to several of my friends."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    You! Because you wouldn't help",
        "<ce>                    me get out of town, the Thieves",
        "<ce>                     Guild took my shop! Go away."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I met _questgiver_",
        " in ___questgiver_. %G",
        " will pay me to escort %g2 to",
        " _destination_ in __destination_.",
        " In particular, %g needs to get to _destination_",
        " within =traveltime_ days."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                        _questgiver_ says, \"Ha!",
        "<ce>                     I hired this %ra to protect me",
        "<ce>                        from this. %pcn, are you",
        "<ce>                        going to turn me over?\""
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    Halt! I have a warrant for the",
        "<ce>                     arrest of _questgiver_ in the",
        "<ce>                    name of %reg. We don't want you,",
        "<ce>                    just %g2. Turn %g2 over and you",
        "<ce>                              can go free."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                   There is no need for us to fight.",
        "<ce>                   Our quarrel is with _questgiver_.",
        "<ce>                    The Mages Guild does not accept",
        "<ce>                     treachery lightly. Give %g2 to",
        "<ce>                     us and you can be on your way."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                      Out of the way, %ra. We want",
        "<ce>                         _questgiver_, and you",
        "<ce>                   can't stop us. Just turn %g2 over.",
        "<ce>                         Hey, _questgiver_. You",
        "<ce>                    didn't think you could cheat the",
        "<ce>                    Thieves Guild and live, did you?"
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                           Stand aside, %ra.",
        "<ce>                       _questgiver_ is wanted by",
        "<ce>                       the Dark Brotherhood. You",
        "<ce>                      aren't such a fool as to try",
        "<ce>                        to protect %g2, are you?"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                         _questgiver_ is slain",
        "<ce>                        right before your eyes."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  Have it your way. Kill them both!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                          Are you lost, %pcn?",
        "<ce>                      I guess I'll have to find my",
        "<ce>                       own way to __destination_.",
        "<ce>                     Thanks for nothing, worthless",
        "<ce>                                wretch."
      ]
    }
  ]
};
