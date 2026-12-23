// Translated from src/quests/guildwork/GWHO04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWHO04",
  "title": "The Restless Graves",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWHO04.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_yard_": {
      "place": "remote graveyard"
    },
    "_2yard_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_risen_": {
      "foe": "is 3 Zombie"
    },
    "_shade_": {
      "foe": "is Ghost"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2yard_",
        "reveal _yard_",
        "log 1010 step 0",
        "pc at _yard_ set _there_"
      ]
    },
    {
      "head": "variable _there_",
      "do": []
    },
    {
      "head": "_2yard_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_late_ task:",
      "do": [
        "daily from 20:00 to 23:59"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "daily from 00:00 to 05:00"
      ]
    },
    {
      "head": "_day_ task:",
      "do": [
        "when _there_ and not _late_ and not _early_ and not _rise_",
        "say 1014"
      ]
    },
    {
      "head": "_watchlate_ task:",
      "do": [
        "when _there_ and _late_",
        "start task _rise_"
      ]
    },
    {
      "head": "_watchearly_ task:",
      "do": [
        "when _there_ and _early_",
        "start task _rise_"
      ]
    },
    {
      "head": "_rise_ task:",
      "do": [
        "say 1011",
        "stop timer _2yard_",
        "create foe _risen_ every 1 minutes 1 times with 100% success",
        "create foe _shade_ every 3 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_risendead_ task:",
      "do": [
        "killed 3 _risen_"
      ]
    },
    {
      "head": "_shadedead_ task:",
      "do": [
        "killed 1 _shade_"
      ]
    },
    {
      "head": "_rested_ task:",
      "do": [
        "when _risendead_ and _shadedead_",
        "say 1012",
        "log 1013 step 1"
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
        "when _qgclicked_ and not _rested_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _rested_",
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
        "<ce>        The dead are rising in the graveyard at",
        "<ce>        __yard_. Our priests went to bless it and came",
        "<ce>        back running. We need someone who can fight to",
        "<ce>        stand watch through the night. The temple can",
        "<ce>               pay _gold_ gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then lock your door tonight."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Go to __yard_, in ____yard_. The dead rise",
        "<ce>        after dark. Stand among the graves at night and",
        "<ce>        put down whatever crawls out. Once the last one",
        "<ce>        falls, the ground should rest. You have =2yard_",
        "<ce>                         days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The dead have spread past the graveyard walls.",
        "<ce>                   We were too slow."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The graves are quiet. We'll bless them properly",
        "<ce>        now. Take the _gold_ gold, you've earned it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Something walks in the graveyard at __yard_ after dark. The gravedigger quit."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The dead from __yard_ were seen on the road. People are staying indoors."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The graveyard at __yard_ is quiet again. The temple's blessing held."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The priests went back to __yard_. Nothing",
        "<ce>                    stirred. Thank you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        The dead walk because nobody stood watch."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The temple in ___qgiver_ wants me to stand watch",
        " in the graveyard at __yard_, in ____yard_. The",
        " dead rise after dark. I should be there at night",
        " and put them down. I have =2yard_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        The ground shifts. Hands push up through the",
        "<ce>                        soil."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The last of the dead falls still. The",
        "<ce>                graveyard is silent again."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The dead at __yard_ are at rest. I should report",
        " to the temple in ___qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        The graves are quiet now. They won't stay that",
        "<ce>                 way. Come back after dark."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        The dead are still rising. Please, go back."
      ]
    }
  ]
};
