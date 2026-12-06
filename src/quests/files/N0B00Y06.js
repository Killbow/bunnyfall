// Translated from vendor/dfu-quests/Quests/N0B00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B00Y06",
  "title": "Mummy Wrappings",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B00Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "wrappings",
        "text": "Take fresh wrappings off the mummy =mummy_ in ___mondung_",
        "done": {
          "any": [
            {
              "item": "_wrappings_"
            },
            {
              "task": "_reward_"
            }
          ]
        },
        "mark": "_mondung_",
        "reread": "fb1025i"
      },
      {
        "id": "bring",
        "text": "Bring the wrappings to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_wrappings_"
        },
        "done": {
          "task": "_reward_"
        },
        "reread": "fb1025i"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_qgiver_ has superlatively fresh mummy wrappings for the potion.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The wrappings never reached _qgiver_.",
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
    "_wrappings_": {
      "item": "mummy_wrappings"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon0"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_mummy_": {
      "foe": "is Mummy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "place foe _mummy_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "toting _wrappings_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "take _wrappings_ from pc",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked item _wrappings_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "injured _mummy_ ",
        "give item _wrappings_ to _mummy_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     %oth, is there anything more",
        "<ce>             exasperating than the discovery that the mummy",
        "<ce>               wrappings you were planning on using in a",
        "<ce>              potion have gone all sort-of green? I could",
        "<ce>               use the Guild's wrappings, but the recipe",
        "<ce>              specifically calls for \"superlatively fresh",
        "<ce>             mummy wrappings,\" whatever that means. I don't",
        "<ce>              suppose you'd be willing to scare me up some",
        "<ce>               cloth off a mummy I know has more wrapping",
        "<ce>                     than it knows what to do with?",
        "                                     <--->",
        "<ce>                  Recipes are a daft business, %pct.",
        "<ce>               I'm working on a formula that calls for a",
        "<ce>                  \"goodly piece of =mummy_.\" What is a",
        "<ce>                   =mummy_? An herb? A mineral? Well,",
        "<ce>              I've researched the matter and found =mummy_",
        "<ce>             is a mummy. Imagine that. And this particular",
        "<ce>                  mummy is right here in %reg. Could I",
        "<ce>              talk you into going to its tomb and grabbing",
        "<ce>            a piece of =mummy_ for, say, _gold_ gold pieces?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                           Oh, %oth. I know",
        "<ce>                     it's not a swing by the local",
        "<ce>                     general store, but I had hoped",
        "<ce>                      for a little enthusiasm and",
        "<ce>                          adventurous whatnot."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Jolly good, %pct. It'll be",
        "<ce>                     worth _gold_ gold to you. Now",
        "<ce>                    this mummy's tomb is not too far",
        "<ce>                   away at all, so it shouldn't take",
        "<ce>                 you any longer than =queston_ days to",
        "<ce>                   get there, make your grab, and get",
        "<ce>                     back. Remember, it's got to be",
        "<ce>                   fresh -- preferably off its body.",
        "<ce>                   The name of the place is something",
        "<ce>                           like ___mondung_.",
        "<ce>                    It's sure to be gruesome there.",
        "<ce>                    You might want to bring a sword",
        "<ce>                     or some such thing. Well, good",
        "<ce>                            luck, young %ra."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Now that is a lovely piece of",
        "<ce>                      wrapping. Thanks awfully. I",
        "<ce>                    believe we agreed on _gold_ gold",
        "<ce>                              pieces, yes?"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "=mummy_ in ___mondung_ is supposedly all that's left of an ancient %t of %reg.",
        "<--->",
        "=mummy_ was supposedly a %t in ancient %reg who was too wicked to die."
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
        "=mummy_'s reign in %reg began before the First Era and ended with you.",
        "<--->",
        "_qgiver_ finally can finish %g3 potion thanks to =mummy_'s contribution."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How are you, %pcf? I hope you aren't coming down with Mummy Rot or anything."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     I needed that wrapping, %pcf.",
        "<ce>                  It's very annoying to need something",
        "<ce>                            and not have it."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the Mages Guild",
        " in ___qgiver_ has sent me to",
        " ___mondung_ to grab some",
        " wrappings off of a mummy",
        " named =mummy_. I have",
        " =queston_ days to complete this quest."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        You find the wrappings",
        "<ce>                             that _qgiver_",
        "<ce>                         wanted you to get from",
        "<ce>                                =mummy_."
      ]
    }
  ]
};
