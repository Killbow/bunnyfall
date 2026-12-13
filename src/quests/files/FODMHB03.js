// Translated from vendor/fortsofdaggerfall/FODMHB03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMHB03",
  "title": "Hunt the Beast",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMHB03.txt",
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
    "_beast_": {
      "foe": "is Sabretooth_tiger"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "fort nickname _beast_",
        "start timer _deadline_",
        "reveal _fort_",
        "log 1010 step 0",
        "place fort foe _beast_ at _fort_"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _beast_",
        "fort head of _beast_ to pc",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "toting head of _beast_ and _questgiver_ clicked",
        "stop timer _deadline_",
        "take head of _beast_",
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
        "<ce>A sabretooth tiger has made its lair in",
        "<ce>the ruins of __fort_ in ____fort_. It",
        "<ce>takes travellers off the road, and what",
        "<ce>it leaves of them is not pretty. The",
        "<ce>locals call it =beast_. Kill it and",
        "<ce>bring me its head, so I know it is done.",
        "<ce>Will you hunt it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then I hope you never meet it on the",
        "<ce>road."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>The lair at __fort_ is marked on your",
        "<ce>map. Bring me the head of =beast_ within",
        "<ce>=deadline_ days. And %pcn, mind its",
        "<ce>teeth."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>=beast_ still hunts that road, %pcn. I",
        "<ce>had to send the garrison after it in the",
        "<ce>end, and they paid for it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>%oth, look at the size of that. The road",
        "<ce>is safe again, %pcn. Here is your",
        "<ce>bounty, and well earned."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>They say a sabretooth tiger called",
        "<ce>=beast_ hunts from the ruins",
        "<ce>of __fort_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>The beast of __fort_ is dead,",
        "<ce>they say, and its head hangs in the",
        "<ce>Marshal's hall."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants a sabretooth tiger called",
        " =beast_ dead. It lairs in the",
        " ruins of __fort_ in ____fort_.",
        " I must bring its head within",
        " =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " =beast_ is dead and I have its",
        " head. Back to the Marshal."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Where is the head of =beast_, %pcn? I do",
        "<ce>not pay for stories."
      ]
    }
  ]
};
