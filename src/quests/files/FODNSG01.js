// Translated from vendor/fortsofdaggerfall/FODNSG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODNSG01",
  "title": "Supply the Garrison",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODNSG01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_dispatch_": {
      "item": "letter used 1010"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodTownFort"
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
        "get item _dispatch_ saying 1015",
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0",
        "create foe _thugs_ every 120 minutes 2 times with 30% success"
      ]
    },
    {
      "head": "_delivered_ task:",
      "do": [
        "toting _dispatch_ to fort noble at _fort_",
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
        "<ce>I need dispatches carried to the lord of",
        "<ce>__fort_ in ____fort_, and",
        "<ce>the road is not safe. You look as if you can",
        "<ce>handle yourself. Will you carry them?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I will find another courier."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Here they are, sealed. Put them in the",
        "<ce>noble's own hands at __fort_",
        "<ce>within =deadline_ days, and watch the road."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The dispatches never arrived,",
        "<ce>%pcn. Much good you were."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The noble of __fort_ has my dispatches.",
        "<ce>Good. Your fee."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I must carry sealed dispatches",
        " to the noble of __fort_ in",
        " ____fort_ within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The dispatches are delivered.",
        " Back for my fee."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>You are handed a bundle of sealed",
        "<ce>dispatches."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The noble breaks the seal and nods. \"Tell",
        "<ce>your master it is done.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The noble of __fort_ still",
        "<ce>waits for my dispatches, %pcn."
      ]
    }
  ]
};
