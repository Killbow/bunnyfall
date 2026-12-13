// Translated from vendor/fortsofdaggerfall/FODMND01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMND01",
  "title": "The Noble's Daughter",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMND01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_daughter_": {
      "person": "group Noble female remote"
    },
    "_fort_": {
      "place": "permanent FodQuestFort"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_freed_ task:",
      "do": [
        "fort captive _daughter_ at _fort_ as lady",
        "log 1011 step 1"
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
        "when _qgclicked_ and _freed_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _freed_",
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
        "<ce>_daughter_, daughter of one of our noble",
        "<ce>houses, was taken on the road. Her",
        "<ce>mother has not stopped weeping since.",
        "<ce>The girl is held in a cage at __fort_ in",
        "<ce>____fort_. Get her out, %pcn, and her",
        "<ce>family's men will see her home. Will",
        "<ce>you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I pray someone braver comes along,",
        "<ce>and soon."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is marked on your map. Open her",
        "<ce>cage and her family's men will do the",
        "<ce>rest. Within =deadline_ days, %pcn. I",
        "<ce>would not like to think of her in there",
        "<ce>any longer than that."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>Too late, %pcn. Her family paid the",
        "<ce>ransom themselves, and it nearly ruined",
        "<ce>them."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>_daughter_ is home, safe and whole. The",
        "<ce>house is grateful, and so am I. Take",
        "<ce>this."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " _daughter_, a noble daughter,",
        " is caged at __fort_ in ____fort_.",
        " Free her within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " _daughter_ is free; her family's",
        " entourage will fetch her. Back to",
        " the Marshal."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>_daughter_ is still in that cage, %pcn.",
        "<ce>Every day counts."
      ]
    }
  ]
};
