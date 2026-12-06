// Translated from vendor/dfu-quests/Quests/B0B10Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B10Y04",
  "title": "The Crazed Mercenary",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B10Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Stop the _soldier_ bent on destroying %reg. He holds ___mondung_ with his troops.",
        "done": {
          "task": "_S.05_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_questdone_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The crazed _soldier_ is dead, and %reg is safe from his madness.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _soldier_ still plots the ruin of %reg from ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon1"
    },
    "_2mondung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_2letter_": {
      "clock": "00:50 2.18:40"
    },
    "_soldier_": {
      "foe": "is Orc_warlord"
    },
    "_note_": {
      "foe": "is 2 Orc"
    },
    "_F.02_": {
      "foe": "is Orc_sergeant"
    },
    "_hunter_": {
      "foe": "is Orc_shaman"
    }
  },
  "stages": [
    {
      "head": "Place tavern local tavern",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _2mondung_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_2mondung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2letter_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _questdone_ ",
        "give pc nothing ",
        "change repute with _qgiver_ by +10 ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "until _S.04_ performed:",
      "do": [
        "pc at _mondung_ set _S.07_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "killed 1 _soldier_ ",
        "say 1014 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "create foe _note_ every 100 minutes 100 times with 12% success ",
        "create foe _F.02_ every 107 minutes 50 times with 10% success ",
        "create foe _hunter_ every 113 minutes 20 times with 8% success ",
        "place foe _soldier_ at _mondung_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _S.05_ or _S.04_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _2mondung_ and not _questdone_ "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _questdone_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                           Welcome %pcn. My",
        "<ce>                      name is _qgiver_. The order",
        "<ce>                  has just been told of a crazed, orc",
        "<ce>                  mercenary that needs to be stopped.",
        "<ce>                    Are you willing to take up this",
        "<ce>                                 quest?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Your modesty does you justice,",
        "<ce>                       %pcf. Feel free to return",
        "<ce>                   when you are less faint of heart."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Very well. In a dark pit not too far away,",
        "<ce>                   a cursed place called ___mondung_,",
        "<ce>                      an _soldier_ named =soldier_",
        "<ce>              has been conspiring with a group of renegade",
        "<ce>              mages, even worse than the Necromancers, to",
        "<ce>                  destroy %reg. Perhaps he feels that",
        "<ce>                he was wronged by the %t, perhaps it is",
        "<ce>              merely the unreasoning hate that orcs often",
        "<ce>             exhibit toward humans. The important thing is",
        "<ce>             that he must be stopped, before his blind fury",
        "<ce>                 and the magic of the mages have truly",
        "<ce>                   disastrous results. Stop him, %pcf",
        "<ce>               any way you can. If you have not returned",
        "<ce>            with the situation remedied in =2mondung_ days,",
        "<ce>              if it isn't too late, we knights will do the",
        "<ce>            job ourselves. Pray, do not let it come to that."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Should you not be in",
        "<ce>                         ___mondung_ now, %pcf?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 Well done, %pcf. The orcs are moving",
        "<ce>                out of ___mondung_, so your mission must",
        "<ce>                 have been successful. You are truly a",
        "<ce>                      worthy member of our order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "___mondung_ is a perfect location for the orcs to gather -- it's so remote.",
        "<--->",
        "The orcs and the renegade mages are planning something horrible for %reg."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The land has been cursed by the mages. It may be war, plague, famine, or all.",
        "<--->",
        "No one could do anything to stop the unholy alliance of orc and mage."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The orcs have left ___mondung_ suddenly. Their leader was sick or even dead.",
        "<--->",
        "%reg was saved by the sacrifice of a brave and resourceful %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Greetings, %pct. How goes it with you, Orc Slayer?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Dashed pity about those orcs and mages getting away. Well, it happens."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_",
        " in ___qgiver_ wants me",
        " to stop an _soldier_ bent on destroying",
        " %reg. The orc lives in a hole",
        " called ___mondung_ with",
        " his troops. I have =2mondung_ days to deal",
        " with this threat and return to",
        " __qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                   You are handed a smudged note by",
        "<ce>                 an even more smudged little boy. He's",
        "<ce>               obviously not a professional courier, but",
        "<ce>                 he moves almost as quickly as he runs",
        "<ce>                                 away."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                     You have slain the _soldier_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>              Ah, that hair. So, she lives yet ... I must",
        "<ce>                 tell Skullsplitter that his lady love",
        "<ce>               has not left %reg. Thank you for bringing",
        "<ce>                 it to my attention, %pcf. If my master",
        "<ce>                had brought death to %reg with the help",
        "<ce>               of his mage allies, he might have slain a",
        "<ce>               woman that means more to him that the most",
        "<ce>                bloody revenge he could have on the %t.",
        "<ce>                    Once again, I thank you, friend."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                  I heared you were a godsend, %pct.",
        "<ce>                     %god bless you and keep you. I",
        "<ce>               wish I could give ya something to aspress",
        "<ce>               my gratitude. Here, I got this from a lady",
        "<ce>                who felt sorry for me. It is so fine and",
        "<ce>                lovely, I couldn sell even when I was so",
        "<ce>                 hunger. Please take it for my thanks."
      ]
    }
  ],
  "order": [
    "cast:_qgiver_",
    "cast:_mondung_",
    "task:0",
    "cast:_2mondung_",
    "cast:_2letter_",
    "cast:_soldier_",
    "cast:_note_",
    "cast:_F.02_",
    "cast:_hunter_",
    "task:1",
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
