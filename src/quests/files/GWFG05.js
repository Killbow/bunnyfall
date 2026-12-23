// Translated from src/quests/guildwork/GWFG05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG05",
  "title": "The Scout's Report",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG05.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_scout_": {
      "person": "face 1 group Resident2 female anyInfo 1016"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_den_": {
      "place": "remote dungeon"
    },
    "_limit_": {
      "clock": "20.00:00 0 flag 1 range 0 1"
    },
    "_daedroth_": {
      "foe": "is Daedroth"
    },
    "_imps_": {
      "foe": "is 3 Imp"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _limit_",
        "log 1010 step 0",
        "place npc _scout_ at _inn_",
        "dialog link for person _scout_"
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
      "head": "_briefed_ task:",
      "do": [
        "clicked npc _scout_ say 1011",
        "reveal _den_",
        "log 1012 step 1",
        "place foe _daedroth_ at _den_",
        "place foe _imps_ at _den_"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _daedroth_ saying 1013",
        "stop timer _limit_",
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
        "when _qgclicked_ and not _dead_",
        "say 1015",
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
        "<ce>        A scout came in from the wilds half dead. She",
        "<ce>        says something out of Oblivion is nesting near",
        "<ce>        here and gathering imps. The Count will pay",
        "<ce>           _gold_ gold to see it ended. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Then I'll find someone who is."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        The scout is _scout_. She's resting at _inn_.",
        "<ce>        She knows where the thing is, but she'll only",
        "<ce>        tell whoever's going in. Talk to her, then go",
        "<ce>        kill it. You have =limit_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        Too slow. The Count hired sellswords and",
        "<ce>                 they're telling everyone."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        A daedroth. Gods. The Count's _gold_ gold is",
        "<ce>               yours, and every bit earned."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a scout at _inn_ who came back from the wilds white as chalk.",
        "<--->",
        "Imps have been seen in the hills. Where there are imps, something worse is giving orders."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Count's sellswords say they killed a daedra. Funny, nobody saw a body."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Fighters Guild killed a daedroth out in the wilds. The scout who found it says she's never going out there again."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The scout's back on her feet and asking to",
        "<ce>                  work with you again."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        The Count isn't returning my letters."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_ wants me to kill",
        " a daedra gathering imps in the wilds. A scout",
        " named _scout_ at _inn_ knows where it is. I",
        " should talk to her first. I have =limit_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        \"You're going in? Good.\" _scout_ marks your",
        "<ce>        map with a shaking hand. \"__den_. It's big,",
        "<ce>        and the imps do whatever it says. Kill the big",
        "<ce>                  one and they'll scatter.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _scout_ told me the daedra is in __den_. I need",
        " to kill it and report back to the Fighters Guild",
        " in ___qgiver_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The daedroth hits the ground and doesn't move.",
        "<ce>                    The imps flee."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " The daedroth is dead. I should report to the",
        " Fighters Guild in ___qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        Talk to the scout, then kill the thing. In",
        "<ce>                     that order."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        She's resting at _inn_. Go easy on her."
      ]
    }
  ]
};
