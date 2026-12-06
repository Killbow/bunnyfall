// Translated from src/systems/questlines/quests/QLVA03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLVA03",
  "title": "The Court's Work",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLVA03.txt",
  "cast": {
    "_letter_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 300 to 700"
    },
    "_lair_": {
      "place": "remote dungeon"
    },
    "_wait_": {
      "clock": "10.00:00 0 flag 1 range 0 1"
    },
    "_rogue_": {
      "foe": "is Vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "_letter_ used do _readletter_",
        "give pc _letter_ notify 1020",
        "place foe _rogue_ at _lair_",
        "start timer _wait_"
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "reveal _lair_ readmap",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _rogue_",
        "say 1012",
        "give pc _gold_",
        "vamp courtwork",
        "end quest"
      ]
    },
    {
      "head": "_wait_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>          The rogue has slipped out of ___lair_. The",
        "<ce>          Court will find someone else."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          The Court of %vam sends _gold_ gold",
        "<ce>          for your work, and forgets a little."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Court of %vam has work for me: a",
        " rogue vampire of a rival bloodline,",
        " =rogue_, hides in ___lair_. The Court",
        " wants them destroyed."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     A rogue of another bloodline has crept into",
        " our land and feeds without leave. It hides in",
        " ___lair_. Destroy it, and the Court will",
        " remember who served it.",
        "",
        "<ce>                  The Court of %vam"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The rogue crumbles to ash. Word will reach",
        "<ce>         the Court before you do."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>         A pale child presses a sealed letter into",
        "<ce>         your hand, and is gone."
      ]
    }
  ]
};
