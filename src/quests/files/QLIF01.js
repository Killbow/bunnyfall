// Translated from src/systems/questlines/quests/QLIF01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIF01",
  "title": "The First Star",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIF01.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "star",
        "text": "Take a star on the Firmament",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_star_"
        }
      },
      {
        "id": "reading",
        "text": "Have _seer_ read it at _temple_ in __temple_",
        "open": {
          "task": "_told_"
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
        "text": "You took your first star, and _seer_ drew it on your chart.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_seer_ put your chart away, still blank.",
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
    "_chart_": {
      "item": "letter used 1011"
    },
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
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _chart_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_star_ task:",
      "do": [
        "ql act star-taken 1"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _star_",
        "log 1015 step 1"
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
        "when _clicked_ and not _star_",
        "say 1016",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _star_",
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
        "<ce>        _seer_ has put your chart away, still blank."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"The stars pay those who read them. Here.\"",
        "<ce>          _seer_ sets _gold_ gold upon your chart."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _seer_, an astrologer who reads the sky at",
        " _temple_ in __temple_, sent me a chart with my",
        " name on it. My fortune is written on the",
        " Firmament, the astrologer says, and I can write",
        " the rest myself. I am to take a star of my own,",
        " then go to _temple_ to have it read."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I cast your chart last night. I did not like",
        " it. Half of it is blank.",
        "",
        "     That is no ill omen. It is an invitation. The",
        " sky is not fixed for such as you: every name you",
        " make for yourself in the realm earns you a star,",
        " and the stars you take become part of you.",
        "",
        "     Take one. Any one. Then come to _temple_ in",
        " __temple_, and I will read what you chose.",
        "",
        "<ce>                              _seer_, astrologer"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _seer_ hears which star you took, and draws",
        "<ce>          one bright point on your blank chart.",
        "<ce>",
        "<ce>       \"There. The first star is the hardest to take.",
        "<ce>        It tells the sky which way you mean to go.\"",
        "<ce>        The astrologer taps the empty half of the",
        "<ce>        chart. \"The rest of it is waiting for you.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The astrologer at _temple_? Reads the sky every night. Never sleeps.",
        "<--->",
        "_seer_ cast my chart once. Said I would marry well. I have not married at all.",
        "<--->",
        "Looking for _seer_? Try _temple_, on a clear night. Look up."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have taken my first star on the Firmament.",
        " _seer_ is waiting to read it at _temple_ in",
        " __temple_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        \"Your chart is still blank. Take a star -",
        "<ce>         when your renown has earned you one - and",
        "<ce>               then come back to me.\""
      ]
    }
  ]
};
