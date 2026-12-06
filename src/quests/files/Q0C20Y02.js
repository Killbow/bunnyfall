// Translated from vendor/dfu-quests/Quests/Q0C20Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C20Y02",
  "title": "An Expensive Purchase",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C20Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "buy",
        "text": "Get the _magicitem_ from _other_ of ==other_ in ___other_",
        "done": {
          "any": [
            {
              "task": "_pchasitem_"
            },
            {
              "item": "_magicitem_"
            }
          ]
        },
        "mark": "_other_"
      },
      {
        "id": "price",
        "text": "Come back to _other_ with 1000 gold pieces for the _magicitem_",
        "optional": true,
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "any": [
            {
              "task": "_pchasitem_"
            },
            {
              "item": "_magicitem_"
            }
          ]
        }
      },
      {
        "id": "bring",
        "text": "Bring the _magicitem_ to _questgiver_ in ___questgiver_",
        "open": {
          "any": [
            {
              "task": "_pchasitem_"
            },
            {
              "item": "_magicitem_"
            }
          ]
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _magicitem_ is rent and boiled in the coven's tub, and its spell is woven.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _magicitem_ never reached ==questgiver_.",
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
      "item": "gem"
    },
    "_magicitem_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "face 112 group Questor anyInfo 1011"
    },
    "_other_": {
      "person": "factiontype Knightly_Guard remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1025 step 0 ",
        "create npc _other_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _magicitem_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked _other_ and at least 1000 gold otherwise do _S.07_ ",
        "get item _magicitem_ ",
        "say 1010 "
      ]
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _magicitem_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "say 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   Thou art friend to ==questgiver_,",
        "<ce>                          this we know. But to",
        "<ce>                   help thee, a spell must be woven,",
        "<ce>                    a spell that first must destroy",
        "<ce>                     before it createth. Wilt thou",
        "<ce>                       bring to us a _magicitem_",
        "<ce>                     for our brew, so thou might be",
        "<ce>                       blessed by its ruination?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   Too employed art thou to do this",
        "<ce>                   task, even knowing its importance?",
        "<ce>                   Unfortunate for ==questgiver_, and",
        "<ce>                      unfortunate for thee, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        The _magicitem_ we need",
        "<ce>                   is held by ==other_. We require it",
        "<ce>              before the day has dawned =1stparton_ times.",
        "<ce>                  ==other_ can be found in ___other_.",
        "<ce>                           Ask after _other_.",
        "<ce>                   Let the gods and spirits guide thy",
        "<ce>                              feet, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        The _magicitem_, %pcf.",
        "<ce>                           Hast thou forgot?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Ah, there is the _magicitem_ we",
        "<ce>                 need for our spell. Quickly, sisters,",
        "<ce>                   rend it and rip it and boil it in",
        "<ce>                     a covered tub. Here have we a",
        "<ce>                       lump of _reward_ for thee,",
        "<ce>                        %pcn, to thank thee for",
        "<ce>                          thy speed and valor."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Remember that time when the Witches transformed our old %t into a snail?",
        "<--->",
        "The only thing worse than meeting ==questgiver_ is invoking their ire."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I heard a howl in the woods last night. I'd say the Witches are on a rampage.",
        "<--->",
        "Smell that sour smell in the breeze? That means ==questgiver_ are angry."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They say ==questgiver_ have been celebrating the completion of some scheme.",
        "<--->",
        "You can get drunk on the smell in the air. A blessing from happy witches."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Dost thou like thy _reward_, %pcf? It suits thee, I think."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   Hast thou forgot the _magicitem_?",
        "<ce>                      %oth, 'tis too late now. But",
        "<ce>                  the ==questgiver_ art disappointed,",
        "<ce>                          %pcf. Truly, we are."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                       The _magicitem_ you want?",
        "<ce>                         Yours for a thousand.",
        "<ce>                        Very good, here you go."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "She is a very wise woman of ==questgiver_.",
        "<--->",
        "She's a woman not to be trifled with from ==questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                        I ain't givin' up this",
        "<ce>                          _magicitem_ for less",
        "<ce>                         than 1000 gold pieces.",
        "<ce>                        And I'm only willin' ta",
        "<ce>                       do that for ==questgiver_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ==questgiver_ has sent me",
        " off to get a _magicitem_",
        " held by ==other_, by",
        " a =other_ named _other_",
        " in ___other_. I have",
        " =1stparton_ days to get the",
        " _magicitem_ and get back to",
        " ___questgiver_."
      ]
    }
  ]
};
