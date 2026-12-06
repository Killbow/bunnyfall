// Translated from vendor/dfu-quests/Quests/A0C00Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y07",
  "title": "The Exterminator",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "clear",
        "text": "Clear the monsters out of _house_ in __house_ before the day is out",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your pay",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_qgiver_'s _house_ is free of monsters, and _qgiver_ is not ruined.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The monsters kept _house_, and _qgiver_ had to sell it.",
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
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "local random"
    },
    "_oneday_": {
      "clock": "1.00:00"
    },
    "_spiders_": {
      "foe": "is Spider"
    },
    "_rats_": {
      "foe": "is Giant_rat"
    },
    "_scorpions_": {
      "foe": "is Giant_scorpion"
    },
    "_bats_": {
      "foe": "is Giant_bat"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _oneday_ ",
        "log 1010 step 0 ",
        "pc at _house_ set _S.01_ ",
        "create npc at _house_ "
      ]
    },
    {
      "head": "_oneday_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "say 1012",
        "start task _pickspawn_"
      ]
    },
    {
      "head": "_pickspawn_ task:",
      "do": [
        "pick one of _S.04_ _S.05_ _S.06_ _S.07_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 6 _bats_ ",
        "killed 3 _spiders_ ",
        "killed 7 _rats_ ",
        "killed 3 _scorpions_",
        "say 1011"
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_spawn1_ task:",
      "do": [
        "when _S.01_ and _S.04_ and not _S.03_",
        "create foe _bats_ every 2 minutes indefinitely with 100% success "
      ]
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_spawn2_ task:",
      "do": [
        "when _S.01_ and _S.05_ and not _S.03_",
        "create foe _rats_ every 2 minutes indefinitely with 100% success "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_spawn3_ task:",
      "do": [
        "when _S.01_ and _S.06_ and not _S.03_",
        "create foe _scorpions_ every 3 minutes indefinitely with 100% success "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_spawn4_ task:",
      "do": [
        "when _S.01_ and _S.07_ and not _S.03_",
        "create foe _spiders_ every 3 minutes indefinitely with 100% success "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _S.03_ and _questdone_ ",
        "clear _questdone_ _clearclick_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _questdone_ and _S.03_",
        "give pc _gold_ ",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                I need help. _qgiver_ at your service,",
        "<ce>                 although I hope yours will be at mine.",
        "<ce>                   _house_ is infested with monsters.",
        "<ce>                Can you kill them for me? I can pay you",
        "<ce>                          _gold_ gold pieces."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 I need help! Won't somebody help me?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Thank you, thank you, thank you! If they are",
        "<ce>            not gone by this time tomorrow, I'll be ruined."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                What a relief. I hate those things. You",
        "<ce>                     have been most helpful, %pcn.",
        "<ce>                Here is the _gold_ gold that I promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   I think it's hilarious! _qgiver_'s",
        "<ce>                  _house_ is overrun with giant bugs!",
        "                                     <--->",
        "<ce>                    I feel sorry for _qgiver_. %G3",
        "<ce>                    _house_ has been virtually taken",
        "<ce>                over by 12-foot-long rats with poisonous",
        "<ce>                stingers. I hear they can turn a man to",
        "<ce>                      stone with a single glance!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                     _qgiver_ had to sell _house_.",
        "                                     <--->",
        "<ce>               I hear someone in the Fighters Guild died",
        "<ce>                   trying to clear the infestation of",
        "<ce>                          _qgiver_'s _house_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                    Aren't you the %ra that helped",
        "<ce>                     _qgiver_ get rid of the beasts",
        "<ce>                    that had taken over %g3 _house_?",
        "                                     <--->",
        "<ce>                       I hear that _qgiver_ paid",
        "<ce>                   someone to kill all the creatures",
        "<ce>                     that had overrun %g3 _house_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                %pcf, I owe you a debt of gratitude for",
        "<ce>                    clearing my _house_ of monsters.",
        "                                     <--->",
        "<ce>                Everyone, listen up. I want you to meet",
        "<ce>             my friend, %pcn, exterminator extraordinaire.",
        "<ce>               %G rid my _house_ of three dozen monsters!"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  You! You ruined me! I lost _house_",
        "<ce>                 because you weren't able to take care",
        "<ce>                    of a handful of monsters in it.",
        "                                     <--->",
        "<ce>                  Aren't you the %ra that failed me?",
        "<ce>                   I hired you to kill some monsters",
        "<ce>                     infesting my _house_, and you",
        "<ce>                     just couldn't do it. Go away."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " In ___qgiver_, I met _qgiver_.",
        " %G asked me to rid _house_ in",
        " __house_ of monsters. %G needs",
        " them gone within a day."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>  That should be enough."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>  You hear scratching noises coming from the walls.",
        "<ce>  The creatures will most certainly react poorly",
        "<ce>  to your intrusion on their territory."
      ]
    }
  ]
};
