// Translated from src/quests/guildwork/GWTG05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG05",
  "title": "The Counting House",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG05.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_box_": {
      "item": "gold_bar"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_bank_": {
      "place": "remote bank"
    },
    "_2bank_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_watch_": {
      "foe": "is Warrior"
    },
    "_clerks_": {
      "foe": "is 3 Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2bank_",
        "reveal _bank_",
        "log 1010 step 0",
        "place item _box_ at _bank_",
        "have _box_ set _taken_"
      ]
    },
    {
      "head": "variable _taken_",
      "do": []
    },
    {
      "head": "_2bank_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_late_ task:",
      "do": [
        "daily from 21:00 to 23:59"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "daily from 00:00 to 05:00"
      ]
    },
    {
      "head": "_daygrab_ task:",
      "do": [
        "when _taken_ and not _late_ and not _early_ and not _nightgrab_",
        "say 1011",
        "stop timer _2bank_",
        "log 1013 step 1",
        "legal repute -4",
        "create foe _clerks_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_lategrab_ task:",
      "do": [
        "when _taken_ and _late_ and not _daygrab_",
        "start task _nightgrab_"
      ]
    },
    {
      "head": "_earlygrab_ task:",
      "do": [
        "when _taken_ and _early_ and not _daygrab_",
        "start task _nightgrab_"
      ]
    },
    {
      "head": "_nightgrab_ task:",
      "do": [
        "say 1012",
        "stop timer _2bank_",
        "log 1013 step 1",
        "legal repute -1",
        "create foe _watch_ every 1 minutes 1 times with 100% success"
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
        "when _qgclicked_ and not _taken_",
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "toting _box_ and _qgiver_ clicked",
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
        "<ce>        The bank in ___bank_ keeps a strongbox of gold",
        "<ce>        bars in the back room, waiting for the coach.",
        "<ce>        One night, one box. Your cut is _gold_ gold. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Banks make you nervous? Fair enough."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The bank is _bank_ in ___bank_. Go in after",
        "<ce>        dark, when there's only one night watchman.",
        "<ce>        Take it in daylight and you'll have the whole",
        "<ce>        bank on you. Bring the box here. You have",
        "<ce>                   =2bank_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The bank moved its gold. Somebody talked, or",
        "<ce>                    you took too long."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Look at that. Gold bars, still stamped. Here's",
        "<ce>                   your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The bank at ___bank_ is fat this season. They say the coach comes every morning.",
        "<--->",
        "Two night watchmen at the bank, they say, and both of them asleep half the time."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The bank in ___bank_ doubled its guard. Someone must have been sniffing around."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Someone cleaned out the bank in ___bank_ in the dead of night. Took a whole strongbox."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The bank is offering a reward for you. Isn't",
        "<ce>                      that sweet?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        An empty strongbox is worth nothing to us."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild wants a strongbox of gold bars",
        " from _bank_ in ___bank_. I should take it after",
        " dark, when only one watchman is on duty. I have",
        " =2bank_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        In broad daylight? Half the bank saw that. Every",
        "<ce>              guard in the place is coming."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        A lone night watchman looks up from his lamp.",
        "<ce>                      \"Oi! You!\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I have the strongbox. I should take it back to",
        " the Thieves Guild in ___qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        Where's my strongbox?"
      ]
    }
  ]
};
