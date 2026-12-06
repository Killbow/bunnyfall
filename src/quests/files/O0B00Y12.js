// Translated from vendor/dfu-quests/Quests/O0B00Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B00Y12",
  "title": "Drugs Delivery",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B00Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Take the _drugs_ to ___contact1_, where _contact1_ will meet you in __contact1_",
        "done": {
          "any": [
            {
              "task": "_success_"
            },
            {
              "task": "_readnote_"
            }
          ]
        },
        "mark": "_contact1_"
      },
      {
        "id": "redrop",
        "text": "Deliver the _drugs_ to the =contact2_ waiting in __contact2_ in ___contact2_",
        "open": {
          "task": "_readnote_"
        },
        "done": {
          "task": "_success_"
        },
        "mark": "_contact2_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The shipment got through, and the freelance smugglers learned whose business it is.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _drugs_ never reached the drop.",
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
    "_drugs_": {
      "item": "drug"
    },
    "_note_": {
      "item": "letter used 1030"
    },
    "_gold_": {
      "item": "gold"
    },
    "_contact1_": {
      "person": "group Group_5.1 remote"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact2_": {
      "person": "group Local_3.0 remote"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 1 range 3 5"
    },
    "_S.01_": {
      "clock": "1.00:00 2.18:40"
    },
    "_enemy_": {
      "foe": "is Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.01_ ",
        "start timer _qtime_ ",
        "log 1020 step 0 ",
        "get item _drugs_ "
      ]
    },
    {
      "head": "_qtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_",
        "say 1003"
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "_note_ used do _readnote_ ",
        "create foe _enemy_ every 10 minutes 10 times with 10% success ",
        "hide npc _contact1_ ",
        "give pc _note_ notify 1031 "
      ]
    },
    {
      "head": "_readnote_ task:",
      "do": [
        "log 1021 step 1 "
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_success_ task:",
      "do": [
        "toting _drugs_ and _contact1_ clicked ",
        "toting _drugs_ and _contact2_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _enemy_ ",
        "say 1035 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     %pcf, I got a job for you if",
        "<ce>                      you're interested.  A little",
        "<ce>                        package needs delivering",
        "<ce>                            to ___contact1_.",
        "<ce>                            What do you say?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Don't do me any favors, pal."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Great.  Here's the package, some",
        "<ce>                      _drugs_.  It needs to be in",
        "<ce>                        ___contact1_ as soon as",
        "<ce>                       possible.  _contact1_ will",
        "<ce>                     meet you there in __contact1_.",
        "<ce>                      Be careful.  If word of this",
        "<ce>                       shipment leaks out, we may",
        "<ce>                    have a bit of trouble with some",
        "<ce>                     freelance smugglers who think",
        "<ce>                     they own the business in %reg."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  Didn't I say \"as soon as possible\"?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 I'm glad you made it through.  These",
        "<ce>                 amateurs don't stand a chance against",
        "<ce>                 our organization.  Here's _gold_ gold",
        "<ce>                     for your services.  Good work."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>        I hear the Thieves Guild is having some trouble with an",
        "<ce>                        upstart smuggling ring."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>       It looks like the Thieves Guild is going to have to give",
        "<ce>                 up its monopoly on smuggling in %reg."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>     The Thieves Guild seems to have quashed those rival smugglers",
        "<ce>                     that were giving them trouble."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>       Hey, good old %pcn, I remember you.  My reliable courier."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>So, the smuggler who can't deliver the goods returns.  What do you want?"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I am on my way to ___contact1_",
        " with a shipment of _drugs_",
        " for _contact1_, who will",
        " meet me in __contact1_.",
        " I was warned to watch out",
        " for thugs from a rival smuggling",
        " ring."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I just got a note from _contact1_",
        " saying %g was unable to meet me in",
        " ___contact1_.  %G told me to",
        " go to ___contact2_ instead,",
        " and deliver the shipment to a",
        " =contact2_ in __contact2_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%pcn --",
        " ",
        " Sorry I couldn't meet you in ___contact1_",
        " as planned.  The heat got too intense for me",
        " to wait around.  I've arranged an alternate",
        " drop in ___contact2_.  Look for a =contact2_",
        " waiting for you in __contact2_.",
        " ",
        "<ce>                            Watch your back,",
        "<ce>                                    ",
        "<ce>                               _contact1_"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                A small, dirty boy tugs on your sleeve.",
        "<ce>                   He hands you a scrap of paper then",
        "<ce>                       dashes off down an alley."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                When are you Thieves Guild thugs going",
        "<ce>                  to learn that we control the _drugs_",
        "<ce>                         business around %reg?"
      ]
    }
  ]
};
