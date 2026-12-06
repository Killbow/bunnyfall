// Translated from vendor/dfu-quests/Quests/N0C00Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0C00Y11",
  "title": "Grab an Ingredient",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0C00Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Find the _ingredient_ hidden away in ___dungeon_",
        "done": {
          "any": [
            {
              "task": "_dummymage_"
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
        "text": "Bring the _ingredient_ to _qgiver_ in ___qgiver_",
        "open": {
          "any": [
            {
              "task": "_dummymage_"
            },
            {
              "item": "_ingredient_"
            }
          ]
        },
        "done": {
          "task": "_giveingredient_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "map",
        "text": "The _ingredient_ is delivered, and the Guild gave you a map to ___newdung_ besides.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "standard"
      },
      {
        "id": "done",
        "text": "The _ingredient_ is delivered, and _qgiver_ will speak well of you in the guild halls.",
        "on": {
          "task": "_giveingredient_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_qgiver_ never got the _ingredient_.",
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
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_end_": {
      "clock": "00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _ingredient_ at _dungeon_ ",
        "start timer _traveltime_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_giveingredient_ task:",
      "do": [
        "toting _ingredient_ and _qgiver_ clicked ",
        "give pc nothing ",
        "start timer _end_"
      ]
    },
    {
      "head": "_end_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_dummymage_ task:",
      "do": [
        "clicked item _ingredient_ ",
        "say 1040 "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _map_ and _giveingredient_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            I am _qgiver_.",
        "<ce>                   As a rule, only guild members are",
        "<ce>                   paid for work. However, I do have",
        "<ce>                  a small task that needs to be done.",
        "<ce>                    If you were to do it for free, I",
        "<ce>                    would put in a good word for you",
        "<ce>                    with the guild. Are you willing?",
        "                                     <--->",
        "<ce>                       I am _qgiver_. Guild work",
        "<ce>                   for guild members only. However, I",
        "<ce>                  do have a small job that nobody else",
        "<ce>                   is willing to do. One of our more",
        "<ce>                    eccentric masters is absolutely",
        "<ce>                    insistent we get her a sample of",
        "<ce>                       _ingredient_, which we are",
        "<ce>                   fresh out of. If you got some for",
        "<ce>                     me, I would be very grateful.",
        "<ce>                      Your standing with the guild",
        "<ce>                         would surely improve."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Should have known. I am tired",
        "<ce>                       of this conversation %pcn.",
        "<ce>                               Good day."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      An excellent attitude %pcf.",
        "<ce>                       I need some _ingredient_.",
        "<ce>                     The only specimen I know of at",
        "<ce>                      the moment is to be found in",
        "<ce>                         ___dungeon_. You have",
        "<ce>                  =traveltime_ days to bring it back."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     I've seen better samples. Did",
        "<ce>                   you sit on it the whole way back?",
        "<ce>                     In any event, it will do. I'll",
        "<ce>                    make sure that you are spoken of",
        "<ce>                     with favor in the guild halls."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That crazy mage at the Guild insists that ___dungeon_ has the best _ingredient_."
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
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I haven't forgotten you, %pcf. You're the %ra who got the _ingredient_."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               It wasn't a very difficult thing I asked",
        "<ce>                      you to do, %pcf. Just get me",
        "<ce>                 some _ingredient_. And you couldn't do",
        "<ce>                      that. Why should I waste my",
        "<ce>                             breath on you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I was asked to find a sample",
        " of _ingredient_ that",
        " is supposed to be hidden away",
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
        "<ce>                     This must be the _ingredient_",
        "<ce>                      _qgiver_ asked you to find."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                     As a special thanks from the",
        "<ce>                    Mages Guild, allow me to present",
        "<ce>                   you with this map to ___newdung_.",
        "<ce>                   I understand that people like you",
        "<ce>                       salivate over such things."
      ]
    }
  ]
};
