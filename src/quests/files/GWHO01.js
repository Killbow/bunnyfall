// Translated from src/quests/guildwork/GWHO01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWHO01",
  "title": "Alms for the Hungry",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWHO01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_alms_": {
      "item": "large_sack"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_widow_": {
      "person": "face 1 group Resident1 female"
    },
    "_house_": {
      "place": "remote house1"
    },
    "_2house_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_thieves_": {
      "foe": "is 2 Thief"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2house_",
        "log 1010 step 0",
        "get item _alms_",
        "place npc _widow_ at _house_",
        "pc at _house_ set _arrived_"
      ]
    },
    {
      "head": "variable _arrived_",
      "do": []
    },
    {
      "head": "_2house_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_waylaid_ task:",
      "do": [
        "when _arrived_",
        "pick one of _robbers_ _calm_ _calm_"
      ]
    },
    {
      "head": "variable _calm_",
      "do": []
    },
    {
      "head": "_robbers_ task:",
      "do": [
        "say 1013",
        "create foe _thieves_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_given_ task:",
      "do": [
        "toting _alms_ and _widow_ clicked",
        "say 1011",
        "stop timer _2house_",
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
        "say 1014",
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
        "<ce>        A widow in ___house_ wrote to us. Her husband",
        "<ce>        is dead and her children are hungry. We've",
        "<ce>        packed alms for her, but the roads aren't safe",
        "<ce>        for our acolytes. Will you carry them? The",
        "<ce>              temple can offer _gold_ gold."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then may someone else find the time."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Here's the sack. She's _widow_, at _house_ in",
        "<ce>        ___house_. Give it to her yourself, please,",
        "<ce>        and come back to tell me how she is. You have",
        "<ce>                   =2house_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The widow's neighbors took her children in.",
        "<ce>        The alms came too late to matter. That's on us."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Thank you. The Divines saw what you did, and so",
        "<ce>              did I. Take this, _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The widow at _house_ hasn't had bread in the house for a week, they say."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The widow at _house_ had to give her children to the neighbors. A sad thing."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The temple sent alms to the widow at _house_. Her children are eating again."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The widow wrote again. She asked for your name."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        A family went hungry because we were slow."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The temple in ___qgiver_ asked me to carry a sack",
        " of alms to a widow named _widow_ at _house_ in",
        " ___house_. I have =2house_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _widow_ opens the sack and starts to cry. \"Bread,",
        "<ce>        and salt pork, and coin. Thank the temple for",
        "<ce>        me. And thank you.\" The children are already at",
        "<ce>                       the bread."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I gave the alms to _widow_. I should go back to",
        " the temple in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Two men step out of the shadows by the door.",
        "<ce>          \"We'll take that sack, friend.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        Please take the alms to _widow_ first."
      ]
    }
  ]
};
