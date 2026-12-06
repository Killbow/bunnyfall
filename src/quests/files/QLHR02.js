// Translated from src/systems/questlines/quests/QLHR02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLHR02",
  "title": "The Orrery of Endings",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLHR02.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Prior Anselm Vey at _temple_ in __temple_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_temple_"
      },
      {
        "id": "choose",
        "text": "Choose which power of the Bay you will tell what you find in the Hour",
        "open": {
          "task": "_met_"
        },
        "done": {
          "task": "_chosen_"
        }
      },
      {
        "id": "break",
        "text": "Break an Hour: go down through an Abyss Dungeon, past the Orrery of Endings, and break the Brass Remnant",
        "open": {
          "task": "_met_"
        },
        "done": {
          "task": "_broken_"
        }
      },
      {
        "id": "return",
        "text": "Return to Prior Anselm Vey at _temple_ in __temple_",
        "open": {
          "all": [
            {
              "task": "_chosen_"
            },
            {
              "task": "_broken_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_toldDaggerfall_"
            },
            {
              "task": "_toldSentinel_"
            },
            {
              "task": "_toldWayrest_"
            },
            {
              "task": "_toldOrsinium_"
            },
            {
              "task": "_toldUnderking_"
            },
            {
              "task": "_toldBlades_"
            }
          ]
        },
        "mark": "_temple_"
      }
    ],
    "branches": [
      {
        "id": "power",
        "text": "Which power will you tell what you find in the Hour?",
        "choices": [
          {
            "id": "daggerfall",
            "text": "Daggerfall's court",
            "sets": "_toDaggerfall_"
          },
          {
            "id": "sentinel",
            "text": "Sentinel's court",
            "sets": "_toSentinel_"
          },
          {
            "id": "wayrest",
            "text": "Wayrest's court",
            "sets": "_toWayrest_"
          },
          {
            "id": "another",
            "text": "Another power",
            "sets": "_another_"
          }
        ]
      },
      {
        "id": "another",
        "text": "Which other power will you tell?",
        "choices": [
          {
            "id": "orsinium",
            "text": "Orsinium's court",
            "sets": "_toOrsinium_"
          },
          {
            "id": "underking",
            "text": "The Underking",
            "sets": "_toUnderking_"
          },
          {
            "id": "blades",
            "text": "The Blades",
            "sets": "_toBlades_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "daggerfall",
        "text": "You told Daggerfall's court what stands in the Hour. Its herald paid for the account, and asked whether the lion's stone turns.",
        "on": {
          "task": "_toldDaggerfall_"
        },
        "pay": "standard",
        "standing": {
          "Court_of_Daggerfall": 5
        },
        "named": {
          "name": "Lysandus's Remembrance",
          "kind": "jewel",
          "base": "Amulet"
        }
      },
      {
        "id": "sentinel",
        "text": "You told Sentinel's court what stands in the Hour. Queen Akorithi's envoy will tell it as a prophecy of the sun.",
        "on": {
          "task": "_toldSentinel_"
        },
        "pay": "standard",
        "standing": {
          "Court_of_Sentinel": 5
        },
        "named": {
          "name": "Sunfall Scimitar",
          "kind": "weapon",
          "base": "Saber"
        }
      },
      {
        "id": "wayrest",
        "text": "You told Wayrest's court what stands in the Hour. King Eadwyre's steward sealed your account in the archive.",
        "on": {
          "task": "_toldWayrest_"
        },
        "pay": "standard",
        "standing": {
          "Court_of_Wayrest": 5
        },
        "named": {
          "name": "Eadwyre's Ward",
          "kind": "armor",
          "base": "Kite Shield"
        }
      },
      {
        "id": "orsinium",
        "text": "You told Orsinium's court what stands in the Hour. Gortwog's emissary stopped laughing at the stone with the tusk.",
        "on": {
          "task": "_toldOrsinium_"
        },
        "pay": "standard",
        "standing": {
          "Court_of_Orsinium": 5
        },
        "named": {
          "name": "Tusk of the Sixth Stone",
          "kind": "weapon",
          "base": "War Axe"
        }
      },
      {
        "id": "underking",
        "text": "You told the Underking's agents what stands in the Hour. They paid in old coin; the Order of the Hour will remember it.",
        "on": {
          "task": "_toldUnderking_"
        },
        "pay": "greater",
        "standing": {
          "The_Underking": 5,
          "The_Order_of_the_Hour": -2
        },
        "named": {
          "name": "Numidian Heartplate",
          "kind": "armor",
          "base": "Cuirass"
        }
      },
      {
        "id": "blades",
        "text": "You told the Blades what stands in the Hour. They paid poorly, and the Emperor will read your account.",
        "on": {
          "task": "_toldBlades_"
        },
        "pay": "lesser",
        "standing": {
          "The_Blades": 5,
          "The_Order_of_the_Hour": 3
        },
        "named": {
          "name": "Akaviri Oath",
          "kind": "weapon",
          "base": "Katana"
        }
      },
      {
        "id": "failed",
        "text": "Prior Anselm Vey left _temple_, and the Order sent another down to the Hour.",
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
    "_prior_": {
      "person": "faction The_Order_of_the_Hour male anyInfo 1016"
    },
    "_temple_": {
      "place": "remote temple"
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
        "ql name _prior_ Prior_Anselm_Vey",
        "place npc _prior_ at _temple_",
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
        "clicked npc _prior_",
        "say 1013",
        "say 1014",
        "ask 1015 choices 1030 _toDaggerfall_ 1031 _toSentinel_ 1032 _toWayrest_ 1033 _another_"
      ]
    },
    {
      "head": "_another_ task:",
      "do": [
        "ask 1035 choices 1036 _toOrsinium_ 1037 _toUnderking_ 1038 _toBlades_"
      ]
    },
    {
      "head": "variable _toDaggerfall_",
      "do": []
    },
    {
      "head": "variable _toSentinel_",
      "do": []
    },
    {
      "head": "variable _toWayrest_",
      "do": []
    },
    {
      "head": "variable _toOrsinium_",
      "do": []
    },
    {
      "head": "variable _toUnderking_",
      "do": []
    },
    {
      "head": "variable _toBlades_",
      "do": []
    },
    {
      "head": "_chosen_ task:",
      "do": [
        "when _toDaggerfall_ or _toSentinel_ or _toWayrest_ or _toOrsinium_ or _toUnderking_ or _toBlades_",
        "log 1020 step 1"
      ]
    },
    {
      "head": "_broken_ task:",
      "do": [
        "ql act hour-broken 1",
        "log 1021 step 2"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _prior_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _chosen_",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and _chosen_ and not _broken_",
        "say 1022",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_toldDaggerfall_ task:",
      "do": [
        "when _toDaggerfall_ and _broken_ and _qgclicked_",
        "say 1040",
        "outcome _daggerfall_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_toldSentinel_ task:",
      "do": [
        "when _toSentinel_ and _broken_ and _qgclicked_",
        "say 1041",
        "outcome _sentinel_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_toldWayrest_ task:",
      "do": [
        "when _toWayrest_ and _broken_ and _qgclicked_",
        "say 1042",
        "outcome _wayrest_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_toldOrsinium_ task:",
      "do": [
        "when _toOrsinium_ and _broken_ and _qgclicked_",
        "say 1043",
        "outcome _orsinium_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_toldUnderking_ task:",
      "do": [
        "when _toUnderking_ and _broken_ and _qgclicked_",
        "say 1044",
        "outcome _underking_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_toldBlades_ task:",
      "do": [
        "when _toBlades_ and _broken_ and _qgclicked_",
        "say 1045",
        "outcome _blades_",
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
        "<ce>          Prior Anselm Vey has left _temple_. The Order",
        "<ce>             will send another down to the Hour."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"The Hour is broken. It will mend, and break",
        "<ce>          again, as time does.\" The Prior counts",
        "<ce>              _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Prior Anselm Vey has written again. He waits for",
        " me at _temple_ in __temple_, to tell me what the",
        " six stones of the Orrery of Endings are, and to",
        " ask me a question he says he cannot answer."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I have gone on to _temple_ in __temple_,",
        " where the candles are worst. Come when you have",
        " rested. I would tell you what the six stones are",
        " before you stand among them, and ask you a",
        " question the Order cannot answer for you.",
        "",
        "<ce>                  Prior Anselm Vey of the Order of the Hour"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          A novice wearing Akatosh's hourglass finds you",
        "<ce>           and presses a letter into your hand. \"From",
        "<ce>          the Prior,\" the novice says. \"He says you are",
        "<ce>                late, and also early.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"Six stones stand in the Orrery's hall, and",
        "<ce>          each is carved with a power of the Bay:",
        "<ce>          Daggerfall's lion, Sentinel's sun, Wayrest's",
        "<ce>          ship, the tusk of Orsinium, the Underking's",
        "<ce>          crown of bone, the dragon of the Blades. Each",
        "<ce>          is an ending. Each is a way the Bay may be",
        "<ce>          claimed.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         \"You know of the Numidium - the Brass God that",
        "<ce>          Kagrenac raised for the Dwemer, that Tiber",
        "<ce>          Septim woke with the Mantella for its heart.",
        "<ce>          When such a thing walks, time does not bend.",
        "<ce>          It breaks. The old books call it a Dragon",
        "<ce>          Break, and say nothing of before or after,",
        "<ce>          because there is none.\"",
        "<ce>",
        "<ce>         \"So the Hour is no wound from the past. It is",
        "<ce>          the echo of a Break still to come. The Bay",
        "<ce>          will break, and the Hour is that moment,",
        "<ce>          reached too soon. What walks in it is the",
        "<ce>          Brass God's echo: the Brass Remnant.\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         \"Every power in the Bay will want to know what",
        "<ce>          stands in that hall. The Order will not choose",
        "<ce>          for you. Which of them will you tell what you",
        "<ce>          find there?\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "Prior Anselm Vey is at _temple_. He has not slept since the bells went wrong.",
        "<--->",
        "The Prior? He asks travelers which crown they serve, and does not say why.",
        "<--->",
        "A priest of Akatosh waits at _temple_ for someone to go down into the brass."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have told Prior Anselm Vey which power will hear",
        " what I find. Now I must reach the Hour: go down",
        " through an Abyss Dungeon, where the air goes brass",
        " at dusk, pass the Orrery of Endings, and break the",
        " Brass Remnant. Then I return to the Prior at",
        " _temple_ in __temple_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I have broken an Hour. The Brass Remnant fell, and",
        " the Hour mended behind it. Prior Anselm Vey waits",
        " at _temple_ in __temple_ to hear what I saw."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>         \"The Hour still stands. I can feel it from",
        "<ce>          here, like a step missed in the dark. Come",
        "<ce>          back to me when it is broken.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Daggerfall's court"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Sentinel's court"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "Wayrest's court"
      ]
    },
    {
      "id": 1033,
      "lines": [
        "Another power"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>              \"Another? Then name it.\""
      ]
    },
    {
      "id": 1036,
      "lines": [
        "Orsinium's court"
      ]
    },
    {
      "id": 1037,
      "lines": [
        "The Underking"
      ]
    },
    {
      "id": 1038,
      "lines": [
        "The Blades"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>         \"Daggerfall's court sent a herald with the lion",
        "<ce>          on his coat. He read your account twice, and",
        "<ce>          asked me whether the lion's stone turns. I",
        "<ce>          told him every stone turns. He paid anyway.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>         \"Queen Akorithi's envoy came in silk and left",
        "<ce>          in a hurry. Sentinel will tell your account as",
        "<ce>          a prophecy of the sun. Let it. A prophecy is",
        "<ce>          only a story that has not happened yet.\""
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>         \"King Eadwyre's steward wrote down every word",
        "<ce>          of your account and sealed it for the archive.",
        "<ce>          Wayrest keeps what it learns. There are worse",
        "<ce>          places for the truth to be kept.\""
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>         \"Gortwog's emissary laughed at the stone with",
        "<ce>          the tusk on it, and then he stopped laughing.",
        "<ce>          The orcs have been told for an age that they",
        "<ce>          have no future. You showed them one of six.\""
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>         \"A man with no shadow came for your account.",
        "<ce>          He paid in old coin, and asked one question:",
        "<ce>          whether the heart in the brass still burns. I",
        "<ce>          did not answer him. The Order will remember",
        "<ce>          that you did.\""
      ]
    },
    {
      "id": 1045,
      "lines": [
        "<ce>         \"A woman who did not give her name took your",
        "<ce>          account. The Emperor will read it before the",
        "<ce>          month is out. The Blades pay poorly and",
        "<ce>          remember well. So does the Order of the Hour.\""
      ]
    }
  ]
};
