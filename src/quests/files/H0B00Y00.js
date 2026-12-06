// Translated from vendor/dfu-quests/Quests/H0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "H0B00Y00",
  "title": "A Powerful Spirit",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/H0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "cleanse",
        "text": "Destroy the unclean spirit haunting ___mondung_, a holy place of Mara",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The shrine at ___mondung_ is clean again, and no hand of Mara's was raised to do it.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The spirit still haunts ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_wraith_": {
      "foe": "is Wraith"
    },
    "_ghost_": {
      "foe": "is Ghost"
    },
    "_zombie_": {
      "foe": "is Zombie"
    },
    "_mummy_": {
      "foe": "is Mummy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "pick one of _S.05_ _S.06_ _S.07_ _S.08_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _mummy_ saying 1020 ",
        "killed 1 _ghost_ saying 1020 ",
        "killed 1 _wraith_ saying 1020 ",
        "killed 1 _zombie_ saying 1020 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _ghost_ at _mondung_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _mummy_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _zombie_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _wraith_ at _mondung_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              The whole philosophy of the Benevolence of",
        "<ce>                 Mara forbids us to harm another living",
        "<ce>                creature willingly. We do, however, have",
        "<ce>                a situation that unfortunately calls for",
        "<ce>                direct and fatal action. If we agreed to",
        "<ce>              pay you _reward_ gold, would you be prepared",
        "<ce>                  to destroy an unclean spirit that is",
        "<ce>                  haunting one of our sacred shrines?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  It is an assignment of considerable",
        "<ce>                 danger, but I'm disappointed that you",
        "<ce>                       will not even consider it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 There is an abandoned temple, not too",
        "<ce>                   far from here called ___mondung_.",
        "<ce>               It has been sacred to our Benevolence for",
        "<ce>                centuries. We do not worship there, but",
        "<ce>             we attempt to keep it free of evil influence.",
        "<ce>                Unfortunately, the spirit that haunts it",
        "<ce>                is too powerful for us to repel. If you",
        "<ce>                  are not back in =1stparton_ days, we",
        "<ce>               will assume that you have failed and send",
        "<ce>               the Maran Knights instead. Obviously, your",
        "<ce>                  reward will then be forfeit. Go with",
        "<ce>                      the blessing of the Goddess."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       Why do you linger, %pcf?",
        "<ce>                The spirit still desecrates our temple."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 You have done a great service to the",
        "<ce>                       Benevolence of Mara, %pcf.",
        "<ce>                     A favor that will not soon be",
        "<ce>                  forgotten. Enjoy your _reward_ gold",
        "<ce>                           -- you deserve it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That ___mondung_ has always been creepy. Now it's supposed to be haunted.",
        "<--->",
        "As far as I'm concerned, leave the haunt alone. No one goes near it anyway."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I wish they had just left ___mondung_ alone. Now the wraith's out here with us.",
        "<--->",
        "Typical. They chase the ghosts out to where they can do real harm."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "You know, even with ___mondung_ free of ghosts, I ain't going there.",
        "<--->",
        "The Benevolence of Mara's happy that their ___mondung_ is clean again."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "After trudging through ___mondung_ for us, the least I can do is say hello."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "___mondung_ is still cursed with spirits, damn you, %pcf!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ asked me to",
        " rid ___mondung_, a holy",
        " place for the Benevolence of Mara,",
        " of a haunting spirit of some sort.",
        " I have =1stparton_ days to cleanse",
        " ___mondung_ of its haunt."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                  \"My spirit will now rest at peace.\"",
        "<ce>                     ___mondung_ has been cleansed."
      ]
    }
  ]
};
