// Translated from vendor/fortsofdaggerfall/FODTRC01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODTRC01",
  "title": "The Captive Pilgrim",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODTRC01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_pilgrim_": {
      "person": "face 1 group Resident1 remote"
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
      "head": "_freed_ task:",
      "do": [
        "fort captive _pilgrim_ at _fort_ as prisoner",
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
        "<ce>A pilgrim of our temple,",
        "<ce>_pilgrim_, was taken on the",
        "<ce>road and is caged at __fort_ in",
        "<ce>____fort_. Free %g2, %pcn,",
        "<ce>and the gods will remember it. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then we will pray for %g2. It is all we",
        "<ce>can do."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__fort_ is on your map. Open",
        "<ce>the cage and _pilgrim_ will",
        "<ce>find the way home. Go within =deadline_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>_pilgrim_ was sold on before",
        "<ce>you came. Too late, %pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>_pilgrim_ is home and safe, and has not",
        "<ce>stopped talking about you. Bless you,",
        "<ce>%pcn. Take this."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The temple's pilgrim _pilgrim_",
        " is caged at __fort_ in ____fort_.",
        " Free %g2 within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " _pilgrim_ is free. Back to the",
        " temple."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>_pilgrim_ is still in that",
        "<ce>cage, %pcn."
      ]
    }
  ]
};
