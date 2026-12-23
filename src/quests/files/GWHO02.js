// Translated from src/quests/guildwork/GWHO02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWHO02",
  "title": "Herbs for the Infirmary",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWHO02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_limit_": {
      "clock": "10.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _limit_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_limit_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_gathered_ task:",
      "do": [
        "ql act herb-gathered 5"
      ]
    },
    {
      "head": "_enough_ task:",
      "do": [
        "when _gathered_",
        "say 1012",
        "stop timer _limit_",
        "log 1011 step 1"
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
        "when _qgclicked_ and not _enough_",
        "say 1013",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _enough_",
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
        "<ce>        Fever has filled our infirmary, and we're out",
        "<ce>        of the herbs we need for poultices. The",
        "<ce>        apothecaries charge more than we can pay. Could",
        "<ce>        you gather some for us? The temple can offer",
        "<ce>                    _gold_ gold."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        I understand. We'll manage somehow."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Any wild herbs will help. Gather five, out in",
        "<ce>        the countryside, and bring them here. Please",
        "<ce>             hurry. You have =limit_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        We buried three this week. The herbs would have",
        "<ce>                 helped. Never mind now."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Bless you. These will save lives. The temple's",
        "<ce>                 _gold_ gold is yours."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The temple infirmary is full of fever cases. They're turning people away."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The fever took several people at the temple this week. They ran out of medicine."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The fever at the temple is breaking. Someone brought them herbs from the wild."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The infirmary is emptying. You helped with that."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We lost people we could have saved."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The temple in ___qgiver_ needs herbs for its",
        " infirmary. I should gather five wild herbs out",
        " in the countryside and bring them back. I have",
        " =limit_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I've gathered five herbs. I should take them back",
        " to the temple in ___qgiver_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        That's five. The temple will be glad of them."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        We still need five wild herbs. Please hurry."
      ]
    }
  ]
};
