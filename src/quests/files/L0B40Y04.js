// Translated from vendor/dfu-quests/Quests/L0B40Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B40Y04",
  "title": "Concerns of a Noble",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B40Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account _knight_ at _mondung_ in ___mondung_. _knight_ is no pampered princeling.",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "any": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "payment",
        "text": "Your client sits a step nearer the throne. Your fee: in gold, or as a royal debt to the Brotherhood?",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold, as contracted",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Let the debt stand, for a royal debtor is worth more than gold",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "fee",
        "text": "_knight_ will never rule, and the fee is yours.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard",
        "standing": {
          "The_Host_of_the_Horn": -2
        }
      },
      {
        "id": "debt",
        "text": "_knight_ will never rule, and a royal of ___mondung_ now owes the Brotherhood.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Dark_Brotherhood": 4,
          "The_Host_of_the_Horn": -2
        }
      },
      {
        "id": "failed",
        "text": "_knight_ lives, and may yet worm a way to the throne.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_knight_": {
      "person": "face 5 faction The_Host_of_the_Horn male remote"
    },
    "_mondung_": {
      "place": "remote palace"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_F.00_": {
      "foe": "is Spellsword"
    },
    "_F.01_": {
      "foe": "is Knight"
    },
    "_F.02_": {
      "foe": "is Warrior"
    },
    "_F.03_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1020 step 0 ",
        "pick one of _S.06_ _S.07_ _S.08_ _onehour_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _F.01_ saying 1021 ",
        "killed 1 _F.02_ saying 1021 ",
        "killed 1 _F.03_ saying 1021 ",
        "killed 1 _F.00_ saying 1021 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _F.01_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _F.02_ at _mondung_ "
      ]
    },
    {
      "head": "_onehour_ task:",
      "do": [
        "place foe _F.03_ at _mondung_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 This little excursion is not for just",
        "<ce>                  anyone, but I feel you'd enjoy the",
        "<ce>                 challenge of the experience. We have",
        "<ce>                a client who wants to call accounts on",
        "<ce>                    a member of the royal family of",
        "<ce>                       ___mondung_. When I heard",
        "<ce>                  that, I thought of you. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Oh, well. Probably wise, but it",
        "<ce>                      does smack a little of ...",
        "<ce>                        dare I say, cowardice?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 I just knew you could not resist this",
        "<ce>                    one. Fair warning, your target,",
        "<ce>                  _knight_ is no pampered princeling.",
        "<ce>                  The client is also one of the royal",
        "<ce>                family, worried that _knight_ is going",
        "<ce>                 to worm a way to the throne. And from",
        "<ce>                 what I've heard, %g has the power to",
        "<ce>                  do just that. Our client wants %g2",
        "<ce>               extinct in =1stparton_ days. We will give",
        "<ce>                     you that time to account and",
        "<ce>                      return to make your report.",
        "<ce>                   May Mephala walk with you, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   I don't know who you think you've",
        "<ce>                    killed, but it wasn't _knight_.",
        "<ce>                 Get your butt over to the palace and",
        "<ce>                    do what we were contracted for."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Beautiful, %pcf, truly. Brings",
        "<ce>                 tears to these weary eyes. As lovely",
        "<ce>                  an accounting as I've ever seen. I",
        "<ce>                  feel like writing a poem. Why don't",
        "<ce>                you take your _reward_ gold pieces and",
        "<ce>                   get the hell out of here so I can",
        "<ce>                  write a ballad about it? Seriously,",
        "<ce>                         I'm very proud, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I know what I'm talking about. _knight_ is going to be our next ruler.",
        "<--->",
        "Someday _knight_ is going to be our ruler. Then we'll know real tyranny."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_knight_ left the court for a while, but %g'll be back. That's for certain.",
        "<--->",
        "And the royal opera continues. I wonder what made _knight_ leave court."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They ought to declare it a %reg holiday. _knight_ death day! Hooray!",
        "<--->",
        "I can't help but be suspicious about _knight_'s sudden death. Too convenient."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I'm still thinking about that knight's accounting. It was truly sublime, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 I know it was a difficult assignment.",
        "<ce>                Nigh impossible. But still, you failed,",
        "<ce>                 and I have no tolerance for failure."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " My latest contract for the Dark Brotherhood",
        " in ___questgiver_ is a noble at _mondung_,",
        " in ___mondung_, by the name of",
        " _knight_. The deed must be",
        " done in =1stparton_ days."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                     \"I could...have been your...",
        "<ce>                    next...ruler,\" moans _knight_.",
        "<ce>                   The contract has been fulfilled."
      ]
    }
  ]
};
