// Translated from src/systems/questlines/quests/QLIA01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIA01",
  "title": "First Blood",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIA01.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "win",
        "text": "Win a bout in the Arena in Daggerfall (the Herald at the Arena's gate opens the Ladder)",
        "open": {
          "task": "_word_"
        },
        "done": {
          "task": "_won_"
        }
      }
    ],
    "success": "won",
    "outcomes": [
      {
        "id": "won",
        "text": "You drew first blood on the Arena's sand, and the Herald paid the first purse.",
        "on": {
          "task": "_won_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Herald's call went out to other blood.",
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
    "_sheet_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 200 to 400"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start task _word_"
      ]
    },
    {
      "head": "_word_ task:",
      "do": [
        "get item _sheet_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "ql act arena-won 1",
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
        "<ce>          The Herald's call has gone out to other blood."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         The Herald presses the first purse into your hand:",
        "<ce>                         _gold_ gold."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I took a broadsheet of the Arena's Herald: new",
        " blood wanted on the sand of the Arena in Daggerfall.",
        " Win a bout there - the Herald at the Arena's gate",
        " opens the Ladder - and the first purse is mine."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        NEW BLOOD WANTED",
        "",
        "     The Herald of the Arena of Daggerfall calls",
        " every arm in the Iliac Bay to the sand! No name?",
        " No matter. Names are made here.",
        "",
        "     Come to the Arena's gate, in the heart of the",
        " city of Daggerfall. Ask the Herald for a place on",
        " the Ladder. Win your first bout, and the Herald",
        " pays the first purse, in advance of glory.",
        "",
        "<ce>                Nobody dies on the Arena's sand.",
        "<ce>                   Somebody always bleeds.",
        "<ce>",
        "<ce>              The Herald of the Arena of Daggerfall"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         As the crowd's roar dies, the Herald of the Arena",
        "<ce>                  finds you at the gate.",
        "<ce>",
        "<ce>         \"First blood, and yours! The crowd will not know",
        "<ce>          your name yet, but I do. Here is the purse I",
        "<ce>          promised. Come back for the next one.\""
      ]
    }
  ]
};
