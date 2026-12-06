// Translated from src/systems/questlines/quests/QLIG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIG01",
  "title": "A Stone in the Setting",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIG01.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "socket",
        "text": "Set a gem in a socket",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_set_"
        }
      },
      {
        "id": "report",
        "text": "Tell _smith_ at _shop_ in __shop_ which stone you set",
        "open": {
          "task": "_told_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_shop_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You set a stone in your gear, and _smith_ paid for the lesson learned.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_smith_ found someone else to teach.",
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
    "_note_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_smith_": {
      "person": "group Armorer local anyInfo 1014"
    },
    "_shop_": {
      "place": "local armory"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _smith_ at _shop_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _note_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_set_ task:",
      "do": [
        "ql act gem-socketed 1"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _set_",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _smith_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _set_",
        "say 1016",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _set_",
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
        "<ce>          _smith_ has found someone else to teach."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"For the lesson. Next time, you pay me.\"",
        "<ce>          _smith_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _smith_, an armorer at _shop_ in __shop_,",
        " sent me a note. A good piece of gear can still be",
        " made into something better, and the armorer will",
        " pay me to learn how. I am to set a gem in a socket,",
        " any gem in any piece, then go to _shop_ to say so."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     Every weapon worth carrying has room in it for",
        " a stone - one socket, two, three on the big ones.",
        " Every piece of armor has one. Most fighters never",
        " fill them. Most fighters are fools.",
        "",
        "     Set a gem in a socket. It costs you nothing but",
        " the gem, and the gem's virtue goes into the steel.",
        " The mines give gems up, and so do the dead. Then",
        " come to _shop_ in __shop_ and tell me.",
        "",
        "<ce>                               _smith_, armorer"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _smith_ hears which stone you set, and where,",
        "<ce>          and grunts. \"Good. It will sit right.\"",
        "<ce>",
        "<ce>       \"A stone is not set forever, mind. The Reforge",
        "<ce>        at the Mages Guild can take one out whole, for",
        "<ce>        a price. It can do more than that, too - but",
        "<ce>        that is a lesson for another day.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The armorer at _shop_? Knows more about steel than anyone in __shop_.",
        "<--->",
        "_smith_? Sets gems in blades, they say. Swears it is worth it.",
        "<--->",
        "Looking for _smith_? Try _shop_. Follow the hammering."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have set a gem in a socket. _smith_ is waiting",
        " to hear of it at _shop_ in __shop_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>         \"No stone in the setting yet? Any gem will",
        "<ce>          do, in any socket. Come back when one is.\""
      ]
    }
  ]
};
