// Translated from vendor/dfu-quests/Quests/K0C00Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y03",
  "title": "Smuggling",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Smuggle the _item_ to _contact_ at _conhouse_ in __conhouse_ within =queston_ days, and stay clear of the guard",
        "done": {
          "task": "_reward_"
        },
        "fail": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_S.11_"
            },
            {
              "task": "_deed_"
            }
          ]
        },
        "mark": "_conhouse_"
      },
      {
        "id": "ambush",
        "text": "Get past the knight lying in wait at _conhouse_",
        "optional": true,
        "open": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_S.08_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_deed_"
            },
            {
              "foeDead": "_guard_"
            }
          ]
        },
        "mark": "_conhouse_"
      },
      {
        "id": "letter",
        "text": "Or give the _item_ to _contact2_ at __contact2_ in ___contact2_",
        "optional": true,
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.11_"
        }
      }
    ],
    "branches": [
      {
        "id": "knight",
        "text": "The knight waiting at _conhouse_ will let you go if you hand over the _item_.",
        "choices": [
          {
            "id": "hand",
            "text": "Hand over the _item_ and walk away",
            "sets": "_deed_"
          },
          {
            "id": "fight",
            "text": "Refuse, and fight",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "delivered",
        "text": "The _item_ reached _contact_, and the gold is yours.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "cleared",
        "text": "_contact2_ took the _item_ off your hands and buried your part in the botched run.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "none"
      },
      {
        "id": "surrendered",
        "text": "You gave the _item_ up to the law at _conhouse_ and walked away.",
        "on": {
          "task": "_deed_"
        },
        "pay": "none",
        "legal": 3,
        "failure": true
      },
      {
        "id": "kept",
        "text": "You were too late to deliver, and the _item_ is still in your pack.",
        "on": {
          "task": "_S.14_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The _item_ never reached its buyer.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Merchants"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_item_": {
      "item": "drug"
    },
    "_letter_": {
      "item": "letter used 1011"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "face 1 group Innkeeper remote"
    },
    "_contact2_": {
      "person": "group Innkeeper remote"
    },
    "_conhouse_": {
      "place": "remote house2"
    },
    "_2letter_": {
      "clock": "03:20 06:40"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_guard_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _contact_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "pick one of _whip_ _S.02_ ",
        "legal repute -10",
        "place npc _contact_ at _conhouse_ "
      ]
    },
    {
      "head": "variable _traveltime_",
      "do": []
    },
    {
      "head": "_whip_ task:",
      "do": [
        "pc at _conhouse_ set _S.04_ ",
        "start timer _2letter_ "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "hide npc _contact_ ",
        "place foe _guard_ at _conhouse_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "injured _guard_ ",
        "prompt 1015 yes _deed_ no _no_ "
      ]
    },
    {
      "head": "_deed_ task:",
      "do": [
        "take _item_ from pc",
        "give item _item_ to _guard_ ",
        "say 1016 ",
        "restrain foe _guard_ "
      ]
    },
    {
      "head": "_2letter_ task:",
      "do": [
        "_letter_ used do _S.08_ ",
        "give pc _letter_ notify 1012 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "log 1013 step 1 "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _gold_ ",
        "legal repute +10",
        "end quest "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "toting _item_ and _contact2_ clicked "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.10_ and _whip_ ",
        "say 1014 ",
        "legal repute +10",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _queston_ and _S.14_ ",
        "say 1017 ",
        "make _item_ permanent "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "have _item_ set _S.14_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.14_",
      "do": []
    },
    {
      "head": "variable _no_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  You wouldn't have any problem doing",
        "<ce>                 a bit of smuggling for me, would you,",
        "<ce>                      %pcf? There's a possibility",
        "<ce>                 of risk, but a certainty of profit for",
        "<ce>                    both of us. Your share would be",
        "<ce>                  _gold_ gold pieces. What do you say?",
        "                                     <--->",
        "<ce>                 Smuggling is a nasty word, isn't it?",
        "<ce>                  I prefer to say I need some legally",
        "<ce>                   ambiguous stuff brought to a place",
        "<ce>                  where some elements will welcome it,",
        "<ce>                   and others, the law specifically,",
        "<ce>                         will not. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      We never met then. Remember",
        "<ce>                              that, %pcf.",
        "                                     <--->",
        "<ce>                       In that case, I will deny",
        "<ce>                           ever meeting you."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Grand. Here's the scheme, %pcf.",
        "<ce>                I have a little side business exporting",
        "<ce>                         _item_ to __conhouse_,",
        "<ce>                but my regular agents are being watched",
        "<ce>                 by the %t's guard. If you can get the",
        "<ce>                        _item_ into __conhouse_",
        "<ce>                     to a place called _conhouse_,",
        "<ce>                     my client _contact_ will give",
        "<ce>                you the _gold_ gold pieces I mentioned.",
        "<ce>                Don't talk to any lawmen while you have",
        "<ce>                      the _item_ and don't fail to",
        "<ce>                  get to _conhouse_ in =queston_ days,",
        "<ce>                  or I'll make it my life business to",
        "<ce>                    destroy your reputation with the",
        "<ce>                 government, the underworld, and anyone",
        "<ce>                 else I can think of. But I'm sure you",
        "<ce>                  won't fail me. Good luck, my child.",
        "<ce>                          Make _qgiver_ proud."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Jolly nerve-wracking sitting here,",
        "<ce>                       waiting for you, %pcf. Ah,",
        "<ce>                     the _item_. Good quality this.",
        "<ce>                  Here, here's the _gold_ gold pieces.",
        "<ce>                      Good doing business with you",
        "<ce>                             and _qgiver_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The _item_ smuggling between ___qgiver_ and __conhouse_ is a %reg disgrace.",
        "<--->",
        "The %t has vowed to do something about the _item_ smuggling spree."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They'll never be able to end the _item_ smuggling in %reg. Too much demand.",
        "<--->",
        "%rt %rn has appointed _qgiver_ special enforcer in the war against smuggling."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "_contact_ tells me you arrived just fine. For that, I thank you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               Maybe you betrayed me, maybe you're just",
        "<ce>                  a bad smuggler. Either way, sod off."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ___qgiver_ has given me some",
        " _item_ to smuggle into __conhouse_.",
        " The name of my contact there is",
        " _contact_ and %g will",
        " be waiting at _conhouse_",
        " there. Naturally, I'll need to",
        " watch out for the city guards",
        " in this enterprise. I have =queston_ days",
        " to get there."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Dear %pcf,",
        " ",
        "      You have been set up. _contact_",
        " is not at _conhouse_. A knight",
        " named =guard_ is waiting there",
        " to ambush you. If you want to get rid of",
        " that _item_, bring it to me",
        " at __contact2_ here in",
        " ___contact2_.",
        " ",
        " ",
        " _contact2_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                           A letter has been",
        "<ce>                        slipped into your hands."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I received a letter from someone by the name of",
        " _contact2_, saying that",
        " _conhouse_ is a trap. I",
        " have been offered the option of giving",
        " the _item_ to this _contact2_",
        " at %g3 inn in ___contact2_,",
        " __contact2_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                   Ah, you received my letter. Good",
        "<ce>                    thing for you. There was a nasty",
        "<ce>                   situation brewing and I'd hate to",
        "<ce>                     have you caught up in it. I'll",
        "<ce>                          take that _item_ in",
        "<ce>                    return for my services clearing",
        "<ce>                      up your involvement in this",
        "<ce>                       botched smuggling scheme.",
        "<ce>                          No need to thank me."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                   Wait a minute, kid. We don't want",
        "<ce>                       you. Just _qgiver_ and the",
        "<ce>                      _item_. Hand it over and you",
        "<ce>                       can get out of here, okay?",
        "                                     <--->",
        "<ce>                  Listen, kid, nothing personal. Just",
        "<ce>                          gimme the _item_ and",
        "<ce>                       I'll tell my boss you got",
        "<ce>                              away. Deal?"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                         Yer a smart kid. Now,",
        "<ce>                            get outta here."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                        _qgiver_ isn't going to",
        "<ce>                    be happy about you holding on to",
        "<ce>                        the _item_, but it's too",
        "<ce>                      late to deliver it anywhere.",
        "<ce>                       You might be able to sell",
        "<ce>                            it somewhere ..."
      ]
    }
  ]
};
