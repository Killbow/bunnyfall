// Translated from src/systems/questlines/quests/QLOC03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLOC03",
  "title": "The Shed Skin",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLOC03.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the Sea Serpent, Sethrakul, when the harbor bells ring for it",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_slain_"
        }
      },
      {
        "id": "return",
        "text": "Bring word to Hamid al-Rasheen at _inn_ in __inn_",
        "open": {
          "task": "_slain_"
        },
        "done": {
          "task": "_home_"
        },
        "mark": "_inn_"
      }
    ],
    "branches": [
      {
        "id": "fate",
        "text": "What becomes of the Old Coil's blood and scale?",
        "choices": [
          {
            "id": "offering",
            "text": "Pour its blood into the sea, the sailors' offering to Satakal",
            "sets": "_toSea_"
          },
          {
            "id": "scale",
            "text": "Keep its scale",
            "sets": "_keepScale_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "offering",
        "text": "You gave the Old Coil's blood back to the sea, the sailors' offering to Satakal. Every port will hear whose offering it was.",
        "on": {
          "task": "_poured_"
        },
        "pay": "lesser",
        "standing": {
          "People_of_Sentinel": 5
        },
        "named": {
          "name": "Walkabout Charm",
          "kind": "jewel",
          "base": "Cloth Amulet"
        }
      },
      {
        "id": "scale",
        "text": "You kept a scale of the Old Coil's hide, and every port will know who slew it.",
        "on": {
          "task": "_kept_"
        },
        "pay": "greater",
        "named": {
          "name": "Sethrakul's Scale",
          "kind": "armor",
          "base": "Round Shield"
        }
      },
      {
        "id": "failed",
        "text": "The Old Coil went down for the season, and Hamid al-Rasheen sailed home to Sentinel.",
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
    "_hamid_": {
      "person": "faction People_of_Sentinel male anyInfo 1014"
    },
    "_inn_": {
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
        "ql name _hamid_ Hamid_al-Rasheen",
        "place npc _hamid_ at _inn_",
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
      "head": "_slain_ task:",
      "do": [
        "ql act serpent-slain 1",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _hamid_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _slain_",
        "say 1013",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_home_ task:",
      "do": [
        "when _slain_ and _qgclicked_",
        "say 1020",
        "ask 1030 choices 1031 _toSea_ 1032 _keepScale_"
      ]
    },
    {
      "head": "variable _toSea_",
      "do": []
    },
    {
      "head": "variable _keepScale_",
      "do": []
    },
    {
      "head": "_poured_ task:",
      "do": [
        "when _toSea_",
        "say 1033",
        "outcome _offering_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_kept_ task:",
      "do": [
        "when _keepScale_",
        "say 1034",
        "outcome _scale_",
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
        "<ce>          The Old Coil has gone down for the season, and",
        "<ce>            Hamid al-Rasheen has sailed home to Sentinel."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         Hamid counts _gold_ gold into your hand. \"For the",
        "<ce>             Old Coil. The lanes will sleep easier.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Hamid al-Rasheen has written: the harbor bells",
        " ring for the Old Coil now. When a great serpent is",
        " sighted, I am to sail out and slay it, and then",
        " find Hamid at _inn_ in __inn_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The bells. Every harbor from Sentinel to",
        " Wayrest. The harbormasters call it a great serpent",
        " and ring its waters on the charts. We know its name.",
        "",
        "     When the bells ring, sail out. Do not go alone if",
        " you can help it - it has sunk better ships than",
        " yours, and better than mine. When it is dead, find",
        " me at _inn_ in __inn_. There is one thing left to",
        " do, and the old sailors would want it done right.",
        "",
        "<ce>                              Hamid al-Rasheen"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          A sailor in a Sentinel cap catches you up and",
        "<ce>          hands you a letter. \"From the captain,\" he says.",
        "<ce>                 \"He says the bells are ringing.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"Is it dead? No? Then why are you here drinking",
        "<ce>          with me? Listen for the bells, captain, and sail.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Hamid al-Rasheen is at _inn_. He jumps every time a bell rings.",
        "<--->",
        "That Sentinel captain at _inn_ says he is waiting for someone to kill a god.",
        "<--->",
        "The Redguard sailor? He keeps a flask for something he calls the offering."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have slain Sethrakul, the Old Coil. Its blood is",
        " in a flask, and one great scale from its hide is",
        " mine. Hamid al-Rasheen waits at _inn_ in __inn_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>         Hamid al-Rasheen stands when he sees you, and for",
        "<ce>                  a long moment says nothing.",
        "<ce>",
        "<ce>         \"So it is done. The skin that would not lie still",
        "<ce>          lies still.\" He looks at the flask of black blood",
        "<ce>          and the great scale you carried from the fight.",
        "<ce>",
        "<ce>         \"The old sailors would pour its blood into the sea",
        "<ce>          - a shed skin given back to the World-Skin, an",
        "<ce>          offering to Satakal. Or keep the scale. A god's",
        "<ce>          hide will buy a captain a name in every port.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                  \"Which will it be, captain?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Pour the blood into the sea for Satakal"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "Keep the scale"
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>         Hamid takes the flask in both hands. \"At Sentinel,",
        "<ce>          then, at the harbor mouth, where my grandmother",
        "<ce>          poured hers. Satakal will have his skin back.\"",
        "<ce>",
        "<ce>         \"The sailors will hear of this in every port, and",
        "<ce>          they will remember whose offering it was.\""
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>         \"Keep it, then. A god's hide in a captain's sea",
        "<ce>          chest.\" Hamid laughs, and then he does not.",
        "<ce>",
        "<ce>         \"Wear it where the sailors can see it. Let them",
        "<ce>          know the Old Coil was slain, and by whom.\""
      ]
    }
  ]
};
