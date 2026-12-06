// Translated from src/systems/questlines/quests/QLBD05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLBD05",
  "title": "The Caged Broker",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLBD05.txt",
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
        "id": "embers",
        "text": "Tell Ysolde where the embers you carried out of the breaches should go",
        "open": {
          "task": "_met_"
        },
        "done": {
          "any": [
            {
              "task": "_guildway_"
            },
            {
              "task": "_orderway_"
            },
            {
              "task": "_brokerway_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "embers",
        "text": "Where should the embers you carried out of Dagon's doors go?",
        "choices": [
          {
            "id": "guild",
            "text": "To the Mages Guild, for study",
            "sets": "_toguild_"
          },
          {
            "id": "order",
            "text": "To the Order of the Hour, Akatosh's own",
            "sets": "_toorder_"
          },
          {
            "id": "broker",
            "text": "To the Sigil Broker, who pays best",
            "sets": "_tobroker_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "guild",
        "text": "The embers went to the Mages Guild for study, and Ysolde Marnhel will write how a door is shut for good.",
        "on": {
          "task": "_guildway_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 5
        },
        "named": {
          "name": "Ysolde's Ember-Rod",
          "kind": "weapon",
          "base": "Staff"
        }
      },
      {
        "id": "order",
        "text": "The embers went to the Order of the Hour, to lie quiet in the vaults of Akatosh's priests.",
        "on": {
          "task": "_orderway_"
        },
        "pay": "standard",
        "standing": {
          "The_Order_of_the_Hour": 5
        },
        "named": {
          "name": "Seal of the Hour",
          "kind": "jewel",
          "base": "Ring"
        }
      },
      {
        "id": "broker",
        "text": "The embers went to the Sigil Broker, who pays best. The Mages Guild will hear of it.",
        "on": {
          "task": "_brokerway_"
        },
        "pay": "greater",
        "standing": {
          "The_Mages_Guild": -2
        },
        "named": {
          "name": "Broker's Dusk-Wing Mantle",
          "kind": "armor",
          "base": "Left Pauldron"
        }
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel left _hall_ without her answer.",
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
        "ask 1030 choices 1031 _toguild_ 1032 _toorder_ 1033 _tobroker_"
      ]
    },
    {
      "head": "variable _toguild_",
      "do": []
    },
    {
      "head": "variable _toorder_",
      "do": []
    },
    {
      "head": "variable _tobroker_",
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
      "head": "_orderway_ task:",
      "do": [
        "when _toorder_",
        "say 1041",
        "outcome _order_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_brokerway_ task:",
      "do": [
        "when _tobroker_",
        "say 1042",
        "outcome _broker_",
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
        "<ce>        Ysolde Marnhel has left _hall_ without her",
        "<ce>          answer, and taken her question with her."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        A purse of _gold_ gold, for the doors you closed",
        "<ce>             and the fire you carried out of them."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Ysolde Marnhel has written again. She has learned",
        " why Dagon's Faithful keep the Sigil Broker caged",
        " at their circles, and she has a question for me",
        " about the embers I have carried out of the",
        " breaches. She is at _hall_ in __hall_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I have been asking about the Broker - the",
        " winged one the faithful cage beside their braziers,",
        " who sells Dagon's sigils for embers to anyone who",
        " frees her. I have my answer, and it is not a",
        " comfortable one.",
        "",
        "     I also have a question for you, about the",
        " embers. Come to _hall_ in __hall_.",
        "",
        "<ce>                              Ysolde Marnhel"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          The Guild's courier again, out of breath this",
        "<ce>         time. \"She says it will not keep,\" the courier",
        "<ce>                says, and hands you a letter."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"Every Dark Seducer flies on wings Dagon gave her",
        "<ce>        kind. The Broker is no different. And she repays",
        "<ce>        him by selling his sigils - his own mark, his",
        "<ce>        own fire - to the ones who close his doors. For",
        "<ce>        embers. For our embers.\"",
        "<ce>",
        "<ce>       \"That is why the faithful cage her. Not to keep",
        "<ce>        her from us - to keep her from selling him to",
        "<ce>        us. And Dagon lets them. I think he likes to",
        "<ce>        watch what she does when the bars open.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? She has been asking questions about the winged trader at the breaches.",
        "<--->",
        "The Master Conjurer is waiting for someone. She has been waiting a while.",
        "<--->",
        "They say Marnhel wants the embers from the breaches. So does everyone."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>       \"Now. The embers you carried out of his doors do",
        "<ce>        not cool and do not go out. Where should they",
        "<ce>        go, %pcf?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "To the Mages Guild, for study. You will know what to do with them."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "To the Order of the Hour. Let Akatosh's priests hold Dagon's fire."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "To the Broker. She pays best, and asks fewer questions."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>       Ysolde lets out a breath she seems to have been",
        "<ce>                holding since the first breach.",
        "<ce>",
        "<ce>       \"Then the Guild will study them, and I will write",
        "<ce>        another book, and this one will say how a door",
        "<ce>        is shut for good. Your name will be in it.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>       \"The Order of the Hour.\" Ysolde nods slowly.",
        "<ce>",
        "<ce>       \"Akatosh keeps his covenant with the Emperors'",
        "<ce>        blood, not with priests. But his priests know a",
        "<ce>        fire that should not burn when they see one.",
        "<ce>        Dagon's will sit very quietly in their vaults.",
        "<ce>        The Guild will grumble. Let it.\""
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                Ysolde is quiet for a long moment.",
        "<ce>",
        "<ce>       \"She will pay you well. She always does. And",
        "<ce>        every sigil she sells you is a little more of him",
        "<ce>        on our side of the door.\" She sets a purse on the",
        "<ce>        table all the same. \"For the doors. The Guild",
        "<ce>        will not hear the rest from me. But it will hear.\""
      ]
    }
  ]
};
