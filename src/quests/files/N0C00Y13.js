// Translated from vendor/dfu-quests/Quests/N0C00Y13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0C00Y13",
  "title": "An Ancient Scroll",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0C00Y13.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the ancient text hidden in ___dungeon_",
        "done": {
          "any": [
            {
              "task": "_S.02_"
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
        "text": "Bring the text to _questgiver_ in ___questgiver_",
        "open": {
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "item": "_ingredient_"
            }
          ]
        },
        "done": {
          "task": "_S.01_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_questgiver_ has the ancient text, and will spread the word that you are the Guild's kind.",
        "on": {
          "task": "_S.01_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The ancient text was never brought back.",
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
      "item": "letter used 1020"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_atronach_": {
      "foe": "is Ice_atronach"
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
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "toting _ingredient_ and _questgiver_ clicked ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked item _ingredient_ ",
        "_ingredient_ used do _S.03_ ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "say 1045",
        "create foe _atronach_ every 1 minutes 1 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   Hmmph. You're not a guild member.",
        "<ce>                    I really shouldn't give out jobs",
        "<ce>                    to non-members. However, I have",
        "<ce>                    something that I need done that",
        "<ce>                    I don't really want anyone else",
        "<ce>                    in the guild to find out about.",
        "<ce>                    If you do this for me for free,",
        "<ce>                     I'll spread it around that you",
        "<ce>                       are our kind of %ra. What",
        "<ce>                            do you say %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Go away. You bother me.",
        "                                     <--->",
        "<ce>                               Ingrate."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       My name is _questgiver_.",
        "<ce>                  There is an ancient text supposedly",
        "<ce>                         hidden in ___dungeon_.",
        "<ce>              Bring it back to me within =traveltime_ days",
        "<ce>                    and I'll consider the job done."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Excellent. I remembered to warn you not",
        "<ce>                to read this, didn't I?  Could be quite",
        "<ce>                dangerous if you pronounced \"nagog\" with",
        "<ce>            the hard g, as laymen are apt.  Well, thanks for",
        "<ce>                     your help, %pcn. Keep this up",
        "<ce>                 and we'll consider you for membership",
        "<ce>                          in the Mages Guild."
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
        "The legal system in %reg has some good points and bad ones."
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
        "The legal system in %reg has some good points and bad ones."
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
        "Certainly I remember you, %pcf. You brought me that text, right?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               I can't imagine a simpler assignment than",
        "<ce>               the one I gave you -- just find a rare old",
        "<ce>               scroll. Now, I can't imagine a reason why",
        "<ce>                    I should keeping talking to you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I met _questgiver_",
        " of the Mages Guild of ___questgiver_",
        " who sent me on a quest to find an",
        " ancient text hidden in ___dungeon_.",
        " I have =traveltime_ days to get it to %g2."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "Zephrim alga n' nagog. Carti",
        " alga n' belyl. Azuth Zephrim ne'",
        " nagog. Partik aloy partik frae i",
        " eyominathraq n' toyl. Berik azuth",
        " n' nagog. Charlaq gimle n' maluk",
        " Zephrim qork."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                      This must be the parchment",
        "<ce>                     _questgiver_ sent you to find."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                      As you read the final word,",
        "<ce>                      a frigid blast almost whirls",
        "<ce>                      the paper out of your hands."
      ]
    }
  ]
};
