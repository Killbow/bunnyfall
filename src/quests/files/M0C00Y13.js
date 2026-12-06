// Translated from vendor/dfu-quests/Quests/M0C00Y13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0C00Y13",
  "title": "Hunt for Barbarians",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0C00Y13.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Deal with the barbarian marauding _house_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The barbarian is dead and word of it is spreading.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The day ran out before the barbarian was dealt with.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "local random"
    },
    "_2dung_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_monster_": {
      "foe": "is Barbarian"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _house_ ",
        "log 1010 step 0 ",
        "place foe _monster_ at _house_ ",
        "create npc at _house_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _monster_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            I am _qgiver_.",
        "<ce>                 The Fighters Guild doesn't hand out",
        "<ce>                  charity work. If I weren't short on",
        "<ce>                 fighters right now, I'd have to send",
        "<ce>                 you away %pcn. I do need a fighter to",
        "<ce>                  chase off some barbarian that's",
        "<ce>                  running wild. Do it for me and I'll",
        "<ce>                    make sure everyone knows you're",
        "<ce>                     a stand up %ra. Is it a deal?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    You've just made a big mistake",
        "<ce>                     %pcn. Don't come looking for",
        "<ce>                        work here for a while."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Get your sorry carcass over to",
        "<ce>                         _house_. Run off the",
        "<ce>                        barbarian by this time",
        "<ce>                      tomorrow and you'll be OK."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Did you get cut up bad?",
        "<ce>                     A couple more jobs like this",
        "<ce>                      and you can write your own",
        "<ce>                   ticket into the Fighters Guild."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                Barbarians are raiding the farms again."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 The barbarians looted four farmsteads",
        "<ce>                before the Fighters Guild stepped in."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                  Aren't you the %ra that chased off",
        "<ce>                            the barbarian?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>               You managed that barbarian pretty well",
        "<ce>                         %pcf. Not bad at all."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  I trusted you to take care of that",
        "<ce>               barbarian. You failed, so I had to send",
        "<ce>                        someone else to do it."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___qgiver_ has",
        " offered to let me take",
        " care of some barbarian",
        " marauding _house_.",
        " I have one full day."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The _monster_ is dead."
      ]
    }
  ]
};
