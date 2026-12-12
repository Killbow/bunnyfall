// Translated from vendor/fortsofdaggerfall/FODMSP01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMSP01",
  "title": "The Spy in the Palace",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMSP01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_deadline_": {
      "clock": "5.00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _deadline_",
        "log 1010 step 0",
        {
          "raw": "fort spy among guards of _questgiver_"
        }
      ]
    },
    {
      "head": "_unmasked_ task:",
      "do": [
        {
          "raw": "fort spy unmasked"
        },
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_wrong_ task:",
      "do": [
        {
          "raw": "fort spy wrongly accused"
        },
        "stop timer _deadline_",
        "change repute with _questgiver_ by -3",
        "end quest"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _qgclicked_ and _unmasked_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _unmasked_",
        "say 1030",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "change repute with _questgiver_ by -2",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>One of my own guards is selling our",
        "<ce>secrets to a rival court. Which one, I",
        "<ce>cannot say, and it is eating at me. Talk",
        "<ce>to them, %pcn. Question them, and when",
        "<ce>you are sure, accuse him. Only be sure.",
        "<ce>Will you help me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I must go on suspecting all of",
        "<ce>them. Go."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>The guards here, in this palace.",
        "<ce>Question them; a liar slips sooner or",
        "<ce>later. But accuse the wrong man and you",
        "<ce>shame us both."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>You accused an honest man, %pcn, and",
        "<ce>while we were busy with him, the spy",
        "<ce>slipped away."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The spy is dead. I will sleep tonight",
        "<ce>for the first time in weeks. Thank you,",
        "<ce>%pcn."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " A rival court's agent hides",
        " among the palace guards here.",
        " I must question them and accuse",
        " the right one."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The spy is dead. I must tell",
        " the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The spy falls. The Marshal will want to",
        "<ce>know."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The spy is still among my guards,",
        "<ce>%pcn."
      ]
    }
  ]
};
