// Translated from vendor/fortsofdaggerfall/FODMDF01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMDF01",
  "title": "Defend the Fort",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMDF01.txt",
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
    "_raiders_": {
      "foe": "is 6 Barbarian"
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
        "log 1010 step 0",
        "place fort foe _raiders_ at _fort_"
      ]
    },
    {
      "head": "_held_ task:",
      "do": [
        "killed 6 _raiders_",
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
        "when _qgclicked_ and _held_",
        "stop timer _deadline_",
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _held_",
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
        "<ce>A rider came in from __fort_ in",
        "<ce>____fort_ this morning, more dead than",
        "<ce>alive. A band of brigands is at its",
        "<ce>walls, and the garrison cannot hold on",
        "<ce>its own. Ride there and help them. Will",
        "<ce>you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I will send whoever I can spare,",
        "<ce>and hope it is enough."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Go now. __fort_ is marked on",
        "<ce>your map. If you are not there within =deadline_",
        "<ce>days, there will be nothing left to save."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>__fort_ fell, %pcn. Every man of its",
        "<ce>garrison is dead. You came too late."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>__fort_ still flies our banner, and that",
        "<ce>is your doing. Take this, with my",
        "<ce>thanks."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " A band of brigands is attacking __fort_",
        " in ____fort_. I must help its",
        " garrison within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The attack on __fort_ is broken.",
        " Back to the Marshal."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The last of the attackers falls.",
        "<ce>__fort_ holds."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>__fort_ is still under attack, %pcn! Why",
        "<ce>are you standing here?"
      ]
    }
  ]
};
