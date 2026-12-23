// Translated from src/quests/guildwork/GWDB01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWDB01",
  "title": "A Quiet Supper",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWDB01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_less_": {
      "item": "gold range 80 to 160"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "remote house2"
    },
    "_2house_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_mark_": {
      "foe": "is Knight"
    },
    "_guard_": {
      "foe": "is Archer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2house_",
        "reveal _house_",
        "log 1010 step 0",
        "place foe _mark_ at _house_",
        "place foe _guard_ at _house_"
      ]
    },
    {
      "head": "_2house_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _mark_ saying 1011",
        "stop timer _2house_",
        "log 1012 step 1"
      ]
    },
    {
      "head": "_messy_ task:",
      "do": [
        "killed 1 _guard_ saying 1013"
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
        "when _qgclicked_ and not _dead_",
        "say 1016",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_payclean_ task:",
      "do": [
        "when _qgclicked_ and _dead_ and not _messy_",
        "say 1014",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_paymessy_ task:",
      "do": [
        "when _qgclicked_ and _dead_ and _messy_",
        "say 1015",
        "give pc _less_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        A contract has come in for a man in ___house_.",
        "<ce>        The client asks for a quiet job. One body, no",
        "<ce>        more. Do it clean and the fee is _gold_ gold.",
        "<ce>                Will you take it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        As you wish. The contract will keep."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The mark lives at _house_ in ___house_. He has",
        "<ce>        a bodyguard. The client paid for one death, not",
        "<ce>        two. Kill the guard and you'll be paid less.",
        "<ce>        Get past him if you can. You have =2house_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The mark has left ___house_. The client wants",
        "<ce>                    his money back."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Sithis is pleased. So is the client."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The man at _house_ has hired a bodyguard. He's been jumping at shadows all month."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The man at _house_ sold up and left for Hammerfell. Lucky man."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They found the man from _house_ dead at his own table. Not a mark on him, they say."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The client has asked for you again."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        A contract left open is a debt to Sithis."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood wants me to kill a man at",
        " _house_ in ___house_. He has a bodyguard. The",
        " client wants only one death, so I'll be paid",
        " less if I kill the guard. I have =2house_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The mark slumps. Nobody else needs to know",
        "<ce>                      until morning."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " The mark is dead. I should report to the Dark",
        " Brotherhood."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The bodyguard is dead. The client won't like",
        "<ce>                        that."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        Clean work. The full fee, as promised."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        Two bodies. The client paid for one. You'll be",
        "<ce>                 paid for what was asked."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        The mark is still breathing."
      ]
    }
  ]
};
