// Translated from vendor/fortsofdaggerfall/FODGWB01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODGWB01",
  "title": "Break the Warband",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODGWB01.txt",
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
        "log 1010 step 0"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "fort lord slain at _fort_",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "toting fort head for _fort_ and _questgiver_ clicked",
        "stop timer _deadline_",
        "take fort head for _fort_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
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
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _success_",
        "say 1030",
        "clear _qgclicked_ _notyet_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>A warband holds __fort_ in ____fort_,",
        "<ce>and the merchants who use that road have",
        "<ce>paid the guild good money to see it",
        "<ce>broken. Kill their lord and bring back",
        "<ce>his head. Will you take the contract?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then we'll find someone else. We always",
        "<ce>do."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is on your map. His head within",
        "<ce>=deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The contract on __fort_ lapsed, %pcn.",
        "<ce>The guild is not pleased, and neither",
        "<ce>are the merchants."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The lord of __fort_ is dead and",
        "<ce>the road is open. The guild pays its debts.",
        "<ce>Take this."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>The Fighters Guild has a contract on the",
        "<ce>brigands of __fort_."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I must kill the lord of __fort_",
        " in ____fort_ and bring back his",
        " head within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The lord of __fort_ is dead.",
        " His head goes back with me."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The lord of __fort_ is dead.",
        "<ce>Take his head back as proof."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>No head, no pay, %pcn. Show me the lord",
        "<ce>of __fort_ and we will talk."
      ]
    }
  ]
};
