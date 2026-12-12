// Translated from vendor/fortsofdaggerfall/FODTUD01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODTUD01",
  "title": "Cleanse the Dead",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODTUD01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodLairFort"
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
        "fort restock at _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_clear_ task:",
      "do": [
        "fort cleared at _fort_",
        "say 1020",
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
        "when _qgclicked_ and _clear_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _clear_",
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
        "<ce>The dead walk in __fort_ in ____fort_.",
        "<ce>Our priests will not go near the place,",
        "<ce>and I cannot blame them. Put the dead",
        "<ce>back in their graves, %pcn. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then the evil there festers."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is on your map. Cleanse",
        "<ce>it within =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The dead still walk at __fort_,",
        "<ce>%pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The dead of __fort_ rest again. The gods",
        "<ce>thank you, %pcn, and so do I."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I must clear __fort_ in ____fort_",
        " of everything that lives there,",
        " within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " __fort_ is clear. I must report."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>Nothing hostile stirs in",
        "<ce>__fort_ any more."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>__fort_ is not yet clear,",
        "<ce>%pcn."
      ]
    }
  ]
};
