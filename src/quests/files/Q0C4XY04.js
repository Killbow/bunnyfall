// Translated from vendor/dfu-quests/Quests/Q0C4XY04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C4XY04",
  "title": "The Daedra's Heart",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C4XY04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "heart",
        "text": "Slay a seducer, daedroth, fire or frost daedra in ___mondung_ and take its heart",
        "done": {
          "any": [
            {
              "item": "_heart_"
            },
            {
              "task": "_qlask_"
            }
          ]
        },
        "mark": "_mondung_",
        "reread": "fb1025i"
      },
      {
        "id": "bring",
        "text": "Bring the heart to _questgiver_ in ___questgiver_ while it still beats",
        "open": {
          "any": [
            {
              "item": "_heart_"
            },
            {
              "task": "_qlask_"
            }
          ]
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
        },
        "reread": "fb1025i"
      }
    ],
    "branches": [
      {
        "id": "payment",
        "text": "The heart still beats, and the witches ask what you will have for it.",
        "choices": [
          {
            "id": "keep",
            "text": "The _reward_ they promised",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Nothing, as a gift for your dear aunts",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "The heart went into the coven's pot still beating, and the _reward_ is yours.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "gift",
        "text": "The heart went into the coven's pot still beating. It was a gift to your dear aunts, who will not forget it.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "No daedra's heart reached the coven's pot in time.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_reward_": {
      "item": "malachite"
    },
    "_heart_": {
      "item": "daedra_heart"
    },
    "_questgiver_": {
      "person": "group Questor anyInfo 1011"
    },
    "_mondung_": {
      "place": "remote dungeon8 anyInfo 1012"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_seducer_": {
      "foe": "is Daedra_seducer"
    },
    "_daedroth_": {
      "foe": "is Daedroth"
    },
    "_firedaedra_": {
      "foe": "is Fire_daedra"
    },
    "_F.03_": {
      "foe": "is Frost_daedra"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1015 step 0 ",
        "pc at _mondung_ set _exitstarter_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _heart_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked item _heart_ say 1040 "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "variable _qgclicked_",
      "do": []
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
      "head": "_S.06_ task:",
      "do": [
        "injured _firedaedra_ ",
        "give item _heart_ to _firedaedra_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _F.03_ ",
        "give item _heart_ to _F.03_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _seducer_ ",
        "give item _heart_ to _seducer_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _daedroth_ ",
        "give item _heart_ to _daedroth_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when not _S.11_ and _exitstarter_ ",
        "create foe _seducer_ every 15 minutes 7 times with 10% success ",
        "create foe _F.03_ every 20 minutes 6 times with 30% success ",
        "create foe _firedaedra_ every 18 minutes 5 times with 25% success ",
        "create foe _daedroth_ every 12 minutes 5 times with 20% success "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.06_ or _S.07_ or _S.09_ or _S.08_ ",
        "clear _S.10_ "
      ]
    },
    {
      "head": "variable _exitstarter_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 ==questgiver_ must once again call on",
        "<ce>                 thy kindness and might. We require a",
        "<ce>                 heart of a daedra for our spellcraft",
        "<ce>                    but the heart must be recently",
        "<ce>                    plucked and by thou. Wilt thou",
        "<ce>                     find and murder a daedra for",
        "<ce>                           your dear aunts?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       No? Oh, sorrowful night."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    The Goddess smiles on us, %pcn,",
        "<ce>                 for there is a dungeon near that has",
        "<ce>                   a daedric infestation. Any daedra",
        "<ce>                   heart will do but that of a Lord,",
        "<ce>                   for theirs is putrid with worms.",
        "<ce>                        Go thou to ___mondung_,",
        "<ce>                           %pcn, slay for us",
        "<ce>                   a daedra and bring it before the",
        "<ce>                      sun sets =1stparton_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                           The heart, %pcn,",
        "<ce>                           is in ___mondung_",
        "<ce>                       in the breast of a daedra.",
        "<ce>                         Look not for it here."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Look, see how it still steams and",
        "<ce>                            beats in %pcn's",
        "<ce>                  bloody hand! Into the brackish soup",
        "<ce>                  it goes, before it loses heat. Ah,",
        "<ce>                         %pcn, take thee this",
        "<ce>                       _reward_ for thy trouble.",
        "<ce>                   Thou art good to us poor witches."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The daedra of ___mondung_ must be up to something. What a congregation!",
        "<--->",
        "%god has cursed us. Why else would the daedra have fallen on ___mondung_?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Praise %god, the daedra have left ___mondung_. I couldn't sleep for nights!",
        "<--->",
        "The daedra left ___mondung_ as mysteriously as they arrived. Good riddance I say."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "When the stars darken like last night, it is to mark the death of a daedra.",
        "<--->",
        "Did you hear music in the woods last night? The witches must be celebrating."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Friend to the ==questgiver_, how goes it with thee and thy _reward_?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   We had hoped for a heart for our",
        "<ce>                       stew, %pcf. If thou wert",
        "<ce>                  too busy, thou should have told us.",
        "<ce>                    Plans were made that had to be",
        "<ce>                    destroyed. Thou art our friend,",
        "<ce>                       but still ... sad are we."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_questgiver_ is a =questgiver_ and one of ==questgiver_.",
        "<--->",
        "She's one of the witches who makes her home in %reg."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "I heard that ___mondung_ is a vampire lair.",
        "<--->",
        "The night folk live in ___mondung_. They never come out in the day.",
        "<--->",
        "___mondung_? Isn't that an orc stronghold?",
        "<--->",
        "Undead wander the halls of ___mondung_. I'd stay away from it."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ==questgiver_ has sent me to",
        " ___mondung_ to take the heart of",
        " a daedra from any seducer, daedroth,",
        " fire, or frost daedra I come across.",
        " The heart must be back in ___questgiver_",
        " in =1stparton_ days or less."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  You pluck a perfect heart from the",
        "<ce>                        still-quivering corpse."
      ]
    }
  ]
};
