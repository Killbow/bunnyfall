// Translated from vendor/dfu-quests/Quests/R0C10Y18.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y18",
  "title": "An Item on Loan",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y18.txt",
  "sheet": {
    "objectives": [
      {
        "id": "return",
        "text": "Return the _item1_ to the priest _npc1_ at __npc1_ in ___npc1_",
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "deliver",
        "text": "Take the _item2_ hidden in it to _npc2_ at __npc2_ in ___npc2_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "branches": [
      {
        "id": "thief",
        "text": "A Thieves Guild rogue says only the Guild may smuggle here, and demands the _item2_.",
        "choices": [
          {
            "id": "surrender",
            "text": "Give the _item2_ to the Guild",
            "sets": "_S.10_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and cross the Guild",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "defied",
        "text": "You crossed the Thieves Guild to its face, and the _item2_ reached _npc2_ all the same.",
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
        "text": "The _item2_ reached _npc2_, smuggled under the Thieves Guild's nose.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You gave the _item2_ to the Thieves Guild, and _questgiver_ learned not to cross it.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": 2
        },
        "failure": true
      },
      {
        "id": "failed",
        "text": "The _item2_ never reached _npc2_, and _questgiver_ has lost patience with you.",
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
      "item": "religious"
    },
    "_item2_": {
      "item": "gem"
    },
    "_questgiver_": {
      "person": "face 140 group Questor"
    },
    "_npc1_": {
      "person": "group Cleric remote"
    },
    "_npc2_": {
      "person": "face 254 group Local_3.0 female remote"
    },
    "_dummythief_": {
      "person": "faction The_Thieves_Guild remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_thief_": {
      "foe": "is Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1015 step 0 ",
        "get item _item1_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item2_ and _npc2_ clicked ",
        "give pc _reward_ ",
        "change repute with _dummythief_ by -20 ",
        "end quest "
      ]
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
      "head": "_S.03_ task:",
      "do": [
        "toting _item1_ and _npc1_ clicked ",
        "create foe _thief_ every 1 minutes 5 times with 20% success ",
        "start timer _2ndparton_ ",
        "log 1016 step 1 ",
        "get item _item2_ ",
        "say 1010 ",
        "create npc _npc2_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _1stparton_ and not _S.03_ ",
        "make _item1_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "make _item2_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "have _item2_ set _S.10_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "give item _item2_ to _thief_",
        "say 1021 ",
        "restrain foe _thief_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _thief_ ",
        "prompt 1020 yes yes no _no_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 Are you free for a few days to do me",
        "<ce>                   a little favor, %pcf? I just need",
        "<ce>                  something I borrowed brought back to",
        "<ce>                 its owner. Nothing too strenuous, and",
        "<ce>                 you'll be _reward_ gold pieces richer.",
        "<ce>                         A tempting offer, eh?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      That's too bad. Well, I'll",
        "<ce>                      just hire someone else then."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    %oth, that's the spirit! I have",
        "<ce>                  this _item1_ I borrowed from my good",
        "<ce>                             friend _npc1_,",
        "<ce>                          a priest in __npc1_",
        "<ce>                           of ___npc1_. It's",
        "<ce>                   somewhat of a rush to get it back",
        "<ce>                        to %g2 -- %g needs it in",
        "<ce>                     =1stparton_ days. So please do",
        "<ce>                    hurry. Thank you for this, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     Didn't I say to hurry, %pcf?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Ah, good. The _item2_ is as",
        "<ce>                    exquisite as I'd been told. Fine",
        "<ce>                    work, %pcf. Here's your _reward_",
        "<ce>                    gold for your speed and silence."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's been lots of traffic to and from __npc1_. Wonder what's going on.",
        "<--->",
        "_npc1_ has been looking for %g3 _item1_, but I didn't even know %g liked those things."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I wonder how long __npc1_ has been used as a smuggling station. It's a scandal.",
        "<--->",
        "They were smuggling gems in _item1_s. It seems so obvious now, don't you think?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Funny. I know there was a shipment of _item1_s to __npc1_ but they didn't seem right.",
        "<--->",
        "___npc2_ is said to be a hotbed of _item2_ smuggling. Must be well-disguised."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Look who's back. You understand I couldn't tell you about the gem, don't you?",
        "<--->",
        "Well, if it isn't %pcf. Great job with that gem smuggling business, my friend."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      That was no small quest you",
        "<ce>                          failed, %pcf. Maybe",
        "<ce>                       I can forgive you in time.",
        "<ce>                                 Maybe."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                Oh good, my _item1_'s back. Thank you,",
        "<ce>                      %pcf. But there seems to be",
        "<ce>                       something stuck in it. Oh,",
        "<ce>                   I see ... this stone. Would you be",
        "<ce>                 good enough to bring this pebble over",
        "<ce>                           to _questgiver_'s",
        "<ce>                        friend, _npc2_, over at",
        "<ce>                          __npc2_ in ___npc2_?",
        "<ce>                  I believe %g has your gold, but you",
        "<ce>                          better hurry. _npc2_",
        "<ce>                   runs out of patience if %g has to",
        "<ce>                   wait longer than =2ndparton_ days."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_",
        " of ___questgiver_ has sent me",
        " to bring a _item1_ to a priest in",
        " ___npc1_, a certain",
        " =npc1_ named _npc1_",
        " I'll find in __npc1_ if I",
        " get there in =1stparton_ days or",
        " less."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " There was a _item2_ hidden",
        " in the _item1_. For the",
        " _reward_ gold I was promised, I have to",
        " deliver the _item2_ to a third party",
        " in ___npc2_, _npc2_ of",
        " __npc2_. I have =2ndparton_ days",
        " to accomplish this."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                        Here in %reg, only the",
        "<ce>                      Thieves Guild is allowed to",
        "<ce>                     smuggle. I guess _questgiver_",
        "<ce>                    thought %g was above the rules.",
        "<ce>                     %G was wrong. You're going to",
        "<ce>                       give me that _item2_, and",
        "<ce>                     _questgiver_ is going to learn",
        "<ce>                        not to cross the Thieves",
        "<ce>                    Guild. Do it, or I'll kill you."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      You tell everyone you know",
        "<ce>                      not to mess with the Thieves",
        "<ce>                      Guild. Now get out of here."
      ]
    }
  ]
};
