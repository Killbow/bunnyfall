// Translated from src/systems/questlines/quests/QLWR02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLWR02",
  "title": "The Torn Halls",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLWR02.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "halls",
        "text": "Take three Redoubts of an Elite Breach from the Kyn",
        "done": {
          "act": "redoubt-taken",
          "n": 3
        }
      },
      {
        "id": "meet",
        "text": "Tell Corvane Tull at _tavern_ in __tavern_",
        "open": {
          "task": "_taken_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_tavern_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "Three more of the Battlemages' torn halls were taken back from the Kyn who stayed Dagon's.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Corvane Tull left _tavern_, and no one saw which way he went.",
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
      "item": "gold range 500 to 900"
    },
    "_corvane_": {
      "person": "faction The_Mages_Guild male anyInfo 1014"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_meet_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _corvane_ Corvane_Tull",
        "place npc _corvane_ at _tavern_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_taken_ task:",
      "do": [
        "ql act redoubt-taken 3",
        "say 1020",
        "log 1016 step 1",
        "stop timer _wait_",
        "start timer _meet_"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _corvane_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _clicked_ and not _taken_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _taken_",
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
    },
    {
      "head": "_meet_ task:",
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
        "<ce>       Corvane Tull has left _tavern_. No one saw which",
        "<ce>                      way he went."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"For three halls taken back,\" Corvane says, and",
        "<ce>             counts _gold_ gold onto the table."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Corvane Tull is moving on - he keeps no room long -",
        " to _tavern_ in __tavern_. He wants more of the",
        " torn halls taken back: three Redoubts of an Elite",
        " Breach, from the Kyn who hold them for rank. He",
        " will wait for me there."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"Three.\" Corvane writes it down - the date at the",
        "<ce>        top of the page is 3E 398 - and underlines it.",
        "<ce>",
        "<ce>       \"Do you know what they were, those halls? Lecture",
        "<ce>        rooms. Practice yards. The long gallery where the",
        "<ce>        Armsmaster made us walk the span with our eyes",
        "<ce>        shut. When the links to Oblivion broke, they tore",
        "<ce>        away and fell back the road the legions came.\"",
        "<ce>",
        "<ce>       \"Imago Storm turned on his Prince, after. The Kyn",
        "<ce>        in those halls are the ones who did not.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The Battlemage? Still in the corner, still writing. He counts something every night.",
        "<--->",
        "Corvane Tull asked the landlord what year it was. Then he wrote down the wrong one.",
        "<--->",
        "They say the Battlemage goes somewhere at night that is not in the Bay at all."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>       \"Three Redoubts, %pcf. I have counted every hall",
        "<ce>        of that place every night since the Spire fell.",
        "<ce>        I can wait for three more.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I have taken three Redoubts in the torn halls.",
        " Corvane Tull is waiting to hear of it at _tavern_",
        " in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       The third Redoubt is taken. For a moment the torn",
        "<ce>       hall is quiet, the way a school is quiet after the",
        "<ce>                last lesson of the day."
      ]
    }
  ]
};
