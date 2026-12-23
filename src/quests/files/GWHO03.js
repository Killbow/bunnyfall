// Translated from src/quests/guildwork/GWHO03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWHO03",
  "title": "The Stolen Relic",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWHO03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_relic_": {
      "item": "Holy_relic"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_shrine_": {
      "place": "remote dungeon4"
    },
    "_2shrine_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_leader_": {
      "foe": "is Sorcerer"
    },
    "_undead_": {
      "foe": "is 2 Zombie"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2shrine_",
        "reveal _shrine_",
        "log 1010 step 0",
        "give item _relic_ to _leader_",
        "place foe _leader_ at _shrine_",
        "place foe _undead_ at _shrine_"
      ]
    },
    {
      "head": "_2shrine_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_leaderdead_ task:",
      "do": [
        "killed 1 _leader_ saying 1011",
        "stop timer _2shrine_",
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
        "when _qgclicked_ and not _leaderdead_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "toting _relic_ and _qgiver_ clicked",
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
        "<ce>        A cult broke into our reliquary and took a holy",
        "<ce>        relic. They mean to use it in some foul rite.",
        "<ce>        We need it back before they do. The temple",
        "<ce>             will pay _gold_ gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then we'll pray someone braver comes along."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        They've taken it to __shrine_, in ____shrine_,",
        "<ce>        an old temple they've defiled. Their leader",
        "<ce>        carries the relic. Get it back from him. You",
        "<ce>                  have =2shrine_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The rite is done and the relic is ruined. May",
        "<ce>                the Divines forgive us."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        You found it, and it's whole. The Divines are",
        "<ce>         good. Here's _gold_ gold, with our blessing."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Chanting at night from __shrine_. Nobody's prayed there in a hundred years.",
        "<--->",
        "The temple lost a relic, they say. Thieves in robes."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Something terrible happened at __shrine_. The temple is holding a mourning service."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The temple got its relic back. The cultists at __shrine_ won't be chanting again."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The relic is back on the altar where it belongs."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        That relic was older than this temple."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A cult stole a relic from the temple in ___qgiver_",
        " and took it to __shrine_, in ____shrine_. Their",
        " leader carries it. I need to get it back. I have",
        " =2shrine_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The cult leader falls, and the relic tumbles",
        "<ce>                   from his robes."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have the relic. I should take it back to the",
        " temple in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The relic is still out there. Please hurry."
      ]
    }
  ]
};
