// Translated from src/systems/questlines/quests/QLBD03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLBD03",
  "title": "Breaking the Rite",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLBD03.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "rite",
        "text": "At a Dagon's Breach's omen, slay the faithful's Summoner before the door opens",
        "done": {
          "act": "rite-broken",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Meet Ysolde Marnhel at _hall_ in __hall_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_hall_"
      }
    ],
    "success": "broken",
    "outcomes": [
      {
        "id": "broken",
        "text": "You broke the faithful's rite before the breach opened, and Ysolde Marnhel paid for it.",
        "on": {
          "task": "_met_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel stopped waiting for word of a broken rite.",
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
      "item": "gold range 300 to 600"
    },
    "_ysolde_": {
      "person": "faction The_Mages_Guild female anyInfo 1014"
    },
    "_hall_": {
      "place": "remote magery"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_courier_": {
      "clock": "01:00 03:00"
    },
    "_meet_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_broken_ task:",
      "do": [
        "ql act rite-broken 1",
        "say 1020",
        "stop timer _wait_",
        "start timer _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "place npc _ysolde_ at _hall_",
        "give pc _letter_ notify 1012",
        "log 1015 step 1",
        "start timer _meet_"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "clicked npc _ysolde_",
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
        "<ce>        Ysolde Marnhel has stopped waiting for word of",
        "<ce>                       a broken rite."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"One rite broken. There will be others, and you",
        "<ce>         will break those too.\" Ysolde presses _gold_",
        "<ce>                   gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Ysolde Marnhel has read the rite-book. The next",
        " time a breach's omen burns over the Bay, I am to",
        " find the ring of Dagon's Faithful beneath it and",
        " cut down their Summoner before the door opens.",
        " When the rite is broken, she will send for me."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The Guild's watchers saw the fire of a broken",
        " rite cling to someone at the last breach. I knew",
        " it would be you.",
        "",
        "     Come to _hall_ in __hall_. What the book",
        " taught me, the rite you broke has proved, and",
        " there is more to do.",
        "",
        "<ce>                              Ysolde Marnhel"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          A courier in the Guild's gray falls into step",
        "<ce>        beside you. \"The Master Conjurer heard what you",
        "<ce>          did at the breach,\" the courier says, and is",
        "<ce>                   gone before you can answer."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"So. The ring broke, and the door opened weak, as",
        "<ce>        the book said it would. You felt the fire cling",
        "<ce>        to you after? That is the broken rite. It does",
        "<ce>        not forgive the faithful, and it pays the ones",
        "<ce>        who broke it.\"",
        "<ce>",
        "<ce>       \"But the faithful only widen the wound. Dagon",
        "<ce>        presses on the door from his side, and it comes",
        "<ce>        whatever we do. So next we do not weaken a door.",
        "<ce>        Next, we close one.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? The conjurer who wrote the book on the breaches.",
        "<--->",
        "They say the Master Conjurer reads a book no one else may touch.",
        "<--->",
        "Marnhel sends couriers out every time the sky over the Bay goes red."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I broke the rite of Dagon's Faithful before the",
        " breach could open. Ysolde Marnhel has sent for me:",
        " she is at _hall_ in __hall_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        The Summoner falls, and the chant falls with",
        "<ce>        him. The braziers gutter. Whatever was coming",
        "<ce>          through will come through weaker now."
      ]
    }
  ]
};
