// Translated from vendor/dfu-quests/Quests/R0C10Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y01",
  "title": "Contraband Trade",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _item_ to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      }
    ],
    "branches": [
      {
        "id": "thief",
        "text": "A nightblade wants the _item_. The Guild says you have it, and the price of refusing is a slow death.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the _item_",
            "sets": "_S.07_"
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
        "text": "You refused the Guild's nightblade, and the _item_ reached _contact_ all the same.",
        "on": {
          "all": [
            {
              "task": "_npcclicked_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": -2
        }
      },
      {
        "id": "delivered",
        "text": "The _item_ reached _contact_, and the reward was as liberal as promised.",
        "on": {
          "task": "_npcclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You gave the _item_ up to the Guild's nightblade, and _questgiver_'s reward was forfeit.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": 2
        },
        "failure": true
      },
      {
        "id": "failed",
        "text": "The _item_ never reached _contact_, and _questgiver_'s reward was forfeit.",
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
      "item": "ruby"
    },
    "_item_": {
      "item": "ruby"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "group Local_3.0 remote"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_delay_": {
      "clock": "00:30"
    },
    "_thief_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _thief_ every 5 minutes 5 times with 25% success ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "variable _pchasitem_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _reward_ ",
        "start timer _delay_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "have _item_ set _S.07_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _thief_ ",
        "prompt 1020 yes yes no _no_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "give item _item_ to _thief_",
        "say 1021",
        "restrain foe _thief_ "
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _queston_ or _delay_ ",
        "make _item_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  If you want work, I am looking for",
        "<ce>                  someone to take a special _item_ to",
        "<ce>                  an acquaintance of mine. The reward",
        "<ce>                 will be extremely liberal. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Really? Too busy, perhaps. That is a shame."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Excellent. Here's the _item_.",
        "<ce>                    Now, _contact_ needs to have it",
        "<ce>                   in ___contact_ in =queston_ days.",
        "<ce>               That ought to be just enough time, I hope.",
        "<ce>                    You will recognize _contact_ --",
        "<ce>                  go to a place called __contact_ and",
        "<ce>                       just look for a =contact_.",
        "<ce>                        Good luck and thank you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>             %pcf, you had better get busy with our little",
        "<ce>                              arrangement."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, good to see you %pcf. And the",
        "<ce>                 _item_ too. Excellent. Here's a little",
        "<ce>               trinket for your trouble. I hope you like",
        "<ce>                      red. Take care of yourself."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_questgiver_ is still in the smuggling business, I hear.",
        "<--->",
        "There's been an extraordinary increase in smuggling lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone found a very lovely _item_ around here recently.",
        "<--->",
        "I hear _questgiver_ is mad as hell at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some =contact_ was just here, waving around some _item_.",
        "<--->",
        "Some jewelry store has reported the theft of a big ruby, I hear."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, %pcf. I hope you're keeping that ruby safe, my friend.",
        "<--->",
        "Hello again, my young friend."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   I guess you've come to apologize",
        "<ce>                   for that botched smuggling affair.",
        "<ce>                         Apology not accepted.",
        "                                     <--->",
        "<ce>                      You're the %ra who couldn't",
        "<ce>                   even accomplish a simple delivery,",
        "<ce>                    eh? Why would I waste my breath",
        "<ce>                                on you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "_questgiver_",
        " asked me to deliver a _item_ to a contact",
        " in ___contact_ called _contact_.",
        " I need to have the _item_ delivered to %g2 at",
        " __contact_ in =queston_",
        " days or my reward will be forfeit."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       Hand over da gem. I knows",
        "<ce>                      ya got it. Da guild says so.",
        "<ce>                      If ya don't, I gots ta kill",
        "<ce>                             ya real slow."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      How purdy. Now scram before",
        "<ce>                           I changes my mind."
      ]
    }
  ]
};
