// Translated from vendor/dfu-quests/Quests/M0C00Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0C00Y11",
  "title": "Hunt for a Giant Scorpion",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0C00Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the giant scorpion in _house_",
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
        "text": "The scorpion is dead and the Guild will remember it.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The day ran out before the scorpion died.",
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
      "foe": "is Giant_scorpion"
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
        "<ce>                       You can call me _qgiver_.",
        "<ce>             Normally we only give jobs to guild members.",
        "<ce>              But you show promise %pcn. I tell ya what.",
        "<ce>                 I got a request to dispose of a giant",
        "<ce>              scorpion. Do that and I'll see if the guild",
        "<ce>            will overlook your reputation. Is that a deal?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       I try to be nice and look",
        "<ce>                       what it gets me. Just get",
        "<ce>                              outta here."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 You got guts %pcf, I'll give ya that.",
        "<ce>            Apparently this scorpion escaped from someone's",
        "<ce>             personal collection. Right now it's cornered in",
        "<ce>                   _house_. Kill the thing today and",
        "<ce>                        I'll speak well of you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>              I guess you aren't the weak-kneed jellyfish",
        "<ce>               everyone says you are. I'll make sure the",
        "<ce>                     right people hear about this."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                Have you heard about the poor fool that",
        "<ce>               found a giant scorpion in his house? He's",
        "<ce>                       getting drunk right now."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>               Some drunken fool stumbled into his house",
        "<ce>               and got killed by a giant scorpion. Seems",
        "<ce>               he thought the Fighters Guild had taken",
        "<ce>                          care of the beast."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 The Fighters Guild is a good bunch.",
        "<ce>                They killed a giant scorpion that found",
        "<ce>                     its way into someone's house."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  Good work with that giant scorpion.",
        "<ce>                At this rate you'll be admitted to the",
        "<ce>                           guild real soon."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 All I asked was that you kill a giant",
        "<ce>                   scorpion. You are worthless %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_",
        " has offered to let me slay a",
        " giant scorpion which has gotten into",
        " _house_. It's got be done today."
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
