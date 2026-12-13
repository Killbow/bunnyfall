// Translated from vendor/fortsofdaggerfall/FODTCC01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODTCC01",
  "title": "Lift the Cache",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODTCC01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodLordFort"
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
      "head": "_lifted_ task:",
      "do": [
        "fort cache taken at _fort_",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_loud_ task:",
      "do": [
        "fort lord slain at _fort_",
        "say 1040",
        "change repute with _questgiver_ by -2",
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
        "when _qgclicked_ and _lifted_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _lifted_",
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
        "<ce>The lord of __fort_ in",
        "<ce>____fort_ keeps a hidden cache - a",
        "<ce>false wall, a niche behind the sconces, who",
        "<ce>knows. Empty it and leave him breathing; a",
        "<ce>dead mark brings the guard. Well?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Your loss. Somebody else will lift it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is on your map. Quiet",
        "<ce>hands, %pcn. =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>You were too slow, or too loud. The guild is",
        "<ce>disappointed."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Neat work, %pcn. The guild's cut",
        "<ce>is taken; here is yours."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Thieves Guild wants the",
        " hidden cache of __fort_ in",
        " ____fort_ emptied, with its lord",
        " left alive. =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The cache of __fort_ is empty.",
        " Back to the guild."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The cache is empty. Now out, quietly."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The cache at __fort_ is still",
        "<ce>full, %pcn."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>The lord of __fort_ is dead.",
        "<ce>The guild wanted quiet work."
      ]
    }
  ]
};
