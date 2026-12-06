// Translated from src/systems/questlines/quests/QLOC01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLOC01",
  "title": "The Sailors’ Tale",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLOC01.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Hamid al-Rasheen, a Sentinel packet captain, at _inn_ in __inn_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_inn_"
      }
    ],
    "success": "met",
    "outcomes": [
      {
        "id": "met",
        "text": "Hamid al-Rasheen told you the sailors' tale of Satakal the World-Skin, and of Sethrakul, the skin that still swims.",
        "on": {
          "task": "_met_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Hamid al-Rasheen's packet sailed without you.",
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
      "person": "faction People_of_Sentinel male anyInfo 1015"
    },
    "_inn_": {
      "place": "remote tavern"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _hamid_ Hamid_al-Rasheen",
        "place npc _hamid_ at _inn_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _letter_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "clicked npc _hamid_",
        "say 1013",
        "say 1014",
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
        "<ce>        Hamid al-Rasheen's packet has sailed, and _inn_",
        "<ce>               has let his room to someone else."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"For listening to an old sailor.\" Hamid presses",
        "<ce>                   _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A letter came from Hamid al-Rasheen, master of a",
        " Sentinel packet. He has a sailors' tale to tell",
        " me, and something to ask. He is lodging at _inn_",
        " in __inn_ while his packet is careened."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     They say in the harbors that you are not afraid",
        " of deep water. Good. I have sailed the packet lanes",
        " between Sentinel and every port of the Bay for",
        " thirty years, and this last year the harbor bells",
        " have rung for something that is not a storm.",
        "",
        "     I am lodging at _inn_ in __inn_ while my packet",
        " is careened. Buy me a drink and I will tell you a",
        " sailors' tale. You will not believe it. Nor did I.",
        "",
        "<ce>               Hamid al-Rasheen, master of a Sentinel packet"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"Sit, sit. You have the look of someone who has",
        "<ce>          stood on a deck. Let me tell it as my grandmother",
        "<ce>          told it to me, on the quay at Sentinel.\"",
        "<ce>",
        "<ce>         \"Before anything, there was Satakal, the World-",
        "<ce>          Skin. He is everything, and he eats himself, and",
        "<ce>          each time he sheds his skin a world ends and the",
        "<ce>          next begins. Tall Papa taught the spirits to leap",
        "<ce>          from skin to skin - the Walkabout - or they would",
        "<ce>          have ended with the old ones.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         \"Now. A skin that is shed should lie still. But",
        "<ce>          the sailors of the packet lanes say not every one",
        "<ce>          does. They say one slid into the sea when the last",
        "<ce>          world ended, and it swims there still, and it",
        "<ce>          remembers being a god. Sethrakul, they call it.",
        "<ce>          The Old Coil.\"",
        "<ce>",
        "<ce>         \"I have heard the bells ring for it. I would see",
        "<ce>          it once before I believe it. Keep your eyes on",
        "<ce>          the water for me, captain, and I will send word.\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "Hamid al-Rasheen? A Sentinel captain. He'll tell you of a sea serpent for a drink.",
        "<--->",
        "The Redguard at _inn_? He talks of Satakal and shed skins. Superstitious lot, sailors.",
        "<--->",
        "Hamid's packet is laid up. He's waiting for someone not afraid of deep water."
      ]
    }
  ]
};
