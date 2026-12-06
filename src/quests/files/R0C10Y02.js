// Translated from vendor/dfu-quests/Quests/R0C10Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y02",
  "title": "Gold Smuggling",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the gold bar to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "return",
        "text": "Bring the _item2_ back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "branches": [
      {
        "id": "robber",
        "text": "A spellsword offers to relieve you of the heavy gold bar and let you go.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the gold bar",
            "sets": "_S.09_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and fight on",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "defied",
        "text": "You fought off the spellsword who wanted the gold, and the _item2_ came home to _questgiver_.",
        "on": {
          "all": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "delivered",
        "text": "The gold reached _contact_, and the _item2_ came home to _questgiver_.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You let a spellsword relieve you of the gold bar, and the exchange never happened.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The exchange ran out of time, and _questgiver_ has no use for you.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_item1_": {
      "item": "gold_bar"
    },
    "_item2_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "face 76 group Questor"
    },
    "_contact_": {
      "person": "face 80 group Local_3.0 remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_thief_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1010 step 0 ",
        "get item _item1_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item2_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _1stparton_ and not _npcclicked_ ",
        "when _2ndparton_ ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _item1_ and _contact_ clicked ",
        "start timer _2ndparton_ ",
        "log 1011 step 1 ",
        "get item _item2_ saying 1030 "
      ]
    },
    {
      "head": "until _npcclicked_ performed:",
      "do": [
        "create foe _thief_ every 5 minutes 5 times with 25% success "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "variable _pchasitem2_",
      "do": []
    },
    {
      "head": "yes task:",
      "do": [
        "have _item1_ set _S.09_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "give item _item1_ to _thief_",
        "say 1021",
        "restrain foe _thief_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _thief_ ",
        "prompt 1020 yes yes no _no_ "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _queston_ or _pcgetsgold_ ",
        "make _item2_ permanent ",
        "make _item1_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I need someone to bring an item to a",
        "<ce>                    contact of mine in ___contact_.",
        "<ce>               You will receive an item in return. If you",
        "<ce>             bring that item back to me, I will be happy to",
        "<ce>                 reward you with _reward_ gold pieces.",
        "<ce>                             Do you agree?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                No? What a shame. I was prepared to be",
        "<ce>                            quite generous."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Very good. Take this bar of gold",
        "<ce>                  and bring it to a certain =contact_",
        "<ce>                   called _contact_ in a place called",
        "<ce>                       __contact_ in ___contact_.",
        "<ce>             You will need to move quickly. If you are not",
        "<ce>                   at __contact_ in =1stparton_ days,",
        "<ce>                       _contact_ will leave, and",
        "<ce>               none of us will be happy. Especially you.",
        "<ce>                   Very well, good luck to you, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                You either haven't started yet or else",
        "<ce>              you've come to apologize your failure. Have",
        "<ce>                      you, %pcf? Well, I am indeed",
        "<ce>                disappointed, gravely disappointed. Your",
        "<ce>               ineptitude has complicated matters. Well,",
        "<ce>              I suppose I'll know better next time, shan't",
        "<ce>                      I? Get a move on, %pcf. Now."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Excellent, %pcf, you've returned",
        "<ce>                   with my _item2_ as promised. Your",
        "<ce>             valor and bravery are great indeed. I am sure",
        "<ce>             we will appreciate your further service in the",
        "<ce>                        near future. Thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>   There was this =contact_ here recently asking if I'd seen a %ra.",
        "                                     <--->",
        "<ce>   Some =contact_ was looking for a %ra with a _item1_ a while back."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>              Well, _questgiver_ is, I've heard, furious",
        "<ce>                         at some %ra mercenary.",
        "                                     <--->",
        "<ce>             _questgiver_ is still relying on mercenaries",
        "<ce>                    and I've heard %g's been burned."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>               I hear that _questgiver_ finally got some",
        "<ce>                           _item2_ %g needed.",
        "                                     <--->",
        "<ce>        _questgiver_ has been singing the praises of a certain",
        "<ce>                             %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello again, my young friend. I haven't forgotten your services.",
        "<--->",
        "Ah, %pcf. It's a pleasure to see you again."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                       Why, it's the inept %ra.",
        "<ce>               You have a lot of nerve coming back here.",
        "                                     <--->",
        "<ce>                      Well, if it isn't the inept",
        "<ce>                      courier. Why don't you crawl",
        "<ce>                             away now, hmm?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "_questgiver_",
        " of ___questgiver_ sent me to a",
        " contact _contact_ of ___contact_",
        " to deliver a bar of gold to this",
        " =contact_'s base in __contact_.",
        " The gold needs to be in %g3 hands in",
        " =1stparton_ days for me to get my due",
        " reward."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        "I delivered the gold to",
        " _contact_, who gave me a _item2_",
        " to take back to _questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      That gold bar must be quite",
        "<ce>                       heavy. How about I relieve",
        "<ce>                      you of it? Just hand it over",
        "<ce>                          and I'll let you go."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                     Such a brave little courier.",
        "<ce>                      I'll be sure to tell all my",
        "<ce>                      friends how helpful you can",
        "<ce>                              be to them."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     Ah, you must be the courier.",
        "<ce>                    Excellent, excellent.  Now, take",
        "<ce>                   this _item2_ back to _questgiver_",
        "<ce>            immediately, and %g will reward you as promised.",
        "<ce>                  A pleasure doing business with you,",
        "<ce>                                 %pcf!"
      ]
    }
  ]
};
