// Translated from src/quests/guildwork/GWMG04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG04",
  "title": "The Stolen Grimoire",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG04.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_grimoire_": {
      "item": "book"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lab_": {
      "place": "remote dungeon9"
    },
    "_2lab_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_linger_": {
      "clock": "00:01 00:02"
    },
    "_thief_": {
      "foe": "is Sorcerer"
    },
    "_summoned_": {
      "foe": "is Flesh_atronach"
    },
    "_guard_": {
      "foe": "is Imp"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2lab_",
        "reveal _lab_",
        "log 1010 step 0",
        "give item _grimoire_ to _thief_",
        "place foe _thief_ at _lab_",
        "place foe _guard_ at _lab_"
      ]
    },
    {
      "head": "_2lab_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _thief_ saying 1011",
        "stop timer _2lab_",
        "log 1012 step 1",
        "start timer _linger_"
      ]
    },
    {
      "head": "_linger_ task:",
      "do": [
        "say 1013",
        "create foe _summoned_ every 1 minutes 1 times with 100% success"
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
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "toting _grimoire_ and _qgiver_ clicked",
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
        "<ce>        A former member walked out of our vault with",
        "<ce>        a grimoire he had no right to touch. It's full",
        "<ce>        of summoning work, and he means to use it. I'll",
        "<ce>         pay _gold_ gold to get it back. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then pray he reads slowly."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He's holed up in __lab_, in ____lab_, working",
        "<ce>        through the book page by page. Every day you",
        "<ce>        wait, he'll have more things guarding him. Kill",
        "<ce>        him and bring the grimoire back. Don't read it.",
        "<ce>                   You have =2lab_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He finished the book. Something came through",
        "<ce>        in __lab_ and took him with it. The grimoire's",
        "<ce>                    lost. A bad day."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        You didn't read it? Good. It goes back in the",
        "<ce>        vault, under a heavier lock. Here's your _gold_",
        "<ce>                         gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Lights in __lab_ at night. Blue ones. Nobody lives out there.",
        "<--->",
        "The Mages Guild lost a book. They won't say what kind."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Something tore __lab_ apart from the inside. The Mages Guild isn't talking."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mages Guild got its book back. The thief won't be needing it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The grimoire is locked away. You did well."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Somewhere out there, something is loose because",
        "<ce>                       of that book."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A former member stole a grimoire from the Mages",
        " Guild of ___qgiver_. He's in __lab_, in",
        " ____lab_. I need to kill him and bring the book",
        " back. I have =2lab_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The sorcerer falls across his own circle. The",
        "<ce>         grimoire slides out of his hands, still open."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " The thief is dead. I have the grimoire. I should",
        " take it back to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The air in the room thickens. Something he",
        "<ce>                 called is still here."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        We need that grimoire. Go get it."
      ]
    }
  ]
};
