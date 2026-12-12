// Translated from vendor/fortsofdaggerfall/FODCOR01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODCOR01",
  "title": "Orders for the City Fort",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODCOR01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_orders_": {
      "item": "letter used 1010"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodCityFort"
    },
    "_thugs_": {
      "foe": "is 3 Thief"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "get item _orders_ saying 1015",
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0",
        "create foe _thugs_ every 120 minutes 2 times with 30% success"
      ]
    },
    {
      "head": "_delivered_ task:",
      "do": [
        "toting _orders_ to fort noble at _fort_",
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
        "when _qgclicked_ and _delivered_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _delivered_",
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
        "<ce>The city is raising men for __fort_. Its",
        "<ce>lord must have these orders before the",
        "<ce>levy marches, and I will not trust them",
        "<ce>to some common messenger who would lose",
        "<ce>them in a tavern. Will you carry them?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I will send one of my own people."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Here are the orders, sealed. Put them in",
        "<ce>the lord's own hands at __fort_",
        "<ce>within =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The orders never arrived, %pcn. The levy",
        "<ce>marched without them, and I have been",
        "<ce>made to look a fool."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The fort's lord has my orders and the",
        "<ce>levy is on its way. Your fee, as",
        "<ce>promised."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I must carry sealed orders",
        " to the lord of __fort_ in",
        " ____fort_ within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The orders are delivered.",
        " Back for my fee."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>You are handed sealed orders for",
        "<ce>the fort's lord."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The lord reads the orders. \"Good. We will",
        "<ce>make room for the new men.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The lord of __fort_ still",
        "<ce>waits for my orders, %pcn."
      ]
    }
  ]
};
