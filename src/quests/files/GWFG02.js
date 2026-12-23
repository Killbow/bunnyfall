// Translated from src/quests/guildwork/GWFG02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG02",
  "title": "The Giant's Tusk",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_tusk_": {
      "item": "tusk"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lair_": {
      "place": "remote dungeon"
    },
    "_2lair_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_giant_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2lair_",
        "reveal _lair_",
        "log 1010 step 0",
        "give item _tusk_ to _giant_",
        "place foe _giant_ at _lair_"
      ]
    },
    {
      "head": "_2lair_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_giantdead_ task:",
      "do": [
        "killed 1 _giant_ saying 1011",
        "stop timer _2lair_",
        "log 1012 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _giantdead_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "toting _tusk_ and _qgiver_ clicked",
        "give pc _gold_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        A giant has come down out of the hills and",
        "<ce>        is killing herds near ____lair_. The herders",
        "<ce>        pooled _gold_ gold for anyone who brings back",
        "<ce>             proof it's dead. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Can't blame you. Giants hit like falling",
        "<ce>                       walls."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        It sleeps in __lair_. Kill it and cut off",
        "<ce>        one of its tusks. The herders won't pay on a",
        "<ce>        story, they want to see the tusk. You've got",
        "<ce>                   =2lair_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The herders gave up waiting and moved their",
        "<ce>        flocks. The giant's still out there, and the",
        "<ce>                  guild looks bad."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        That's a tusk, all right. The herders will",
        "<ce>        sleep tonight. Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Something big has been taking sheep near ____lair_. Not wolves. Bigger.",
        "<--->",
        "The herders say a giant lives in __lair_ now."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The herders near ____lair_ packed up and left. A giant ate half their flocks."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Someone brought a giant's tusk to the Fighters Guild. The herders are buying drinks for everyone."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The herders hung that tusk over a tavern door.",
        "<ce>                   You're famous out there."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Those herders won't come to us again."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_ wants me to",
        " kill a giant in __lair_ and bring back one of",
        " its tusks. I have =2lair_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The giant falls with a crash you feel in your",
        "<ce>         teeth. Now take the tusk back to the guild."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " The giant is dead. I need to take its tusk back",
        " to the Fighters Guild in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        No tusk, no pay. The herders were clear about",
        "<ce>                        that."
      ]
    }
  ]
};
