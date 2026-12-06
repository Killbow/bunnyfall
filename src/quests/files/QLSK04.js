// Translated from src/systems/questlines/quests/QLSK04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLSK04",
  "title": "What the Lodestone Answers",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLSK04.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "meet",
        "text": "Hear what Imrah Bel-Tavir read in the lodestone, at _tavern_ in __tavern_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "counsel",
        "text": "Tell Imrah who should hear what the Sky-Ketch follows",
        "open": {
          "task": "_met_"
        },
        "done": {
          "any": [
            {
              "task": "_guildway_"
            },
            {
              "task": "_silenceway_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "lodestone",
        "text": "Who should hear that the Sky-Ketch's lodestone answers the Brass God?",
        "choices": [
          {
            "id": "guild",
            "text": "The Mages Guild: write to Ysolde Marnhel",
            "sets": "_toguild_"
          },
          {
            "id": "silence",
            "text": "No one: burn the chart",
            "sets": "_tosilence_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "guild",
        "text": "Imrah wrote to Ysolde Marnhel of the Mages Guild, and hung a Rourken tuning-charm about your neck.",
        "on": {
          "task": "_guildway_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 5
        },
        "named": {
          "name": "Bel-Tavir's Tuning-Charm",
          "kind": "jewel",
          "base": "Amulet"
        }
      },
      {
        "id": "silence",
        "text": "Imrah burned her chart of the Ketch's course, and gave you the steersman's own hammer.",
        "on": {
          "task": "_silenceway_"
        },
        "pay": "greater",
        "named": {
          "name": "The Steersman's Hammer",
          "kind": "weapon",
          "base": "Warhammer"
        }
      },
      {
        "id": "failed",
        "text": "Imrah Bel-Tavir went home to Sentinel, her question unanswered.",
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
    "_imrah_": {
      "person": "faction The_Mages_Guild female anyInfo 1014"
    },
    "_tavern_": {
      "place": "remote tavern"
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
        "ql name _imrah_ Imrah_Bel-Tavir",
        "place npc _imrah_ at _tavern_",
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
        "clicked npc _imrah_",
        "say 1013",
        "ask 1030 choices 1031 _toguild_ 1032 _tosilence_"
      ]
    },
    {
      "head": "variable _toguild_",
      "do": []
    },
    {
      "head": "variable _tosilence_",
      "do": []
    },
    {
      "head": "_guildway_ task:",
      "do": [
        "when _toguild_",
        "say 1040",
        "outcome _guild_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_silenceway_ task:",
      "do": [
        "when _tosilence_",
        "say 1041",
        "outcome _silence_",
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
        "<ce>         Imrah Bel-Tavir has gone back to Sentinel",
        "<ce>                     without an answer."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"For the last of it,\" Imrah says, and counts",
        "<ce>       out _gold_ gold. \"And for climbing the chain I",
        "<ce>                       never could.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Imrah Bel-Tavir has read the Sky-Ketch's",
        " lodestone and knows what it follows. She wants my",
        " advice on who to tell. She is at _tavern_ in",
        " __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I know what brought the ship to Daggerfall,",
        " and I wish I did not. Come to _tavern_ in",
        " __tavern_. Come straight to me.",
        "",
        "<ce>                Imrah Bel-Tavir, Antiquarian"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The porter won't meet your eye. \"She burned",
        "<ce>          three letters before this one,\" he says."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"The lodestone is tuned to Dwemer brass, a",
        "<ce>        great deal of it, the way a compass is tuned",
        "<ce>       to north. It pulled the ship once before, when",
        "<ce>       Tiber Septim's Brass God walked, and the Brass",
        "<ce>        God was broken before the ship could follow.",
        "<ce>             Now its pieces are pulling again.\"",
        "<ce>",
        "<ce>       She turns her chart toward you. Every line of",
        "<ce>       the ship's course bends toward one place under",
        "<ce>                          the Bay.",
        "<ce>",
        "<ce>         \"The Numidium. Its pieces are down there,",
        "<ce>           something is waking them, and the ship",
        "<ce>                         follows.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The antiquarian? She has stopped drawing the sky. Now she draws the Bay.",
        "<--->",
        "Imrah Bel-Tavir won't say what she found. She looks like she hasn't slept in a week.",
        "<--->",
        "They say the brass ship is looking for something. They say it found it."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>        \"Every king on the Bay would go to war for a",
        "<ce>       piece of the Brass God, and some already have.",
        "<ce>        If I write this down, someone will read it.",
        "<ce>        The Mages Guild would want to know. So would",
        "<ce>         Ysolde Marnhel in Wayrest. Who do I tell,",
        "<ce>                           %pcf?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "The Mages Guild. Write to Ysolde Marnhel."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "No one. Burn the chart."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>         Imrah nods and picks up her pen. \"Ysolde,",
        "<ce>       then. She wrote the book on the Burning Doors.",
        "<ce>            She will know what to do with this.\"",
        "<ce>",
        "<ce>       She takes a small brass charm from around her",
        "<ce>        neck, a tuning-fork no longer than a finger,",
        "<ce>       and gives it to you. \"Rourken work. It hummed",
        "<ce>        in my hand the day the ship first came over",
        "<ce>                    the walls. Keep it.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>         Imrah holds the chart over the candle and",
        "<ce>                      watches it burn.",
        "<ce>",
        "<ce>         \"No one, then,\" she says. She lifts a war",
        "<ce>       hammer from under the table, its head cut with",
        "<ce>         the Tonal Guard's marks. \"A porter brought",
        "<ce>       this down from the anchor-lift and would take",
        "<ce>       no coin for it. I think the steersman carried",
        "<ce>                  it. You should have it.\""
      ]
    }
  ]
};
