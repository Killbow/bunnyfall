// Translated from vendor/dfu-quests/Quests/O0B10Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B10Y03",
  "title": "A Temple Visit",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B10Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Lift the _religiousitem_ from _temple_ in __temple_",
        "done": {
          "item": "_religiousitem_"
        },
        "mark": "_temple_"
      },
      {
        "id": "return",
        "text": "Put the _religiousitem_ in _qgiver_'s hands in ___qgiver_",
        "open": {
          "item": "_religiousitem_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _religiousitem_ is lifted, whatever was guarding it, and the usual guild fee is paid.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _religiousitem_ never reached _qgiver_ in time.",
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
    "_religiousitem_": {
      "item": "religious"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_temple_": {
      "place": "remote temple"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is 2 Knight"
    },
    "_F.01_": {
      "foe": "is Giant_scorpion"
    },
    "_F.02_": {
      "foe": "is Monk"
    },
    "_F.03_": {
      "foe": "is Zombie"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _religiousitem_ at _temple_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _temple_ set _S.01_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "make _religiousitem_ permanent ",
        "change repute with _qgiver_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "pick one of _guard1_ _guard2_ _guard3_ _guard4_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _religiousitem_ and _qgiver_ clicked ",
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
        "<ce>                      Got a guild job for ya, if",
        "<ce>                        yer innerested. Name is",
        "<ce>                        _qgiver_. Some guy wants",
        "<ce>                       the _religiousitem_ lifted",
        "<ce>                             from _temple_.",
        "<ce>                             Wanna take it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       I'll keep ya in mind %pcn",
        "<ce>                       if a more interestin' job",
        "<ce>                               comes up."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        OK. Here's the skinny.",
        "<ce>                         You go to _temple_ in",
        "<ce>                          __temple_. Take the",
        "<ce>                       _religiousitem_ and bring",
        "<ce>                         it back to me. You get",
        "<ce>                         the usual guild fee of",
        "<ce>                         _gold_ gold pieces. Ya",
        "<ce>                      got =traveltime_ days ta put",
        "<ce>                            it in my hands."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Boy, some guys are hard ta",
        "<ce>                      figure out. Can you believe",
        "<ce>                      he paid to have this lifted?",
        "<ce>                      Wasn't as if there was some",
        "<ce>                      \"hideous guardian\" stoppin'",
        "<ce>                      from doin' it himself. Huh?",
        "<ce>                      There was?! Maybe he wasn't",
        "<ce>                       so screwy. Here's yer fee",
        "<ce>                           %pcf. Good workin'",
        "<ce>                                with ya."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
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
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_temple_ is pretty well-guarded against thieves, it seems."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The guy who owns _temple_ paid some thieves to break into his own place."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How are you, %pcf? I'm still waiting to hear from the guy who hired us."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                       I don't care whether that",
        "<ce>                     temple was guarded by the Lord",
        "<ce>                         of All Oblivion, %pcf.",
        "<ce>                     There is no excuse for failing",
        "<ce>                         an assignment for the",
        "<ce>                             Thieves Guild."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_",
        " of the Thieves Guild gave me a job",
        " to heist a _religiousitem_",
        " from the _temple_ in",
        " __temple_. I have",
        " =traveltime_ days to get it back",
        " to %g2 for my fee."
      ]
    }
  ]
};
