// Translated from vendor/dfu-quests/Quests/L0B30Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B30Y03",
  "title": "Contract on a Mage",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B30Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account the wizard who never leaves the Mages Guild of __mondung_",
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
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The hated wizard died in the Mages Guild's own hall. You may keep that grin.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": -3
        }
      },
      {
        "id": "failed",
        "text": "The sorcerer still lives.",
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
    "_mondung_": {
      "place": "remote magery"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_monster1_": {
      "foe": "is Sorceror"
    },
    "_monster2_": {
      "foe": "is Battle_mage"
    },
    "_monster3_": {
      "foe": "is Mage"
    },
    "_monster4_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1020 step 0 ",
        "pick one of _week_ _plot_ _time_ _vend_ "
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
        "killed 1 _monster1_ ",
        "killed 1 _monster3_ ",
        "killed 1 _monster2_ ",
        "killed 1 _monster4_ ",
        "say 1011 "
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
      "head": "_week_ task:",
      "do": [
        "place foe _monster4_ at _mondung_ "
      ]
    },
    {
      "head": "_plot_ task:",
      "do": [
        "place foe _monster3_ at _mondung_ "
      ]
    },
    {
      "head": "_time_ task:",
      "do": [
        "place foe _monster2_ at _mondung_ "
      ]
    },
    {
      "head": "_vend_ task:",
      "do": [
        "place foe _monster1_ at _mondung_ "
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
        "<ce>                  I recognize your expression, %pcf.",
        "<ce>                 You are growing arrogant, egotistical,",
        "<ce>                and vain. It's wonderful to see. Still,",
        "<ce>                 you need to exercise your humility and",
        "<ce>                  take on an assignment with dangerous",
        "<ce>                   political connotations. We have a",
        "<ce>                  contract on a high-ranking member of",
        "<ce>                  the Mages Guild. Are you up for it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Then strike that giddy grin",
        "<ce>                        from your face until you",
        "<ce>                         develop some bravery."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    You don't disappoint me, %pcf.",
        "<ce>                   Yes, we have been asked to account",
        "<ce>                   this wizard, who by the way is no",
        "<ce>                 sparkcaster. To make matters a little",
        "<ce>                   more interesting, this mage never",
        "<ce>                 leaves the Mages Guild -- so you must",
        "<ce>                   run the risk of disturbing several",
        "<ce>                  dozen of the best, most destructive",
        "<ce>                  spellcasters in the realm. You will",
        "<ce>                find the sorcerer in the Mages Guild in",
        "<ce>                        ___mondung_. The contract",
        "<ce>                     is valid for =1stparton_ days,",
        "<ce>                     and then you must be back and",
        "<ce>                     this wizard must be dead. Fair",
        "<ce>                   luck to thee and may her infernal",
        "<ce>                    highness Mephala guide thy hand",
        "<ce>                               and foot."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       The sorcerer still lives,",
        "<ce>                          %pcf. Do not fail in",
        "<ce>                            this assignment."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  The proud accounter returns, hands",
        "<ce>                  drenched with the blood of the hated",
        "<ce>                     wizard. You have accomplished",
        "<ce>                        something now, %pcf. You",
        "<ce>                    have a reason to be proud. Enjoy",
        "<ce>                    your _reward_ gold pieces, %pcf.",
        "<ce>                     And you can keep that grin on",
        "<ce>                               your face."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Things are quiet at the Mages Guild. Makes me think of a sleeping dragon.",
        "<--->",
        "Sometime somebody's gonna do something about that wicked sorcerer."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 Well, the mage left the Mages Guild,",
        "<ce>              but I'm sure we'll see that scoundrel again.",
        "                                     <--->",
        "<ce>               Much more excitement than the Mages Guild",
        "<ce>                 usually gets with that wizard leaving."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I think the Mages Guild is as relieved as everyone else at the mage's death.",
        "<--->",
        "If you ask me, that wizard was a bad influence on the Mages Guild anyway."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "That __mondung_ must have been a wretched place, %pcf. How lovely."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  You left that mage alive and still",
        "<ce>                   you think you deserve my time. You",
        "<ce>                     are egotistical indeed, %pcf."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " My latest quarry from the Dark Brotherhood is a wizard",
        " at the Mages Guild of __mondung_.",
        " The mage must be dead and I, back",
        " with the Brotherhood in ___questgiver_,",
        " in =1stparton_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       You have slain the mage.",
        "<ce>                     The Brotherhood will be proud."
      ]
    }
  ]
};
