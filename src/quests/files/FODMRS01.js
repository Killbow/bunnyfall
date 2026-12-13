// Translated from vendor/fortsofdaggerfall/FODMRS01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMRS01",
  "title": "The Ransom",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMRS01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_purse_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_captive_": {
      "person": "face 1 group Resident1 male remote"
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
        "fort pay pc _purse_ notify 1015",
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "fort ransom _purse_ for _captive_ at _fort_"
      ]
    },
    {
      "head": "_freed_ task:",
      "do": [
        "fort captive _captive_ at _fort_ as soldier",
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
        "<ce>The brigands of __fort_ in ____fort_",
        "<ce>have one of my men, _captive_, and they",
        "<ce>want gold for him. It sticks in my",
        "<ce>throat to pay their kind, but I would",
        "<ce>rather pay than bury him. Take the",
        "<ce>ransom to their lord. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I will find another messenger."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Here is the purse. Walk in openly and",
        "<ce>they should hold their fire, then talk",
        "<ce>to their lord. If it comes to blades,",
        "<ce>get _captive_ out of his cage any way",
        "<ce>you can. =deadline_ days, %pcn."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>_captive_ is dead or sold on. You were",
        "<ce>too slow, %pcn, and now I must tell his",
        "<ce>family."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>_captive_ is on his way home, thin but",
        "<ce>alive. Thank you, %pcn. Take this."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal gave me a ransom",
        " for _captive_, held at __fort_",
        " in ____fort_. Pay their lord, or",
        " free him from his cage.",
        " =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " _captive_ is free. I must",
        " tell the Marshal."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>The Marshal hands you the ransom purse."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>_captive_ is still in their",
        "<ce>hands, %pcn."
      ]
    }
  ]
};
