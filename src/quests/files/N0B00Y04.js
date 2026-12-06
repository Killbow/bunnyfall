// Translated from vendor/dfu-quests/Quests/N0B00Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B00Y04",
  "title": "Retrieve an Ingredient",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B00Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Find the _ingredient_ hidden away in ___dungeon_",
        "done": {
          "any": [
            {
              "task": "_S.01_"
            },
            {
              "item": "_ingredient_"
            }
          ]
        },
        "mark": "_dungeon_"
      },
      {
        "id": "bring",
        "text": "Bring the _ingredient_ to _qgiver_ in ___qgiver_ for the finder's fee",
        "open": {
          "any": [
            {
              "task": "_S.01_"
            },
            {
              "item": "_ingredient_"
            }
          ]
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The student has the _ingredient_, though not as fresh as _qgiver_ would have liked.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _ingredient_ never reached the Guild.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_ingredient_": {
      "item": "organs"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _ingredient_ at _dungeon_ ",
        "start timer _traveltime_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "make _ingredient_ permanent",
        "say 1045 ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked item _ingredient_ ",
        "say 1040 "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _ingredient_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       We need you to get a rare",
        "<ce>                       ingredient that is hidden",
        "<ce>                       away in a nearby dungeon.",
        "<ce>                        You will get a finder's",
        "<ce>                       fee of _gold_ gold pieces.",
        "<ce>                          Are you interested?",
        "                                     <--->",
        "<ce>                  One of our more brilliant students",
        "<ce>                    is absolutely mad for something",
        "<ce>                          called _ingredient_,",
        "<ce>                   which we haven't had much call for",
        "<ce>                   before. Would you, if it's not too",
        "<ce>                    much of a bother, scurry on over",
        "<ce>                     to this particular locale and",
        "<ce>                           grab some for us?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Humph. I hope the next guild",
        "<ce>                        member is more helpful."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         An excellent attitude",
        "<ce>                         %pcf. You are looking",
        "<ce>                        for _ingredient_, which",
        "<ce>                      can be found in ___dungeon_.",
        "<ce>                     You have =traveltime_ days to",
        "<ce>                             bring it back."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        I suppose this will do.",
        "<ce>                       Couldn't you have brought",
        "<ce>                       back a fresher sample? The",
        "<ce>                        quality of guild members",
        "<ce>                       just isn't what it used to",
        "<ce>                         be. Well, here is your",
        "<ce>                          finder's fee, %pcf."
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
        "_qgiver_ has been complaining about the quality of Mages Guild members."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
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
        "The legal system in %reg has some good points and bad ones."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, after getting that _ingredient_, how can I not be happy to see you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  We really needed that _ingredient_.",
        "<ce>                I guess we know better now than to trust",
        "<ce>                   you with any important assignment."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I was asked to find a sample of",
        " _ingredient_ that is",
        " supposed to be hidden away",
        " in ___dungeon_.",
        " _qgiver_ of the Mages",
        " Guild of ___qgiver_",
        " gave me =traveltime_ days to get",
        " it back to %g2."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                   This looks like the _ingredient_",
        "<ce>                            _qgiver_ wanted."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                      You suddenly remember that",
        "<ce>                       _qgiver_ had asked you to",
        "<ce>                      bring him a _ingredient_ by",
        "<ce>                      today.  %G will no doubt be",
        "<ce>                             disappointed."
      ]
    }
  ]
};
