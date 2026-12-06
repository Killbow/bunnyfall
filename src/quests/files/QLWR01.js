// Translated from src/systems/questlines/quests/QLWR01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLWR01",
  "title": "The Weir Gate",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLWR01.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "court",
        "text": "Turn a Weir Key, raise an Elite Breach and take its first Court",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "redoubt-taken",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Find Corvane Tull at _tavern_ in __tavern_",
        "open": {
          "task": "_taken_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_tavern_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You took the first Court of the torn halls, and met the last of the Battlespire's last class.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Corvane Tull left _tavern_, and no one saw which way he went.",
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
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_meet_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _corvane_ Corvane_Tull",
        "place npc _corvane_ at _tavern_",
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
      "head": "_taken_ task:",
      "do": [
        "ql act redoubt-taken 1",
        "say 1020",
        "log 1016 step 1",
        "stop timer _wait_",
        "start timer _meet_"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _corvane_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _clicked_ and not _taken_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _taken_",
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
    },
    {
      "head": "_meet_ task:",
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
        "<ce>       Corvane Tull has left _tavern_. No one saw which",
        "<ce>                      way he went."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       Corvane pushes a purse across the table: _gold_",
        "<ce>       gold, some of it in coin struck before the Spire",
        "<ce>              fell. \"For the first Court.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A letter from a stranger: Corvane Tull, who signs",
        " himself a Battlemage of the Battlespire's last",
        " class. He asks me to turn a Weir Key, raise an",
        " Elite Breach and take its first Court - and then",
        " to find him at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     You do not know me. In 3E 398 I was the youngest",
        " of the Battlespire's last class, and I was not",
        " there when it fell. Everyone I knew was. Ysolde",
        " Marnhel says you have a Weir Key, or can get one.",
        "",
        "     Turn it. Raise the breach and take its first",
        " Court. The halls on the other side are the ones I",
        " slept in. Then come and find me at _tavern_ in",
        " __tavern_. I keep a room there, for now. I never",
        " keep one long.",
        "",
        "<ce>                       Corvane Tull, Battlemage"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       Corvane Tull is younger than his letter, and older",
        "<ce>       than his years. Every paper in front of him is",
        "<ce>                     dated 3E 398.",
        "<ce>",
        "<ce>       \"You took the first Court. Were they still blue -",
        "<ce>        the banners in the Redoubts? They burned them at",
        "<ce>        the end, but some...\" He stops himself.",
        "<ce>",
        "<ce>       \"Jagar Tharn gave the Spire to Dagon. The halls",
        "<ce>        that tore away are still Dagon's. The Kyn fight",
        "<ce>        in them for rank, as if our school were their",
        "<ce>        proving ground. I mean to take it back.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The Battlemage? Sits in the corner and writes letters dated 3E 398.",
        "<--->",
        "Corvane Tull pays in old coin and never speaks above a whisper.",
        "<--->",
        "They say he was a student at the Battlespire. They say a lot of things."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>       \"The first Court,\" Corvane says, without looking",
        "<ce>        up from his papers. \"Turn the key. Raise the",
        "<ce>        breach. I will be here until you have.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I have taken the first Court of an Elite Breach.",
        " Corvane Tull is waiting to hear of it at _tavern_",
        " in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       The first Court is taken. On the Redoubt's wall,",
        "<ce>       under the Kyn's soot, a banner still shows one",
        "<ce>                corner of Battlemage blue."
      ]
    }
  ]
};
