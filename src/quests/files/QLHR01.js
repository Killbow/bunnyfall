// Translated from src/systems/questlines/quests/QLHR01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLHR01",
  "title": "Brass at Dusk",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLHR01.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Prior Anselm Vey of the Order of the Hour at _temple_ in __temple_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_temple_"
      }
    ],
    "success": "met",
    "outcomes": [
      {
        "id": "met",
        "text": "Prior Anselm Vey told you of the Hour beneath the Abyss Dungeons, and of its Orrery of Endings.",
        "on": {
          "task": "_met_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Prior Anselm Vey left _temple_ without you.",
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
      "person": "faction The_Order_of_the_Hour male anyInfo 1014"
    },
    "_temple_": {
      "place": "remote temple"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _prior_ Prior_Anselm_Vey",
        "place npc _prior_ at _temple_",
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
        "clicked npc _prior_",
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
        "<ce>          Prior Anselm Vey has left _temple_ without you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"For the road. May Akatosh keep your hours.\"",
        "<ce>        The Prior counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I took a letter from Prior Anselm Vey of the",
        " Order of the Hour, Akatosh's own. His",
        " priests feel a wound in time under the Bay, and",
        " the taverns talk of brass where there should be",
        " stone. He waits for me at _temple_ in __temple_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The Order of the Hour keeps Akatosh's time, and",
        " of late time does not keep. My priests wake at the",
        " same hour twice. A candle burns down at dusk and",
        " stands whole again at dawn. Somewhere under the",
        " Bay there is a wound in time, and it is bleeding.",
        "",
        "     The taverns knew it before we did. They say the",
        " air goes brass-colored at dusk, and that a bell",
        " rings where there is no bell. Brass, where there",
        " should be stone.",
        "",
        "     I am a guest of _temple_ in __temple_.",
        " Come, and I will tell you what the Order fears.",
        "",
        "<ce>                  Prior Anselm Vey of the Order of the Hour"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"You came. Sit. Forgive me if I ask you the",
        "<ce>          hour - I no longer trust the bells.\"",
        "<ce>",
        "<ce>         \"Some dungeons of the Bay are not what they",
        "<ce>          were. A seam has swallowed them - Hollows,",
        "<ce>          the taverns say, Abyss Dungeons - and at the",
        "<ce>          bottom of each is a door into a place that is",
        "<ce>          not a place. The Order calls it the Hour.\"",
        "<ce>",
        "<ce>         \"In its hall stands an orrery of six stones:",
        "<ce>          the Orrery of Endings. When you are ready to",
        "<ce>          hear what the stones are, I will send for you.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Prior Anselm Vey? A priest of Akatosh. He asks everyone the time.",
        "<--->",
        "The Prior is a guest at _temple_. He keeps a candle lit and watches it burn.",
        "<--->",
        "The Order of the Hour has sent someone. Something about bells, and brass."
      ]
    }
  ]
};
