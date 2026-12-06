// Translated from vendor/dfu-quests/Quests/R0C11Y19.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C11Y19",
  "title": "The Emperor's Gift",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C11Y19.txt",
  "sheet": {
    "objectives": [
      {
        "id": "redeem",
        "text": "Pay _contact_ at __contact_ in ___contact_ for the pawned ring",
        "done": {
          "task": "_pchasitem2_"
        }
      },
      {
        "id": "return",
        "text": "Bring the Emperor's ring back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_pchasitem2_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "branches": [
      {
        "id": "knights",
        "text": "Armed knights want the Emperor's ring, and will take it the easy way or the hard way.",
        "choices": [
          {
            "id": "surrender",
            "text": "Give them the ring",
            "sets": "_S.09_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and fight",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "returned",
    "outcomes": [
      {
        "id": "defied",
        "text": "You fought off the knights, and the Emperor's ring is back with _questgiver_.",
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
        "id": "returned",
        "text": "The Emperor's ring is back with _questgiver_ before the Imperial agents arrive.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You gave the knights the ring, and they wanted no witness all the same.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The ring never came back to _questgiver_, and the Emperor's agents are near.",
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
      "item": "ring"
    },
    "_questgiver_": {
      "person": "face 72 group Questor"
    },
    "_contact_": {
      "person": "face 80 group Pawnbroker remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 4"
    },
    "_F.00_": {
      "foe": "is 2 Knight"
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
        "toting _item2_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item2_ permanent ",
        "make _item1_ permanent ",
        "change repute with _questgiver_ by -50 ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "_pchasitem2_ task:",
      "do": [
        "toting _item1_ and _contact_ clicked ",
        "create foe _F.00_ every 5 minutes 3 times with 35% success",
        "get item _item2_ ",
        "say 1010 "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "have _item2_ set _S.09_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "give item _item2_ to _F.00_",
        "say 1021 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _F.00_ ",
        "prompt 1020 yes yes no _no_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               I'm in rather a delicate situation, %pcf.",
        "<ce>              If I could count on your diligence and your",
        "<ce>                 silence, you could earn yourself, say,",
        "<ce>              _reward_ gold pieces profiting on my misery.",
        "<ce>                            Sound enticing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        %oth, blast, and %oth!",
        "<ce>                 I'm surrounded by apathetic lazybones!",
        "<ce>                        Nothing personal, %pcf."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Well, that's good, anyway. Not long ago,",
        "<ce>                during a time of financial stagnancy, I",
        "<ce>                pawned a ring given to me by the Emperor",
        "<ce>                  himself. I figured that Uriel Septim",
        "<ce>                 never makes it down to this corner of",
        "<ce>               the Empire, but now I hear his agents are",
        "<ce>                   in the area, and I must have that",
        "<ce>                  ring back. _contact_, of __contact_",
        "<ce>           in ___contact_, will only hold it for =1stparton_",
        "<ce>            more days.  Here's the gold to pay for the ring.",
        "<ce>                 Good luck and %god speed your journey."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        My ring, %pcf? The %god-",
        "<ce>                    forsaken ring I sent you to get?",
        "<ce>                    Where is it? If you've lost it,",
        "<ce>                    I'll have your rotten %ra hide!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               Oh good, oh good, the ring. Oh thank you,",
        "<ce>                        thank you, %pcf. Here's",
        "<ce>                  the _reward_ gold pieces I promised.",
        "<ce>                    An expensive delivery, but truly",
        "<ce>                           worth every piece."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Emperor's men don't make a big production when they come to town, I hear.",
        "<--->",
        "They're not very flashy; the Emperor's men could be here even as we speak."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I hear _questgiver_ did not have a very pleasant meeting with the Imperials.",
        "<--->",
        "For some reason, _questgiver_ is out of favor with the Emperor."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_questgiver_ entertained the Imperial statesmen in great style, I understand.",
        "<--->",
        "The Imperial statesmen were apparently very satisfied with their visit."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, hello, ring-bearer. What can I do for you?",
        "<--->",
        "You helped keep me in good standing with the Empire. Now, what can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    The Imperial emissaries didn't",
        "<ce>                 notice the ring was gone, thank %god.",
        "<ce>                 Still, you are not one of my favorite",
        "<ce>                        people right now, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                    You must be %pcf. You're lucky",
        "<ce>                 you made it when you did. I was about",
        "<ce>                 to sell the ring to a very eager third",
        "<ce>              party.  Well, if I understand correctly and",
        "<ce>                         _questgiver_ wants the",
        "<ce>                   ring before the Imperial statesmen",
        "<ce>                   arrive, you better be on your way.",
        "<ce>                      You only have a little time."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ has sent me to",
        " ___contact_ to __contact_",
        " where _contact_ is holding",
        " a ring _questgiver_",
        " pawned. I need to pay for the ring with",
        " the gold _questgiver_ gave me,",
        " and then get back to __questgiver_.",
        " All in less than =1stparton_ days."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                     Give me the ring. This can go",
        "<ce>                      easy or hard. It's really up",
        "<ce>                       to you. Either way, we get",
        "<ce>                               the ring."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      Fool. Now you will die. Did",
        "<ce>                       you really think we would",
        "<ce>                          let a witness live?"
      ]
    }
  ]
};
