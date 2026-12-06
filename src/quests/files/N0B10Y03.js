// Translated from vendor/dfu-quests/Quests/N0B10Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B10Y03",
  "title": "Guard the Guild",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B10Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "guard",
        "text": "Guard the _treasure_ at the Mages Guild of ___qgiver_ between midnight and three",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_magesguild_"
      },
      {
        "id": "thieves",
        "text": "Fight off the thieves who come for the _treasure_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_magesguild_"
      },
      {
        "id": "report",
        "text": "Once your watch ends at three, report to _qgiver_ for the _potion_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      },
      {
        "id": "flee",
        "text": "Keep the stolen _treasure_ out of the Guild's hands while its knights hunt you",
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The thieves didn't stand a chance, and the _treasure_ is safe.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "stolen",
        "text": "You kept the _treasure_ you were set to guard, and the Guild's knights never took it back.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "own",
        "standing": {
          "The_Mages_Guild": -5
        },
        "legal": -2
      },
      {
        "id": "failed",
        "text": "The _treasure_ went unguarded.",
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
    "_treasure_": {
      "item": "magic_item"
    },
    "_potion_": {
      "item": "gem"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_magesguild_": {
      "place": "local magery"
    },
    "_oneday_": {
      "clock": "1.03:00"
    },
    "_S.10_": {
      "clock": "3.00:00"
    },
    "_F.00_": {
      "foe": "is Thief"
    },
    "_F.01_": {
      "foe": "is 4 Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _treasure_ at _magesguild_ ",
        "start timer _oneday_ ",
        "log 1010 step 0",
        "create npc at _magesguild_ "
      ]
    },
    {
      "head": "variable _oneday_",
      "do": []
    },
    {
      "head": "_timeout_ task:",
      "do": [
        "when _oneday_ and not _S.07_ ",
        "end quest "
      ]
    },
    {
      "head": "_clickonqgiver_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "daily from 00:00 to 03:00 ",
        "pc at _magesguild_ set _S.03_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "create foe _F.00_ every 3 minutes 1 times with 100% success ",
        "create foe _F.00_ every 3 minutes 1 times with 100% success ",
        "create foe _F.00_ every 3 minutes 1 times with 100% success ",
        "create foe _F.00_ every 3 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "injured _F.00_ saying 1012 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "killed 2 _F.00_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked item _treasure_ ",
        "clear _dropped_"
      ]
    },
    {
      "head": "_dropped_ task:",
      "do": [
        "dropped _treasure_ at _magesguild_ ",
        "clear _S.06_"
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.06_ and not _S.02_ ",
        "create foe _F.01_ every 60 minutes 5 times with 10% success ",
        "start timer _S.10_ ",
        "log 1011 step 1 ",
        "change repute with _qgiver_ by -30 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _F.01_ saying 1013 "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _S.10_ and _S.07_ ",
        "make _treasure_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _clickonqgiver_ and _S.05_ and not _S.07_ and not _S.02_ ",
        "give pc _potion_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickonqgiver_ and not _S.05_",
        "clear _clearclick_ _clickonqgiver_"
      ]
    },
    {
      "head": "_clearclick2_ task:",
      "do": [
        "when _clickonqgiver_ and _S.02_",
        "clear _clearclick2_ _clickonqgiver_"
      ]
    },
    {
      "head": "variable _S.13_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      The Mages Guild is in need",
        "<ce>                        of someone to guard the",
        "<ce>                      magical _treasure_ tonight.",
        "<ce>                     Is it feasible that you could",
        "<ce>                        do it for us? There's a",
        "<ce>                        _potion_ in it for you.",
        "                                     <--->",
        "<ce>                    The Guildhall -- how should one",
        "<ce>                   put this? In life, I think you'll",
        "<ce>                  agree, there are always some people",
        "<ce>                    who just ... well, the Guild has",
        "<ce>                   always stood for, or, rather, had",
        "<ce>                    problems with ... Listen, young",
        "<ce>                 %pct, we need a guard. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     No problem. There are always",
        "<ce>                      other guild members looking",
        "<ce>                               for work."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         Be at the Mages Guild",
        "<ce>                      by midnight. Your period of",
        "<ce>                         guardianship will last",
        "<ce>                       until 3:00 in the morning."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Well done, %pcf. Those",
        "<ce>                     thieves didn't stand a chance",
        "<ce>                      against you. Here, take this",
        "<ce>                             _potion_. It's",
        "<ce>                      really the least we can do."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The thieves must think that _treasure_ in the Mages Guild is very valuable.",
        "<--->",
        "The thieves have been threatening to steal the Mages Guild's _treasure_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The thieves finally got that _treasure_ after all.",
        "<--->",
        "The Mages Guild should've got real guards. That's why they lost the _treasure_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Those thieves aren't going to try to get that _treasure_ again, I bet.",
        "<--->",
        "The thieves who tried to get that _treasure_ didn't expect a real guard, I bet."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How are you, %pcf? Found any use for that _potion_ yet?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                        The _treasure_ is gone,",
        "<ce>                   but you're here? That's hardly an",
        "<ce>                        equal exchange, I think.",
        "<ce>                            Leave me, %pcn."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I agreed to guard a",
        " magic _treasure_",
        " at the Mages Guild of",
        " ___qgiver_. I have",
        " to be there between midnight",
        " and three."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I couldn't resist it. I took",
        " the _treasure_ I was",
        " supposed to guard. They'll",
        " be after me for sure."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                      Lookee here, boys. A guard.",
        "<ce>                        Gee, I'm all scared and",
        "<ce>                        shaking. Let's leave the",
        "<ce>                        tongue on the door as a",
        "<ce>                        warning not to mess with",
        "<ce>                      the Thieves Guild. Get him!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      I claim bounty on the thief",
        "<ce>                        and traitor to the Mages",
        "<ce>                                 Guild."
      ]
    }
  ]
};
