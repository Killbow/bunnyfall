// Translated from vendor/dfu-quests/Quests/O0B10Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B10Y05",
  "title": "Valuable Artwork",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B10Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the painting from _townhouse_ in __townhouse_",
        "done": {
          "item": "_painting_"
        },
        "mark": "_townhouse_"
      },
      {
        "id": "return",
        "text": "Bring the painting back to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_painting_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The painting came back with hardly a scratch on it, whatever was guarding it.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The painting never reached _qgiver_ in time.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_painting_": {
      "item": "painting"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_townhouse_": {
      "place": "remote house4"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Barbarian"
    },
    "_F.01_": {
      "foe": "is Giant_bat"
    },
    "_F.02_": {
      "foe": "is Spider"
    },
    "_F.03_": {
      "foe": "is Sabretooth_tiger"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _painting_ at _townhouse_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _townhouse_ set _S.01_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "start task _S.01a_"
      ]
    },
    {
      "head": "_S.01a_ task:",
      "do": [
        "pick one of _guard1_ _guard2_ _guard3_ _guard4_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _painting_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_guard1_ task:",
      "do": [
        "create foe _F.00_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard2_ task:",
      "do": [
        "create foe _F.01_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard3_ task:",
      "do": [
        "create foe _F.02_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard4_ task:",
      "do": [
        "create foe _F.03_ every 4 minutes 1 times with 10% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            Ho there %pcf!",
        "<ce>                       You remember me, _qgiver_?",
        "<ce>                       Are you up for a guild job",
        "<ce>                       today? I got one here that",
        "<ce>                       seems right up your alley."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                           Maybe next time."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       This rich guy just got a",
        "<ce>                             painting that",
        "<ce>                      could fetch a nice price. He",
        "<ce>                       stashed it at _townhouse_",
        "<ce>                            in __townhouse_.",
        "<ce>                       Bring it back and you get",
        "<ce>                       a guild fee of _gold_ gold",
        "<ce>                       pieces. Oh yeah, I need it",
        "<ce>                       within =traveltime_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Hardly a scratch on it. Sorry",
        "<ce>                     about the guardian. We didn't",
        "<ce>                    know he had gone and done that.",
        "<ce>                            Here's your pay."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_townhouse_ is a veritable art gallery."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_townhouse_ was robbed, even though it had a powerful guardian.",
        "<--->",
        "Whoever robbed _townhouse_ must've known what he was doing."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "That painting fetched a great price on the black market, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     Well, I see you, but I don't",
        "<ce>                     see the painting that you were",
        "<ce>                    supposed to get. Why did I even",
        "<ce>                        waste my breath on you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ sent me out to steal a",
        " painting from _townhouse_",
        " in __townhouse_. I got",
        " =traveltime_ days to get it back to",
        " _qgiver_ in The Thieves Guild in",
        " ___qgiver_."
      ]
    }
  ]
};
