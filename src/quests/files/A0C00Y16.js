// Translated from vendor/dfu-quests/Quests/A0C00Y16.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y16",
  "title": "Missing Person Case",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y16.txt",
  "sheet": {
    "objectives": [
      {
        "id": "ask",
        "text": "Ask _friend1_ and _friend2_ what became of _missingperson_",
        "done": {
          "task": "_yes_"
        }
      },
      {
        "id": "fetch",
        "text": "Bring _missingperson_ out of hiding at _hidingplace_",
        "optional": true,
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.22_"
        },
        "mark": "_hidingplace_"
      },
      {
        "id": "smiley",
        "text": "Fight off Smiley's gang",
        "optional": true,
        "open": {
          "task": "_S.11_"
        },
        "done": {
          "task": "_S.17_"
        }
      },
      {
        "id": "report",
        "text": "Tell _questgiver_ in ___questgiver_ what became of _missingperson_",
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_delay_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "dragged",
        "text": "_missingperson_ was dragged home to _questgiver_, protesting all the way.",
        "on": {
          "task": "_S.28_"
        },
        "pay": "standard"
      },
      {
        "id": "hiding",
        "text": "_missingperson_ was hiding in _hidingplace_, and _questgiver_ has gone to fetch them.",
        "on": {
          "task": "_S.24_"
        },
        "pay": "standard"
      },
      {
        "id": "jailed",
        "text": "_missingperson_ was caught stealing from a temple and sits in jail.",
        "on": {
          "task": "_S.25_"
        },
        "pay": "standard"
      },
      {
        "id": "fled",
        "text": "_missingperson_ left town after a quarrel with _friend3_ and has not been seen since.",
        "on": {
          "task": "_S.26_"
        },
        "pay": "standard"
      },
      {
        "id": "dead",
        "text": "_missingperson_ was killed by Smiley's gang, and _questgiver_ grieves.",
        "on": {
          "task": "_S.27_"
        },
        "pay": "standard"
      },
      {
        "id": "done",
        "text": "_questgiver_ knows at last what became of _missingperson_.",
        "on": {
          "success": true
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "No one found _missingperson_ in time.",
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
    "_missingperson_": {
      "person": "face 1 group Group_6.0 local"
    },
    "_friend1_": {
      "person": "group Local_3.1 local"
    },
    "_friend2_": {
      "person": "group Local_3.1 local"
    },
    "_friend3_": {
      "person": "group Local_3.1 local"
    },
    "_friend4_": {
      "person": "group Local_4.1 local"
    },
    "_hidingplace_": {
      "place": "local random"
    },
    "_S.16_": {
      "clock": "2.00:00"
    },
    "_delay_": {
      "clock": "00:00"
    },
    "_F.00_": {
      "foe": "is 3 Barbarian"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _friend4_ ",
        "dialog link for person _missingperson_ ",
        "dialog link for location _hidingplace_ person _friend3_ ",
        "start timer _S.16_ ",
        "log 1010 step 0 ",
        "pick one of _S.00_ _S.02_ _S.03_ _S.01_ ",
        "create npc _friend4_ ",
        "create npc _friend2_ ",
        "create npc _friend3_ ",
        "create npc _friend1_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "place npc _missingperson_ at _hidingplace_ "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _friend1_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _friend2_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _friend3_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _friend4_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.00_ and _S.04_ ",
        "add dialog for location _hidingplace_",
        "say 1021 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.02_ and _S.05_ ",
        "say 1022 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.03_ and _S.06_ ",
        "say 1023 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.01_ and _S.07_ ",
        "create foe _F.00_ every 1 minutes 1 times with 100% success ",
        "say 1024 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when not _S.00_ and _S.04_ ",
        "add dialog for person _friend3_",
        "say 1031 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when not _S.02_ and _S.05_ ",
        "add dialog for person _friend4_",
        "say 1032 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when not _S.03_ and _S.06_ ",
        "say 1033 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when not _S.01_ and _S.07_ ",
        "say 1034 "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "killed 1 _F.00_ ",
        "hide npc _friend4_ "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _yes_ and _S.18_ ",
        "clear _S.18_ _clearclick_"
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "when _S.08_ or _S.09_ or _S.10_ or _S.11_ or _S.22_"
      ]
    },
    {
      "head": "_givereward_ task:",
      "do": [
        "when _yes_ and _S.18_ ",
        "start timer _delay_"
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "clicked npc _missingperson_ ",
        "add _missingperson_ face saying 1040 ",
        "hide npc _missingperson_ "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "when _S.22_ and _S.18_ ",
        "drop _missingperson_ face "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _S.18_ and _S.08_ and not _S.22_ ",
        "say 1051 "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "when _S.18_ and _S.09_ ",
        "say 1052 "
      ]
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "when _S.18_ and _S.10_ ",
        "say 1053 "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "when _S.18_ and _S.11_ ",
        "say 1054 "
      ]
    },
    {
      "head": "_S.28_ task:",
      "do": [
        "when _S.18_ and _S.22_ ",
        "say 1050 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     My name is _questgiver_. Can",
        "<ce>                   you help me find my friend? I can",
        "<ce>                       only pay you _gold_ gold.",
        "                                     <--->",
        "<ce>               Please help me. My friend _missingperson_",
        "<ce>               is missing. I am afraid that %g might have",
        "<ce>                 been hurt. I will pay you _gold_ gold",
        "<ce>                        pieces if you find %g2."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>             Good day, %ra. I will look for someone else.",
        "                                     <--->",
        "<ce>                     Is no-one willing to help me?",
        "                                     <--->",
        "<ce>                     A thousand pardons. I mistook",
        "<ce>                      you for a heroic adventurer."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            My prayers have been answered. _missingperson_",
        "<ce>             has not been seen for four days, and I am very",
        "<ce>             worried about %g2. %G has been seen consorting",
        "<ce>                   with _friend1_ and _friend2_. You",
        "<ce>              might want to start with them. If you can't",
        "<ce>                 find _missingperson_ within two days,",
        "<ce>                    you need not search any further."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Here is the _gold_ gold I promised you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                  I hear _questgiver_ is frantically",
        "<ce>                     searching for _missingperson_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                    No one has seen _missingperson_",
        "<ce>                 for days now. %G has been given up for",
        "<ce>                  dead. I hear _questgiver_ is grief-",
        "<ce>                           stricken over it."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 Say, aren't you that %ra that helped",
        "<ce>                   _questgiver_ find _missingperson_?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                   How can I turn down the %ra that",
        "<ce>                     found _missingperson_ for me?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 I know it wasn't your fault you were",
        "<ce>                     unable to find _missingperson_",
        "<ce>                for me. They found %g2 body in a gutter."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " I agreed to help _questgiver_ find",
        " _missingperson_. %G has been missing",
        " for four days. My only clues are that",
        " %g has been seen with _friend2_",
        " and _friend1_ recently. If",
        " I do not succeed within two days,",
        " I will not get paid."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                  You're looking for _missingperson_?",
        "<ce>                Well, %g is hiding in _hidingplace_,",
        "<ce>                      but don't tell _questgiver_.",
        "<ce>                      _missingperson_ has sworn to",
        "<ce>                      never speak to _questgiver_",
        "<ce>                        again. Don't ask me why."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                  Have I seen _missingperson_ lately?",
        "<ce>                  Sure. The guards caught %g2 stealing",
        "<ce>                    from a temple. _questgiver_ will",
        "<ce>                      be livid when %g finds out."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                    Did _questgiver_ put you up to",
        "<ce>                    this? I thought so. %oth, %g had",
        "<ce>                        a nasty fight with",
        "<ce>                         _missingperson_ a few",
        "<ce>                       days ago. _missingperson_",
        "<ce>               left town and hasn't been seen since. No,",
        "<ce>                      I don't know where %g went."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>                       _missingperson_? Yeah, I",
        "<ce>                       know what happened to %g2.",
        "<ce>                      %G got killed, that's what.",
        "<ce>                       My friend Smiley asked %g2",
        "<ce>                      real nice for %g3 gold, and",
        "<ce>                        %g wouldn't hand it over.",
        "<ce>                     You really should meet Smiley",
        "<ce>                     and my other friends. Get the",
        "<ce>                              %ra, Smiley!"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                     _missingperson_? Naw. Haven't",
        "<ce>                     seen %g2 for a couple of days.",
        "<ce>                     Try asking _friend3_. %G might",
        "<ce>                                 know."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                 %oth. I haven't seen _missingperson_",
        "<ce>              since the day before yesterday. You could",
        "<ce>                      ask _friend4_ or _friend1_.",
        "<ce>                        One of them might know."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>                      _friend1_ told you I might",
        "<ce>                 know something about _missingperson_?",
        "<ce>                   Afraid not. All I know is %g went",
        "<ce>                 out drinking last night. Hope nothing",
        "<ce>                          bad happened to %g2."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>               Sorry, I haven't seen _missingperson_ in",
        "<ce>                       a while. I don't know why",
        "<ce>                        _friend2_ would send you",
        "<ce>                        to me... Have you tried",
        "<ce>                               _friend1_?"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                      What are you doing here? I",
        "<ce>                         don't ever want to see",
        "<ce>                      _questgiver_ again. Hey! Let",
        "<ce>                     me go! You can't just drag me",
        "<ce>                      through the streets to %g2."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                       _missingperson_! I didn't",
        "<ce>                    expect you to actually bring %g2",
        "<ce>                      here, %pcn. _missingperson_,",
        "<ce>                     where have you been? I've been",
        "<ce>                        worried about you. %pcf,",
        "<ce>                        I'll take it from here."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                    So, _missingperson_ is hiding,",
        "<ce>                     eh? I'll go get that miscreant",
        "<ce>                    out of %g3 hiding place. You've",
        "<ce>                        been very helpful, %pcn."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                    In jail!? I have to leave right",
        "<ce>                      away. Maybe I can bribe the",
        "<ce>                              magistrate."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>                        So _missingperson_ has",
        "<ce>                    left town? %G didn't need to do",
        "<ce>                    that. I would have forgiven %g2."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>                     Dead!? How can that be? I hope",
        "<ce>                      you made that Smiley suffer,",
        "<ce>                         %pcn. This is a day of",
        "<ce>                          great sorrow for me.",
        " "
      ]
    }
  ]
};
