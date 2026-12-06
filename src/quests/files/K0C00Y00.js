// Translated from vendor/dfu-quests/Quests/K0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y00",
  "title": "An Object Lesson",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _mitem_ from _competitor_'s store, _storehouse_ in __storehouse_",
        "done": {
          "item": "_mitem_"
        },
        "mark": "_storehouse_"
      },
      {
        "id": "note",
        "text": "Leave _qgiver_'s note anywhere inside _storehouse_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_storehouse_"
      },
      {
        "id": "deliver",
        "text": "Bring the _mitem_ to _qgiver_ in ___qgiver_ within =2storehouse_ days",
        "open": {
          "item": "_mitem_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "fail": {
          "task": "_S.09_"
        }
      },
      {
        "id": "offer",
        "text": "Or sell the _mitem_ to _competitor_ in ___competitor_ for a _gem_",
        "optional": true,
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_S.09_"
        },
        "fail": {
          "task": "_gimme_"
        }
      }
    ],
    "branches": [
      {
        "id": "trade",
        "text": "_competitor_ offers a _gem_ for the _mitem_ you stole.",
        "choices": [
          {
            "id": "sell",
            "text": "Sell the _mitem_ to _competitor_",
            "sets": "_S.09_"
          },
          {
            "id": "refuse",
            "text": "Refuse, for the _mitem_ is _qgiver_'s",
            "sets": "_gimme_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "sold",
        "text": "You sold the _mitem_ to _competitor_ for a _gem_, and _qgiver_ was left with nothing.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "betrayal",
        "standing": {
          "The_Merchants": -3
        }
      },
      {
        "id": "loyal",
        "text": "You turned down _competitor_'s _gem_ and brought the _mitem_ home to _qgiver_.",
        "on": {
          "all": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_gimme_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "The_Merchants": 3
        }
      },
      {
        "id": "done",
        "text": "_qgiver_ has the _mitem_, and _competitor_ has the note.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _mitem_ never reached _qgiver_ in time.",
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
    "_letter_": {
      "item": "letter used 1011"
    },
    "_mitem_": {
      "item": "magic_item"
    },
    "_reward_": {
      "item": "gold"
    },
    "_letter10_": {
      "item": "letter used 1012"
    },
    "_gem_": {
      "item": "gem"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_competitor_": {
      "person": "group Group_5.0 remote"
    },
    "_storehouse_": {
      "place": "remote generalstore"
    },
    "_2storehouse_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.05_": {
      "clock": "16:40 1.09:20"
    },
    "_F.00_": {
      "foe": "is 2 Warrior"
    },
    "_knight_": {
      "foe": "is Knight"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    },
    "_F.03_": {
      "foe": "is 2 Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _mitem_ at _storehouse_ ",
        "log 1010 step 0 ",
        "get item _letter_ ",
        "pc at _storehouse_ set _S.04_ ",
        "start timer _2storehouse_"
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _mitem_ and _qgiver_ clicked ",
        "give pc _reward_ ",
        "change repute with _qgiver_ by +10 ",
        "change repute with _competitor_ by -10 ",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "dropped _letter_ at _storehouse_ ",
        "start timer _S.05_ ",
        "stop timer _2storehouse_"
      ]
    },
    {
      "head": "_2storehouse_ task:",
      "do": [
        "make _mitem_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _knight_ every 8 minutes 2 times with 10% success ",
        "create foe _battlemage_ every 7 minutes 2 times with 10% success ",
        "create foe _F.00_ every 10 minutes 1 times with 10% success ",
        "create foe _F.03_ every 9 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "give pc _letter10_ notify 1013 "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting _mitem_ and _competitor_ clicked ",
        "prompt 1014 yes _S.09_ no _gimme_ "
      ]
    },
    {
      "head": "_gimme_ task:",
      "do": [
        "get item _mitem_ ",
        "say 1016 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "get item _gem_ ",
        "say 1015 ",
        "make _gem_ permanent ",
        "change repute with _competitor_ by +5 ",
        "change repute with _qgiver_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_qgclick2_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclick2_ and not _pcgetsgold_",
        "say 1003",
        "clear _clearclick_ _qgclick2_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>          Perhaps you would be the right choice for a little",
        "<ce>          employment I have in mind. A competitor of mine has",
        "<ce>           usurped a contract of mine and has entered into an",
        "<ce>           illegal, or at least immoral trading relationship.",
        "<ce>          I want to correct this situation and send a message",
        "<ce>                  to discourage _competitor_'s further",
        "<ce>          encroachments. This may mean that someone will have",
        "<ce>        to crush a few skulls. Would _reward_ gold pieces entice",
        "<ce>                       you into this employment?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     %oth, scruples make me rash."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Great. _competitor_ has a store in",
        "<ce>                 __storehouse_ called _storehouse_ and",
        "<ce>                  in it is a _mitem_ that I want you to",
        "<ce>            liberate. And, on your way out, please drop this",
        "<ce>            note off anywhere in the store. I can't resist.",
        "<ce>                 _competitor_ is going to pass that",
        "<ce>                  _mitem_ to a more secure location in",
        "<ce>               =2storehouse_ days, so you'll need to move",
        "<ce>               swiftly. If you're not back in that time,",
        "<ce>                  your gold will be forfeit. And do I",
        "<ce>                   even need to add that _storehouse_",
        "<ce>               will be guarded? Probably not. Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     This is not a charade, %pcf.",
        "<ce>                         I need this job done."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Well done indeed, %pcf. Ah yes,",
        "<ce>                   lovely, lovely _mitem_. There can",
        "<ce>                 be no doubt that this is the very same",
        "<ce>                         _mitem_ _competitor_'s",
        "<ce>                partner gave %g2 for security. You have",
        "<ce>              certainly earned your _reward_ gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "These are the days when business competition becomes particularly bloodthirsty.",
        "<--->",
        "_qgiver_ and _competitor_ are more bitter rivals than Gothryd and Akorithi."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_competitor_ is really rubbing _qgiver_'s face in %g3 newest business deal.",
        "<--->",
        "Turns out that _competitor_ is a tougher merchant than _qgiver_ could dream of."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_competitor_ has lost that contract %g worked so hard to get from _qgiver_.",
        "<--->",
        "_qgiver_ has %g3 old contract back and is happy as a well-fed harpy."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, you got me the _mitem_, so what can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I have nothing to say to the lackey of _competitor_."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_ has sent",
        " me to _storehouse_ in __storehouse_",
        " to \"liberate\" a _mitem_ stored",
        " there and drop off a note. If I can do this",
        " and get back to __qgiver_ in =2storehouse_",
        " days, I will earn _reward_ gold pieces."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "",
        " _competitor_,",
        " ",
        " ",
        " Find security for your security.",
        " ",
        " ",
        " ",
        "<ce>                            Your Dear Friend"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "                                 __competitor_",
        "                                  ___competitor_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "      I received your note. Very amusing. Now I have",
        " a proposition for you to consider. Bring me the",
        " stolen _mitem_ and I will recompense you with a",
        " _gem_. If you bring that _mitem_ to your",
        " employer, you will have made an enemy.",
        " ",
        " ",
        "<ce>                              _competitor_"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>             A young boy hands you a letter and runs away",
        "<ce>               before you have a chance to question him."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                 Do you give _competitor_ the _mitem_",
        "<ce>                       in exchange for the _gem_?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                A wise decision, %pcf. This may be the",
        "<ce>            beginning of a profitable relationship. The days",
        "<ce>                  of _qgiver_ making a profit, on the",
        "<ce>                    other hand, may well be passing."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                 I don't know why you came here then.",
        "<ce>                      Leave this place now, %pcf."
      ]
    }
  ]
};
