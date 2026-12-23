// Translated from src/quests/guildwork/GWFG04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG04",
  "title": "The Night Raider",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG04.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "remote house2"
    },
    "_2house_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_beast_": {
      "foe": "is Wereboar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2house_",
        "reveal _house_",
        "log 1010 step 0",
        "pc at _house_ set _inside_"
      ]
    },
    {
      "head": "variable _inside_",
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
      "head": "_arrived_ task:",
      "do": [
        "when _inside_ and not _late_ and not _early_",
        "say 1015"
      ]
    },
    {
      "head": "_watchlate_ task:",
      "do": [
        "when _inside_ and _late_",
        "start task _comes_"
      ]
    },
    {
      "head": "_watchearly_ task:",
      "do": [
        "when _inside_ and _early_",
        "start task _comes_"
      ]
    },
    {
      "head": "_comes_ task:",
      "do": [
        "say 1011",
        "stop timer _2house_",
        "create foe _beast_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _beast_ saying 1012",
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
        "when _qgclicked_ and not _dead_",
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _dead_",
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
        "<ce>        Something breaks into a house in ___house_",
        "<ce>        every night and drags off whatever it can",
        "<ce>        carry. The family thinks it's a wereboar. They",
        "<ce>         can pay _gold_ gold. Will you sit up for it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Suit yourself. Wereboars don't wait for",
        "<ce>                        anyone."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The house is _house_ in ___house_. It only",
        "<ce>        comes after dark, so be inside the house once",
        "<ce>        the sun's down and wait for it. Kill it and",
        "<ce>        come back. You've got =2house_ days to get there."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The family moved out. Nobody's going to pay",
        "<ce>                 for an empty house."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        A wereboar. I'd have lost that bet. The family",
        "<ce>               sent _gold_ gold. Well earned."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Something tears at the doors of _house_ every night. The neighbors keep their dogs in.",
        "<--->",
        "Folk in ___house_ say it's a wereboar. Others say it's just a boar. I say stay indoors."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The family at _house_ gave up and left. The beast still comes at night."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "A Fighters Guild hand killed the wereboar at _house_. It was a farmhand from down the road, they say."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The family sends their thanks. And a ham."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        A family lost their home while you dawdled."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_ wants me to",
        " kill a wereboar that breaks into _house_ in",
        " ___house_. It only comes after dark, so I need",
        " to be inside the house at night. I have =2house_",
        " days to get there."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        Wood splinters. Something heavy shoulders its",
        "<ce>                    way into the house."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The beast lies still. As you watch, it starts",
        "<ce>        to look less like a boar and more like a man."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The wereboar is dead. I should go back to the",
        " Fighters Guild in ___qgiver_ for my pay."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        It's still out there. Get back to that house",
        "<ce>                       after dark."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        The house is quiet. Whatever comes here won't",
        "<ce>        show itself until dark. Wait inside until night."
      ]
    }
  ]
};
