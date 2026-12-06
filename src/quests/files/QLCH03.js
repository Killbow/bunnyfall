// Translated from src/systems/questlines/quests/QLCH03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLCH03",
  "title": "What the Key Opens",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLCH03.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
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
      },
      {
        "id": "decide",
        "text": "Decide the Weir Key's fate: keep it, or let the Order of the Hour seal it away",
        "open": {
          "task": "_met_"
        },
        "done": {
          "any": [
            {
              "task": "_keepway_"
            },
            {
              "task": "_sealway_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "key",
        "text": "The Guild gives a house one Weir Key. Keep it, or let the Order of the Hour seal it away?",
        "choices": [
          {
            "id": "keep",
            "text": "Keep it, for a key is meant to be turned",
            "sets": "_tokeep_"
          },
          {
            "id": "seal",
            "text": "Give it to the Order of the Hour to be sealed",
            "sets": "_toseal_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "keep",
        "text": "You kept the Weir Key for your house and took the Guild's fee. A house is given that key only once, and its road leads to the Spire's torn halls.",
        "on": {
          "task": "_keepway_"
        },
        "pay": "standard"
      },
      {
        "id": "seal",
        "text": "The Order of the Hour sealed the Weir Key away in Akatosh's keeping, and will remember who gave it.",
        "on": {
          "task": "_sealway_"
        },
        "pay": "greater",
        "standing": {
          "The_Order_of_the_Hour": 5
        },
        "named": {
          "name": "Hourkeeper's Linen Signet",
          "kind": "jewel",
          "base": "Ring"
        }
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel stopped waiting for your answer, and the Weir Key stayed in the Guild's vault.",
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
    "_courier_": {
      "clock": "01:00 03:00"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "place npc _ysolde_ at _hall_",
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
      "head": "_met_ task:",
      "do": [
        "clicked npc _ysolde_",
        "say 1013",
        "ask 1030 choices 1031 _tokeep_ 1032 _toseal_"
      ]
    },
    {
      "head": "variable _tokeep_",
      "do": []
    },
    {
      "head": "variable _toseal_",
      "do": []
    },
    {
      "head": "_keepway_ task:",
      "do": [
        "when _tokeep_",
        "say 1040",
        "outcome _keep_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_sealway_ task:",
      "do": [
        "when _toseal_",
        "say 1041",
        "outcome _seal_",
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
        "<ce>        Ysolde Marnhel has stopped waiting for your",
        "<ce>        answer. The key stays in the Guild's vault."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Ysolde counts out _gold_ gold: the Guild's fee",
        "<ce>         for a key brought up out of the deep places."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Ysolde Marnhel has written: the Order of the Hour",
        " has asked for the Weir Key, to seal it away. She",
        " says the key is mine to give or to keep, and",
        " wants my answer at _hall_ in __hall_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     Word travels. The Order of the Hour has heard",
        " what you took from the lieutenant, and a priest of",
        " Akatosh has sat in my hall for two days, asking",
        " for it politely.",
        "",
        "     The Order would seal the key away, where no",
        " coven and no Kyn will turn it again. Or you may",
        " keep it - you took it, and a key is meant to be",
        " turned. The choice is yours, not the Guild's and",
        " not the Order's. Come to _hall_ in __hall_.",
        "",
        "<ce>                              Ysolde Marnhel"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The Guild's courier, and behind the courier, a",
        "<ce>       priest in the gold of the Order of the Hour, who",
        "<ce>             watches you read and says nothing."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       Ysolde sets the key on the table between you.",
        "<ce>       Beside her a priest in the Order of the Hour's",
        "<ce>                gold watches it, and says nothing.",
        "<ce>",
        "<ce>       \"It opens the Weir Gate's road from this side,\"",
        "<ce>        Ysolde says. \"Not to the Spire - the Empire",
        "<ce>        sealed that - but to what tore away from it.",
        "<ce>        The torn halls, where the Kyn still hold what",
        "<ce>        was left of the Battlemages' school.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? There has been a priest of the Hour waiting in her hall for days.",
        "<--->",
        "The Master Conjurer has something in her vault the temple wants very badly.",
        "<--->",
        "They say Marnhel found one of the Battlespire's keys. They say a lot of things."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>       \"Mind - the Guild gives a Spire key to a house",
        "<ce>        once, %pcf. If one of your blood has taken one",
        "<ce>        from us before you, there is none for you now.",
        "<ce>        Well? Keep it, or let the Order seal it?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Keep it. A key is meant to be turned."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "Give it to the Order of the Hour, to be sealed away."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>       The priest of the Hour says nothing at all, and",
        "<ce>                          leaves.",
        "<ce>",
        "<ce>       \"Kept, then,\" Ysolde says. \"It goes to your",
        "<ce>        house - unless one of your blood took the",
        "<ce>        Guild's key before you. A house has it once.",
        "<ce>        Turn it when you are ready, and not before.",
        "<ce>        There is a man who knows what waits on the",
        "<ce>        other side better than I do. He will find you.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>       The priest of the Hour wraps the key in white",
        "<ce>       linen and gold thread, and bows to you - the deep",
        "<ce>       bow the Order keeps for its own.",
        "<ce>",
        "<ce>       \"Akatosh keeps what is given to him,\" the priest",
        "<ce>        says. \"The Order will remember who gave it.\""
      ]
    }
  ]
};
