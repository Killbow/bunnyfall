// Translated from src/systems/questlines/quests/QLWR03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLWR03",
  "title": "A Warrior Duke",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLWR03.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "duke",
        "text": "Take a Valkynaz's Redoubt, which is every fifth Court of the torn halls",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "valkynaz-felled",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Tell Corvane Tull at _tavern_ in __tavern_",
        "open": {
          "task": "_felled_"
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
        "text": "A warrior duke of Dagon's council fell in the Battlemages' own halls. Corvane Tull called it a beginning.",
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
    "_letter_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 500 to 900"
    },
    "_corvane_": {
      "person": "faction The_Mages_Guild male anyInfo 1014"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_courier_": {
      "clock": "01:00 03:00"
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
        "start timer _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "give pc _letter_ notify 1012",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_felled_ task:",
      "do": [
        "ql act valkynaz-felled 1",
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
        "when _clicked_ and not _felled_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _felled_",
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
        "<ce>       \"For a duke of Dagon's council,\" Corvane says, and",
        "<ce>            pays you _gold_ gold without counting it."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Corvane Tull writes that every fifth Court of the",
        " torn halls is held by a Valkynaz - a warrior duke",
        " of Dagon's council. He asks me to take one of",
        " their Redoubts, and to bring him word at _tavern_",
        " in __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     Every fifth Court, the Kyn set a Valkynaz - a",
        " warrior duke of Dagon's own council, the rank Ruhn",
        " holds at the breaches. Ilthys holds the fifth Court",
        " of the Broken Galleries, where our upper halls",
        " fell. Deeper, there are others.",
        "",
        "     When I was a student the Galleries were where",
        " we ate. Take a Valkynaz's Redoubt from them. I will",
        " be at _tavern_ in __tavern_.",
        "",
        "<ce>                       Corvane Tull, Battlemage"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>       The same boy in the same oversized robe. \"From the",
        "<ce>       Battlemage,\" he says, and adds, unasked: \"He has",
        "<ce>                not slept since you left.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       Corvane hears all of it without a word. Then he",
        "<ce>                      puts down his pen.",
        "<ce>",
        "<ce>       \"A warrior duke of Dagon's council, felled in our",
        "<ce>        own halls.\" He almost smiles. \"In 3E 398 the",
        "<ce>        Spire's council died to the last master, and the",
        "<ce>        Kyn raised two of them to guard their Courts. Now",
        "<ce>        one of Dagon's dukes has died in the same halls.",
        "<ce>        It is not justice. It is a beginning.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The Battlemage? He has stopped writing. Now he just watches the door.",
        "<--->",
        "Corvane Tull bought every map of the Bay the bookseller had, then burned them.",
        "<--->",
        "They say the Battlemage was asking what a warrior duke of Oblivion looks like dead."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>       \"A Valkynaz, %pcf. Every fifth Court. I will know",
        "<ce>                when you have done it.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I have taken a Valkynaz's Redoubt in the torn",
        " halls. Corvane Tull is waiting to hear of it at",
        " _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       The Valkynaz falls, and the Court shakes with it,",
        "<ce>       as if the torn hall itself had been holding its",
        "<ce>                breath since 3E 398."
      ]
    }
  ]
};
