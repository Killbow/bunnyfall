// Translated from src/quests/guildwork/GWKO01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWKO01",
  "title": "The Sealed Letter",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWKO01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_letter_": {
      "item": "letter used 1014"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lord_": {
      "person": "face 1 group Noble male"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_2palace_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_ambush_": {
      "clock": "00:30 2.00:00"
    },
    "_rider_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2palace_",
        "start timer _ambush_",
        "log 1010 step 0",
        "get item _letter_",
        "place npc _lord_ at _palace_"
      ]
    },
    {
      "head": "_2palace_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_ambush_ task:",
      "do": [
        "say 1013",
        "create foe _rider_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_given_ task:",
      "do": [
        "toting _letter_ and _lord_ clicked",
        "say 1011",
        "stop timer _2palace_",
        "stop timer _ambush_",
        "log 1012 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _given_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _given_",
        "give pc _gold_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        The Order needs a letter carried to the court",
        "<ce>        at ___palace_. It's sealed, it's urgent, and it",
        "<ce>        must reach the right hands. A squire's errand,",
        "<ce>        but an honest one. It pays _gold_ gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        A knight who won't carry a letter. Hm."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Take this to _lord_, at the palace in ___palace_.",
        "<ce>        Into his hand and nobody else's. Don't break the",
        "<ce>        seal. Someone may try to take it from you on",
        "<ce>        the way. You have =2palace_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The letter arrived late, or not at all. Either",
        "<ce>               way, the Order is embarrassed."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        _lord_'s reply came by bird. All is well. Your",
        "<ce>                 _gold_ gold, as promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Order is sending letters to the court at ___palace_. Something's afoot."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The court at ___palace_ is angry with the knights. Some letter went missing."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The court at ___palace_ and the Order have settled their quarrel, they say. A letter did it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        _lord_ wrote that you carried yourself well."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        One letter. That's all we asked."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Order in ___qgiver_ gave me a sealed letter",
        " for _lord_ at the palace in ___palace_. I'm to",
        " hand it to him myself. I have =2palace_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _lord_ breaks the seal and reads it twice. \"Tell",
        "<ce>        your Order I agree. And tell them they chose",
        "<ce>                  their messenger well.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I gave the letter to _lord_. I should report to",
        " the Order in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        A rider steps out to block your way. \"The",
        "<ce>          letter, knight. Hand it over and live.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        A letter sealed with the Order's crest. You",
        "<ce>                  shouldn't open it."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        Deliver the letter first."
      ]
    }
  ]
};
