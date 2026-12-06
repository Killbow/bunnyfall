// Translated from src/systems/questlines/quests/QLCH02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLCH02",
  "title": "The Lieutenant",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLCH02.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "find",
        "text": "Find the coven's hold in __lair_",
        "done": {
          "any": [
            {
              "task": "_atlair_"
            },
            {
              "task": "_slain_"
            }
          ]
        },
        "mark": "_lair_"
      },
      {
        "id": "slay",
        "text": "Slay the coven lieutenant, =lieutenant_",
        "done": {
          "task": "_slain_"
        }
      },
      {
        "id": "key",
        "text": "Take the Weir Key, wrapped in coven-cloth, from the lieutenant's body",
        "open": {
          "task": "_slain_"
        },
        "done": {
          "task": "_haskey_"
        }
      },
      {
        "id": "bring",
        "text": "Bring the Weir Key to Ysolde Marnhel at _hall_ in __hall_",
        "open": {
          "task": "_haskey_"
        },
        "done": {
          "task": "_handed_"
        },
        "mark": "_hall_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=lieutenant_ is dead, and the covens' Weir Key lies in Ysolde Marnhel's keeping until its fate is decided.",
        "on": {
          "task": "_handed_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Weir Key went deeper into the covens' keeping, and Ysolde Marnhel stopped waiting.",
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
    "_weirkey_": {
      "item": "talisman used 1017"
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
    "_lair_": {
      "place": "remote dungeon"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_lieutenant_": {
      "foe": "is Nightblade"
    },
    "_bound_": {
      "foe": "is Fire_daedra"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "place npc _ysolde_ at _hall_",
        "reveal _lair_",
        "log 1010 step 0",
        "give item _weirkey_ to _lieutenant_",
        "place foe _lieutenant_ at _lair_",
        "place foe _bound_ at _lair_",
        "pc at _lair_ set _atlair_ saying 1015",
        "have _weirkey_ set _haskey_",
        "start timer _wait_"
      ]
    },
    {
      "head": "variable _atlair_",
      "do": []
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _lieutenant_ saying 1013"
      ]
    },
    {
      "head": "_haskey_ task:",
      "do": [
        "say 1016",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_handed_ task:",
      "do": [
        "toting _weirkey_ and _ysolde_ clicked",
        "say 1020",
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
        "<ce>         The key has gone deeper into the covens'",
        "<ce>       keeping. Ysolde Marnhel has stopped waiting."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"For the lieutenant,\" Ysolde says, and pays",
        "<ce>                     you _gold_ gold."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Ysolde Marnhel's scouts have found one of the",
        " covens' lieutenants, =lieutenant_, in __lair_,",
        " with a Weir Key in the coven's keeping. I am to",
        " kill the lieutenant, take the key, and bring it",
        " to her at _hall_ in __hall_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " =lieutenant_ is dead, and the Weir Key is mine,",
        " still wrapped in coven-cloth. Ysolde Marnhel is",
        " waiting for it at _hall_ in __hall_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         =lieutenant_, lieutenant of the covens, is",
        "<ce>        dead. Somewhere on the body is what the covens",
        "<ce>          sent their best down here to keep."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? She has been asking about a coven that keeps something in the deep places.",
        "<--->",
        "The Master Conjurer's scouts came back from the deep places white as chalk.",
        "<--->",
        "They say Marnhel is hunting one of the fire-cultists by name."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         Gold light, somewhere far below, and the smell",
        "<ce>        of a forge that has never been cold. The coven",
        "<ce>                       is here."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>       Wrapped in coven-cloth and tied with red cord: a",
        "<ce>       key of gold leaf, a blue stone set in its bow. A",
        "<ce>       Weir Key - one of the Battlespire's portal keys,",
        "<ce>       surrendered in 3E 398 and hoarded by the covens",
        "<ce>                       ever since."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>       Inside the coven-cloth: a key of gold leaf with a",
        "<ce>       blue stone in its bow, cold in a way gold never",
        "<ce>       is. One of the Battlespire's portal keys."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       Ysolde unwraps the coven-cloth with two fingers,",
        "<ce>       as if it might bite. The key lies in it, gold leaf",
        "<ce>       and blue stone, and for a long moment neither of",
        "<ce>                       you speaks.",
        "<ce>",
        "<ce>       \"One of the Spire's,\" she says at last. \"I will",
        "<ce>        keep it safe until we decide what it is for.",
        "<ce>        That decision is not mine alone.\""
      ]
    }
  ]
};
