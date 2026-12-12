// Translated from vendor/fortsofdaggerfall/FODMBL01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMBL01",
  "title": "Silence the Ballistas",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMBL01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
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
      "head": "_silenced_ task:",
      "do": [
        "fort ballistas silenced at _fort_",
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
        "when _qgclicked_ and _silenced_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _silenced_",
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
        "<ce>Our column marches past __fort_ in",
        "<ce>____fort_ within days, and the brigands",
        "<ce>there have mounted ballistas on its",
        "<ce>towers. One bolt from those things goes",
        "<ce>clean through a man and the man behind",
        "<ce>him. I want them silent before we are in",
        "<ce>range. Will you see to it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then the column will bleed for it. Off",
        "<ce>with you, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Kill the crews, or turn one engine on",
        "<ce>another if you are clever. I care only",
        "<ce>that they stop shooting. __fort_ is",
        "<ce>marked on your map, and the column",
        "<ce>marches in =deadline_ days, with you or",
        "<ce>without you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The column marched past __fort_ under",
        "<ce>ballista fire. I have letters to write",
        "<ce>to widows now, %pcn. Do not expect work",
        "<ce>from me soon."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Not one bolt as we passed __fort_. The",
        "<ce>men were sure they were done for. Well",
        "<ce>done, %pcn. Here is your pay."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>They say the Marshal wants the engines at",
        "<ce>__fort_ silenced before the",
        "<ce>army passes."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>The army marched past __fort_",
        "<ce>and not one bolt was loosed."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants the tower",
        " ballistas of __fort_ in ____fort_",
        " silenced within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The ballistas of __fort_ are",
        " silent. I must tell the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The last ballista of __fort_",
        "<ce>falls silent. The Marshal will want to hear",
        "<ce>of it."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The engines at __fort_ are still",
        "<ce>shooting, %pcn. Silence them, then we",
        "<ce>will talk."
      ]
    }
  ]
};
