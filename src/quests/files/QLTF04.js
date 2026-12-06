// Translated from src/systems/questlines/quests/QLTF04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLTF04",
  "title": "What the Thread Is Worth",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLTF04.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "meet",
        "text": "Tell Morwen of Glenmoril at __glenmoril_ what the spindle is worth",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_glenmoril_"
      },
      {
        "id": "guild",
        "text": "Sell the spindle to _mage_ of the Mages Guild at _hall_ in __hall_",
        "open": {
          "task": "_guildway_"
        },
        "done": {
          "task": "_sold_"
        },
        "mark": "_hall_"
      },
      {
        "id": "temple",
        "text": "Take the spindle to _priest_, a priest of Arkay, at _temple_ in __temple_",
        "open": {
          "task": "_templeway_"
        },
        "done": {
          "task": "_cut_"
        },
        "mark": "_temple_"
      }
    ],
    "branches": [
      {
        "id": "worth",
        "text": "What is the Bluff's spindle of starlit thread worth?",
        "choices": [
          {
            "id": "burned",
            "text": "Burn it in Hircine's fire",
            "sets": "_toburn_"
          },
          {
            "id": "guild",
            "text": "Sell it to the Mages Guild",
            "sets": "_toguild_"
          },
          {
            "id": "temple",
            "text": "Take it to the priests of Arkay",
            "sets": "_totemple_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "burned",
        "text": "You burned the covens' spindle in Hircine's fire, and the starlight went back where it came from. Glenmoril will not forget it.",
        "on": {
          "task": "_burnway_"
        },
        "pay": "lesser",
        "standing": {
          "The_Glenmoril_Witches": 10
        },
        "named": {
          "name": "Morwen's Hunt-Charm",
          "kind": "jewel",
          "base": "Amulet"
        }
      },
      {
        "id": "guild",
        "text": "You sold the covens' spindle to the Mages Guild, who paid well and will want to know how it was made.",
        "on": {
          "task": "_sold_"
        },
        "pay": "greater",
        "named": {
          "name": "Starglass Rod",
          "kind": "weapon",
          "base": "Staff"
        }
      },
      {
        "id": "temple",
        "text": "You took the covens' spindle to the priests of Arkay, and they cut its thread through.",
        "on": {
          "task": "_cut_"
        },
        "pay": "standard",
        "standing": {
          "The_Order_of_Arkay": 5
        },
        "named": {
          "name": "Thread-Cutter",
          "kind": "weapon",
          "base": "Dagger"
        }
      },
      {
        "id": "failed",
        "text": "Morwen of Glenmoril settled the spindle's fate without you.",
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
    "_spindle_": {
      "item": "trinket used 1043"
    },
    "_gold_": {
      "item": "gold range 300 to 600"
    },
    "_mage_": {
      "person": "faction The_Mages_Guild anyInfo 1039"
    },
    "_priest_": {
      "person": "faction The_Order_of_Arkay male anyInfo 1040"
    },
    "_glenmoril_": {
      "place": "permanent GlenmorilCoven"
    },
    "_hall_": {
      "place": "remote magery"
    },
    "_temple_": {
      "place": "remote templeArkay"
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
        "pc at _glenmoril_ set _atcoven_",
        "start timer _courier_"
      ]
    },
    {
      "head": "variable _atcoven_",
      "do": []
    },
    {
      "head": "_courier_ task:",
      "do": [
        "give pc _letter_ notify 1012",
        "reveal _glenmoril_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_arrived_ task:",
      "do": [
        "when _courier_ and _atcoven_",
        "start task _met_"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "say 1013",
        "ask 1030 choices 1031 _toburn_ 1032 _toguild_ 1033 _totemple_"
      ]
    },
    {
      "head": "variable _toburn_",
      "do": []
    },
    {
      "head": "variable _toguild_",
      "do": []
    },
    {
      "head": "variable _totemple_",
      "do": []
    },
    {
      "head": "_burnway_ task:",
      "do": [
        "when _toburn_",
        "say 1034",
        "outcome _burned_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_guildway_ task:",
      "do": [
        "when _toguild_",
        "place npc _mage_ at _hall_",
        "get item _spindle_ saying 1035",
        "log 1041 step 1"
      ]
    },
    {
      "head": "_templeway_ task:",
      "do": [
        "when _totemple_",
        "place npc _priest_ at _temple_",
        "get item _spindle_ saying 1036",
        "log 1042 step 1"
      ]
    },
    {
      "head": "_sold_ task:",
      "do": [
        "toting _spindle_ and _mage_ clicked",
        "say 1037",
        "outcome _guild_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_cut_ task:",
      "do": [
        "toting _spindle_ and _priest_ clicked",
        "say 1038",
        "outcome _temple_",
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
        "<ce>         Morwen of Glenmoril has settled the spindle's",
        "<ce>                 fate without you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         _gold_ gold, and the Bluff's spindle is out of",
        "<ce>                       your hands."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Morwen of Glenmoril has written. The covens' web",
        " is torn, and she means to settle what becomes of",
        " the Bluff's spindle. She wants my word on it at",
        " __glenmoril_ in ____glenmoril_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The covens have stopped singing. Your stars",
        " and the Bluff's spindle cost them their web, and",
        " the Sisters are hunting whoever did it. Let them",
        " hunt.",
        "",
        "     The spindle is still here, and it is still",
        " full of starlight. You won it. Come and tell me",
        " what it is worth.",
        "",
        "<ce>                   Morwen of Glenmoril"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The raven, one last time. It stays a moment on",
        "<ce>          your shoulder after you take the letter."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         Morwen is waiting by the coven's fire. She sets",
        "<ce>         the spindle on the stone between you. The thread",
        "<ce>              still glows where it crosses itself.",
        "<ce>",
        "<ce>         \"Three ways. Burn it in the Huntsman's fire,",
        "<ce>          here, and the light goes back where it came",
        "<ce>          from. Sell it to the Mages Guild, who will pay",
        "<ce>          well and want to know how it was made. Or take",
        "<ce>          it to the priests of Arkay, who cut what holds",
        "<ce>          a thing past its time.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                \"It is yours to say. Which?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Burn it in Hircine's fire"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "Sell it to the Mages Guild"
      ]
    },
    {
      "id": 1033,
      "lines": [
        "Take it to the priests of Arkay"
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>         Morwen drops the spindle into the coven's fire.",
        "<ce>         The thread burns white, and for a moment the",
        "<ce>         clearing is as bright as noon. Then it is only",
        "<ce>                         a fire.",
        "<ce>",
        "<ce>         \"The Huntsman has seen what you did,\" Morwen",
        "<ce>          says. \"Glenmoril will not forget it.\""
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>         \"The Guild, then.\" Morwen wraps the spindle in a",
        "<ce>          strip of hide and puts it in your hands. \"_mage_",
        "<ce>          will buy it at _hall_ in __hall_. Do not let them",
        "<ce>                  unwind it in the hall.\""
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce>         \"Arkay's, then.\" Morwen wraps the spindle in a",
        "<ce>          strip of hide and puts it in your hands. \"_priest_",
        "<ce>          keeps vigil at _temple_ in __temple_. Let him see",
        "<ce>                     what it holds.\""
      ]
    },
    {
      "id": 1037,
      "lines": [
        "<ce>         _mage_ turns the spindle over in both hands and",
        "<ce>          lets out a long breath. \"Starlight. Spun.\" The",
        "<ce>          Guild's purse is heavier than you expected."
      ]
    },
    {
      "id": 1038,
      "lines": [
        "<ce>         _priest_ draws a small knife and cuts the thread",
        "<ce>          through with one stroke. The light goes out of",
        "<ce>                       it slowly.",
        "<ce>",
        "<ce>         \"Arkay keeps the door between the living and the",
        "<ce>          dead,\" the priest says. \"Nothing should be tied",
        "<ce>          across it. Go with his blessing.\""
      ]
    },
    {
      "id": 1039,
      "lines": [
        "_mage_ of the Mages Guild? Says a Glenmoril witch has something the Guild should study.",
        "<--->",
        "The Guild's people are asking about starlight. Starlight! As if you could bottle it."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "_priest_ of the Order of Arkay? Keeps vigil at _temple_ every night of the Festival.",
        "<--->",
        "The priests of Arkay say the Witches' Festival is no festival at all."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "%qdt:",
        " I am to sell the Bluff's spindle to _mage_ of the",
        " Mages Guild, at _hall_ in __hall_."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "%qdt:",
        " I am to take the Bluff's spindle to _priest_, a",
        " priest of Arkay, at _temple_ in __temple_."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>         A spindle of black thread, wrapped in a strip of",
        "<ce>          hide. Where the thread crosses itself, it glows."
      ]
    }
  ]
};
