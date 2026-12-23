// Translated from src/quests/guildwork/GWFG01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG01",
  "title": "Hold the Road",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG01.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_merchant_": {
      "person": "face 1 group Resident2 male"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_2road_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_leader_": {
      "foe": "is Barbarian"
    },
    "_bandits_": {
      "foe": "is 2 Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2road_",
        "place npc _merchant_ at _tavern_",
        "log 1010 step 0",
        "pc at _tavern_ set _inside_"
      ]
    },
    {
      "head": "variable _inside_",
      "do": []
    },
    {
      "head": "_2road_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_metmerchant_ task:",
      "do": [
        "clicked npc _merchant_ say 1011",
        "add _merchant_ face",
        "hide npc _merchant_",
        "log 1013 step 1",
        "stop timer _2road_"
      ]
    },
    {
      "head": "_ambush_ task:",
      "do": [
        "when _metmerchant_ and not _inside_",
        "create foe _leader_ every 1 minutes 1 times with 100% success",
        "create foe _bandits_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_leaderdead_ task:",
      "do": [
        "killed 1 _leader_"
      ]
    },
    {
      "head": "_banditsdead_ task:",
      "do": [
        "killed 2 _bandits_"
      ]
    },
    {
      "head": "_cleared_ task:",
      "do": [
        "when _leaderdead_ and _banditsdead_",
        "say 1012",
        "drop _merchant_ face",
        "log 1014 step 2"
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
        "when _qgclicked_ and not _cleared_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _cleared_",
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
        "<ce>        A wool trader is stuck in ___tavern_. Bandits",
        "<ce>        have hit every wagon that left town this week,",
        "<ce>        and he won't move without a guild blade. Pays",
        "<ce>                 _gold_ gold. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>          Fine. Someone else can earn his coin."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        His name is _merchant_. He's waiting at",
        "<ce>        _tavern_ in ___tavern_. Talk to him first,",
        "<ce>        then walk out with him. The bandits will show",
        "<ce>        themselves once you're on the street. You have",
        "<ce>                 =2road_ days to get there."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        _merchant_ got tired of waiting and hired",
        "<ce>          someone else. The guild looks slow now."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        _merchant_ sent word. His wagons are moving",
        "<ce>        again, and here's your _gold_ gold. Good work."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Nobody's taking wagons out of ___tavern_ these days. Bandits.",
        "<--->",
        "A wool trader is stuck at _tavern_, waiting for a sword to walk him out."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The bandits near ___tavern_ took another wagon. The trader gave up and sold at a loss."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Somebody from the Fighters Guild cut down the bandits who were stopping the wagons out of ___tavern_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        _merchant_ asked for you by name. Keep that up."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We lost a paying client because you dawdled."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_ sent me to",
        " _tavern_ in ___tavern_ to meet a trader named",
        " _merchant_. Bandits are waiting for him on the",
        " street. I have =2road_ days to get there."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        \"Guild? Finally.\" _merchant_ gets up and grabs",
        "<ce>        his coat. \"They watch the door. Step outside",
        "<ce>             and they'll come. Keep me breathing.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        _merchant_ catches his breath. \"That's all of",
        "<ce>        them. I can make it from here. I'll send the",
        "<ce>        guild its fee. Tell them I said thanks.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I met _merchant_. The bandits will come for us",
        " once we step out of _tavern_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " The bandits are dead. I should go back to the",
        " Fighters Guild in ___qgiver_ for my pay."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>          Come back once those bandits are dead."
      ]
    }
  ]
};
