// Translated from src/systems/questlines/quests/QLIF02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIF02",
  "title": "A Constellation of Your Own",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIF02.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "stars",
        "text": "Take three more stars on the Firmament",
        "done": {
          "task": "_stars_"
        }
      },
      {
        "id": "reading",
        "text": "Have _seer_ read them at _temple_ in __temple_",
        "open": {
          "task": "_stars_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_temple_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You drew a constellation of your own, and _seer_ gave the sky back to you.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Astrologer's Star",
          "kind": "jewel",
          "base": "Amulet"
        }
      },
      {
        "id": "failed",
        "text": "_seer_ put your chart away, half drawn.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Questlines"
  },
  "cast": {
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_seer_": {
      "person": "group Spellcaster local anyInfo 1014"
    },
    "_temple_": {
      "place": "local temple"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _seer_ at _temple_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_stars_ task:",
      "do": [
        "ql act star-taken 3",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _seer_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _stars_",
        "say 1012",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _stars_",
        "say 1013",
        "give pc _gold_",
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
        "<ce>        _seer_ has put your chart away, half drawn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"A purse for the one who wrote it. Go on.\"",
        "<ce>          _seer_ sets _gold_ gold upon your chart."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The astrologer who read my first star has sent",
        " me on to _seer_, who reads the sky at _temple_",
        " in __temple_: one star is a beginning, and three",
        " are a shape. I am to take three more stars on the",
        " Firmament, then go to _temple_ for a reading."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have taken three more stars on the Firmament.",
        " _seer_ is waiting to read them at _temple_ in",
        " __temple_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        \"One star is a point. Three are a shape. Take",
        "<ce>         three more, and then come back to be read.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _seer_ joins your stars with a stroke of the",
        "<ce>          pen, and turns the chart for you to see.",
        "<ce>",
        "<ce>       \"A constellation. Small, but yours. The Warrior,",
        "<ce>        the Mage and the Thief keep their charges, and",
        "<ce>        the Serpent wanders where it likes and answers",
        "<ce>        to none of them. Which you follow is your own",
        "<ce>        affair now. The sky is yours to write.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The astrologer at _temple_? Says someone in __temple_ is drawing new stars. Rubbish.",
        "<--->",
        "_seer_ reads the Firmament for anyone. Says it is changing. It is not.",
        "<--->",
        "Looking for _seer_? Try _temple_, on a clear night. Look up."
      ]
    }
  ]
};
