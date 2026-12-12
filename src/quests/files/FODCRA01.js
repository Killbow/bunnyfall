// Translated from vendor/fortsofdaggerfall/FODCRA01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODCRA01",
  "title": "Raiders at the City Fort",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODCRA01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_fort_": {
      "place": "permanent FodCityFort"
    },
    "_raiders_": {
      "foe": "is 5 Barbarian"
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
        "killed 5 _raiders_",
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
        "<ce>Raiders have broken into __fort_, and",
        "<ce>the garrison cannot shift them.",
        "<ce>Shameful, really, but there it is. Go",
        "<ce>there and help the soldiers drive them",
        "<ce>out. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then the fort must hold on alone."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Go quickly. If they are not out of",
        "<ce>__fort_ in =deadline_ days, the fort",
        "<ce>is as good as lost."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The raiders still hold the yard of",
        "<ce>__fort_, %pcn. Too late."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>The fort is ours again. Take this, with",
        "<ce>the city's thanks, and I daresay the",
        "<ce>garrison's too."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " Raiders have broken into __fort_",
        " in ____fort_. I must help its soldiers",
        " drive them out within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The raiders are dead. Back for my reward."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The last raider falls. The soldiers cheer."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>The raiders still hold the yard of",
        "<ce>__fort_, %pcn."
      ]
    }
  ]
};
