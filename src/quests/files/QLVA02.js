// Translated from src/systems/questlines/quests/QLVA02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLVA02",
  "title": "Penance of the Court",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLVA02.txt",
  "cast": {
    "_letter_": {
      "item": "letter used 1011"
    },
    "_lair_": {
      "place": "remote dungeon"
    },
    "_wait_": {
      "clock": "10.00:00 0 flag 1 range 0 1"
    },
    "_hunter_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "_letter_ used do _readletter_",
        "give pc _letter_ notify 1020",
        "place foe _hunter_ at _lair_",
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
        "killed 1 _hunter_",
        "say 1012",
        "vamp penance",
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
        "<ce>          The witch hunter has left ___lair_, with",
        "<ce>          everything they know. The Court is not pleased."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          The Court's debt is paid in the hunter's blood."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Court of %vam gave me penance: a",
        " witch hunter, =hunter_, has learned",
        " too much of our kind and hides in",
        " ___lair_. Silence them, and the",
        " Blood Hunt is over."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     You have been careless, and the living have",
        " noticed. One of them, a witch hunter, has",
        " followed your trail to our door and now waits in",
        " ___lair_ with what they know.",
        "",
        "     Silence them. Do it, and the Court forgets",
        " what you have done. Fail, and the hunt goes on.",
        "",
        "<ce>                  The Court of %vam"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The witch hunter is dead, and what they knew",
        "<ce>         dies with them. The Court will hear of it."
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
