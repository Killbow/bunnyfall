// Translated from src/quests/guildwork/GWHO05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWHO05",
  "title": "The Lost Pilgrim",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWHO05.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_pilgrim_": {
      "person": "face 1 group Resident2 female"
    },
    "_camp_": {
      "place": "remote dungeon1"
    },
    "_2camp_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_shaman_": {
      "foe": "is Orc_shaman"
    },
    "_orcs_": {
      "foe": "is 2 Orc_sergeant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2camp_",
        "reveal _camp_",
        "log 1010 step 0",
        "place npc _pilgrim_ at _camp_",
        "place foe _shaman_ at _camp_",
        "place foe _orcs_ at _camp_"
      ]
    },
    {
      "head": "_2camp_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_found_ task:",
      "do": [
        "clicked npc _pilgrim_ say 1011",
        "add _pilgrim_ face",
        "hide npc _pilgrim_",
        "stop timer _2camp_",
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
        "when _qgclicked_ and not _found_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _found_",
        "drop _pilgrim_ face",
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
        "<ce>        A pilgrim from our temple was taken by orcs on",
        "<ce>        the road. They're holding her for ransom, and",
        "<ce>        the temple won't pay orcs. I'm asking you to",
        "<ce>        bring her home instead. The temple can offer",
        "<ce>                 _gold_ gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then I'll keep praying for her."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Her name is _pilgrim_. They're holding her in",
        "<ce>        __camp_, in ____camp_. Their shaman is the one",
        "<ce>        giving the orders. Find her and bring her back",
        "<ce>        here, alive. You have =2camp_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The orcs sold her on. We don't know where she",
        "<ce>                 is now. It breaks my heart."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        _pilgrim_ is home and safe. The temple owes you",
        "<ce>        more than _gold_ gold, but it's what we have."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Orcs took a pilgrim on the road last week. They want gold for her."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The pilgrim the orcs took was never seen again. The temple held a service for her."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The pilgrim the orcs took is home safe. Someone walked into their camp and brought her out."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        _pilgrim_ asks after you every day."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We'll never know what became of her."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Orcs took a pilgrim named _pilgrim_ and are",
        " holding her in __camp_, in ____camp_. The temple",
        " in ___qgiver_ wants me to bring her home. I have",
        " =2camp_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _pilgrim_ looks up from the corner of her cell.",
        "<ce>        \"The temple sent you? Oh, thank the Eight. Get",
        "<ce>        me out of here.\" She stays close behind you."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I found _pilgrim_. I need to get her back to the",
        " temple in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _pilgrim_ is still out there. Please."
      ]
    }
  ]
};
