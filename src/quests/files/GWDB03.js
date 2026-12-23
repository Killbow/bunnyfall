// Translated from src/quests/guildwork/GWDB03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWDB03",
  "title": "Two Letters",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWDB03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house1_": {
      "place": "remote house1"
    },
    "_house2_": {
      "place": "remote house4"
    },
    "_limit_": {
      "clock": "20.00:00 0 flag 1 range 0 1"
    },
    "_warned_": {
      "clock": "4.00:00 0 flag 1 range 0 1"
    },
    "_first_": {
      "foe": "is Rogue"
    },
    "_second_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _limit_",
        "reveal _house1_",
        "reveal _house2_",
        "log 1010 step 0",
        "place foe _first_ at _house1_",
        "place foe _second_ at _house2_"
      ]
    },
    {
      "head": "_limit_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_firstdead_ task:",
      "do": [
        "killed 1 _first_"
      ]
    },
    {
      "head": "_seconddead_ task:",
      "do": [
        "killed 1 _second_"
      ]
    },
    {
      "head": "_onedown_ task:",
      "do": [
        "when _firstdead_ or _seconddead_",
        "say 1011",
        "log 1012 step 1",
        "start timer _warned_"
      ]
    },
    {
      "head": "_warned_ task:",
      "do": [
        "say 1015",
        "end quest"
      ]
    },
    {
      "head": "_both_ task:",
      "do": [
        "when _firstdead_ and _seconddead_",
        "say 1013",
        "stop timer _warned_",
        "stop timer _limit_",
        "log 1014 step 2"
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
        "when _qgclicked_ and not _both_",
        "say 1016",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _both_",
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
        "<ce>        Two partners cheated a client of ours. He wants",
        "<ce>        them both dead, and he wants them to die before",
        "<ce>        either can warn the other. The fee is _gold_",
        "<ce>                  gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Two is too many for you? Very well."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        One lives at _house1_ in ___house1_. The other",
        "<ce>        is at _house2_ in ___house2_. Once the first",
        "<ce>        dies, the second will hear of it within days",
        "<ce>        and run. Kill the first, then move fast.",
        "<ce>               You have =limit_ days in all."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        One of them got away. The client is very",
        "<ce>                     unhappy."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Both of them, in time. The client has paid:",
        "<ce>                    _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Those two partners who ran the shipping business. Nobody trusts them anymore."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "One of the shipping partners was found dead. The other one vanished the same week."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Both shipping partners dead within days of each other. Bad luck, or bad business."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Two letters, both delivered. The client is",
        "<ce>                      satisfied."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Half a contract is no contract."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Dark Brotherhood wants two partners dead. One",
        " is at _house1_ in ___house1_, the other at _house2_",
        " in ___house2_. Once one dies, the other will run",
        " within a few days. I have =limit_ days in all."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        One partner down. Word will travel. Move fast."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " One partner is dead. The other will hear of it",
        " soon and run. I need to get to the other house",
        " quickly."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        That's both. The contract is done."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " Both partners are dead. I should report to the",
        " Dark Brotherhood."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        Word reached the other partner. He's gone."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        Both of them. Then come back."
      ]
    }
  ]
};
