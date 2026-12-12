// Translated from vendor/fortsofdaggerfall/FODMNM01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMNM01",
  "title": "The Nervous Man",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMNM01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_village_": {
      "place": "remote village"
    },
    "_outlaw_": {
      "foe": "is Rogue"
    },
    "_rumour_": {
      "item": "letter"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        {
          "raw": "fort skulk _outlaw_ in _village_ asked about as _rumour_"
        },
        "start timer _deadline_",
        "reveal _village_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _outlaw_",
        {
          "raw": "fort head of _outlaw_ to pc"
        },
        "log 1011 step 1"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        {
          "raw": "toting head of _outlaw_ and _questgiver_ clicked"
        },
        "stop timer _deadline_",
        {
          "raw": "take head of _outlaw_"
        },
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
        "<ce>A wanted man, =outlaw_, has slipped into",
        "<ce>__village_ and is lying low among honest",
        "<ce>folk. Someone there will have noticed a",
        "<ce>stranger who keeps his head down. Flush",
        "<ce>him out and bring me his head. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then he hides another day."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>__village_, then. Ask around; folk",
        "<ce>notice a man who will not look them in",
        "<ce>the eye. And watch yourself when you",
        "<ce>find him: a cornered rat bites. His head",
        "<ce>within =deadline_ days, %pcn."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>=outlaw_ slipped out of __village_ while",
        "<ce>you dawdled. Too slow, %pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>=outlaw_ will not be hiding anywhere",
        "<ce>again. Good work. Here is your pay."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants =outlaw_, a",
        " wanted man lying low in",
        " __village_. The townsfolk may have",
        " seen him. I must bring back his",
        " head within =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " =outlaw_ is dead. His head goes",
        " to the Marshal."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Where is the head of =outlaw_,",
        "<ce>%pcn?"
      ]
    }
  ]
};
