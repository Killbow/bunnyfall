// Translated from src/systems/questlines/quests/QLWR04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLWR04",
  "title": "The Battlemage’s Account",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLWR04.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "meet",
        "text": "Hear Corvane Tull's account at _tavern_ in __tavern_",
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
        "text": "Tell Corvane what to tell the Empire of the Secretary who surrendered the keys",
        "open": {
          "task": "_met_"
        },
        "done": {
          "any": [
            {
              "task": "_truthway_"
            },
            {
              "task": "_mercyway_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "account",
        "text": "What should Corvane tell the Empire of the Secretary who surrendered the Spire's keys?",
        "choices": [
          {
            "id": "truth",
            "text": "The truth: the keys were given, and why",
            "sets": "_totruth_"
          },
          {
            "id": "mercy",
            "text": "The mercy asked of him: let the keys have been taken",
            "sets": "_tomercy_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "truth",
        "text": "Corvane wrote the whole truth of 3E 398 for the Empire, and dated the page today at last.",
        "on": {
          "task": "_truthway_"
        },
        "pay": "standard",
        "standing": {
          "The_Knights_of_the_Dragon": 5
        },
        "named": {
          "name": "Oathkeeper's Dragon Helm",
          "kind": "armor",
          "base": "Helm"
        }
      },
      {
        "id": "mercy",
        "text": "Corvane granted the old Secretary his mercy, and gave you his Battlemage's blade as his last gift.",
        "on": {
          "task": "_mercyway_"
        },
        "pay": "greater",
        "named": {
          "name": "Corvane's Spire-Blade",
          "kind": "weapon",
          "base": "Longsword"
        }
      },
      {
        "id": "failed",
        "text": "Corvane Tull left _tavern_ with his account unwritten.",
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
      "head": "_met_ task:",
      "do": [
        "clicked npc _corvane_",
        "say 1013",
        "ask 1030 choices 1031 _totruth_ 1032 _tomercy_"
      ]
    },
    {
      "head": "variable _totruth_",
      "do": []
    },
    {
      "head": "variable _tomercy_",
      "do": []
    },
    {
      "head": "_truthway_ task:",
      "do": [
        "when _totruth_",
        "say 1040",
        "outcome _truth_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_mercyway_ task:",
      "do": [
        "when _tomercy_",
        "say 1041",
        "outcome _mercy_",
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
        "<ce>       Corvane Tull has left _tavern_, his account still",
        "<ce>          unwritten. No one saw which way he went."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"For the halls you took back,\" Corvane says, and",
        "<ce>       counts out _gold_ gold. \"For all of us who are",
        "<ce>                     not here to say it.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Corvane Tull has been called to give the Empire",
        " his account of 3E 398, and of the Imperial",
        " Secretary who surrendered the Spire's portal keys.",
        " He wants my counsel before he writes it. He is at",
        " _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The Elder Council has heard what we have been",
        " doing in the torn halls, and it wants an account of",
        " 3E 398 from the last of the last class. All of it -",
        " the Secretary who surrendered the portal keys, too.",
        "",
        "     I know why the keys were given up. I have known",
        " since the Spire fell. I need you to hear it before",
        " I write it down. _tavern_, in __tavern_.",
        "",
        "<ce>                       Corvane Tull, Battlemage"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>       The boy again, and this time he waits while you",
        "<ce>       read. \"He asked me to say please,\" the boy says.",
        "<ce>                 \"He has never said please.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"The Secretary gave up the keys to buy the last",
        "<ce>        class's lives. The legions had my classmates in",
        "<ce>        the long gallery with the doors burning, and the",
        "<ce>        keys were the price. They took the keys, and",
        "<ce>        killed them anyway.\"",
        "<ce>",
        "<ce>       \"I lived because I was in Daggerfall on an errand.",
        "<ce>        One apprentice drove the legions out at the end.",
        "<ce>        It was not me.\" He looks at the page in front of",
        "<ce>        him. It is dated 3E 398."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The Battlemage? Some knights came asking for him. He would not see them.",
        "<--->",
        "Corvane Tull has a letter on his table with an Imperial seal. He reads it every night.",
        "<--->",
        "They say the Elder Council wants to know what happened at the Battlespire. They say the Battlemage knows."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>       \"The Secretary is an old man now. The letter on",
        "<ce>        the table is his, and it asks for mercy: that my",
        "<ce>        account say the keys were taken, not given. The",
        "<ce>        Knights of the Dragon will read whatever I write.",
        "<ce>        What do I tell the Empire, %pcf?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "The truth. The keys were given, and why."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "The mercy he asks for. Let the keys have been taken."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>             Corvane nods slowly, and dips his pen.",
        "<ce>",
        "<ce>       \"The truth, then. All of it, and his reasons with",
        "<ce>        it. The Empire can judge the rest.\" He writes for",
        "<ce>        a long time. When he looks up, the page is dated",
        "<ce>        today, and not 3E 398."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>       Corvane closes his eyes. \"Taken, not given. He has",
        "<ce>        paid enough for those keys.\" He writes a short",
        "<ce>        page, and seals it.",
        "<ce>",
        "<ce>       Then he unbuckles the sword at his side, a",
        "<ce>       Battlemage's blade with a blue stone in its hilt,",
        "<ce>       and lays it in front of you. \"My last gift. I",
        "<ce>        have no more use for it. You still do.\""
      ]
    }
  ]
};
