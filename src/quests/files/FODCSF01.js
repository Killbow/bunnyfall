// Translated from vendor/fortsofdaggerfall/FODCSF01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODCSF01",
  "title": "Supplies for the City Fort",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODCSF01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_warrant_": {
      "item": "letter used 1010"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodCityFort"
    },
    "_thugs_": {
      "foe": "is 2 Thief"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "get item _warrant_ saying 1015",
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0",
        "create foe _thugs_ every 120 minutes 1 times with 20% success"
      ]
    },
    {
      "head": "_delivered_ task:",
      "do": [
        "toting _warrant_ to fort noble at _fort_",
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
        "<ce>The garrison at __fort_ buys its bread",
        "<ce>and steel from us, and we have not seen",
        "<ce>a coin in months. Soldiers eat a great",
        "<ce>deal, you know. Carry this warrant to",
        "<ce>the fort's lord and the debt is settled.",
        "<ce>Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then the soldiers will go hungry, and so",
        "<ce>will I."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Here is the warrant. Put it in the",
        "<ce>lord's own hands at __fort_",
        "<ce>within =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The warrant never reached the fort,",
        "<ce>%pcn. I will not use you again."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The fort has paid at last, every coin of",
        "<ce>it. Here is your share, and thank you."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I must carry a merchant's warrant",
        " to the lord of __fort_ in",
        " ____fort_ within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The warrant is delivered.",
        " Back to the merchant for my share."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>You are handed a sealed warrant",
        "<ce>for the garrison's supplies."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The lord reads the warrant and sighs.",
        "<ce>\"Tell the merchants they will be paid.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The lord of __fort_ has not",
        "<ce>seen the warrant yet, %pcn."
      ]
    }
  ]
};
