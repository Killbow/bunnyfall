// Translated from vendor/dfu-quests/Quests/L0B20Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B20Y02",
  "title": "A Knight Without Honor",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B20Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the knight without honor in his fortress, ___mondung_",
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
        "text": "The caddish knight has entered the hereafter, insulting _damsel_ to the last.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The knight still lives, and the damsel's contract goes unanswered.",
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
    "_damsel_": {
      "person": "face 2 group Group_6.0 female local"
    },
    "_mondung_": {
      "place": "remote dungeon2"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_monster1_": {
      "foe": "is Knight"
    },
    "_monster2_": {
      "foe": "is Warrior"
    },
    "_monster3_": {
      "foe": "is Spellsword"
    },
    "_monster4_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "pick one of _S.06_ _S.07_ _S.08_ _S.09_ "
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
        "killed 1 _monster4_ saying 1021 ",
        "killed 1 _monster3_ saying 1021 ",
        "killed 1 _monster2_ saying 1021 ",
        "killed 1 _monster1_ saying 1021 "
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
        "place foe _monster1_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _monster2_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _monster3_ at _mondung_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "place foe _monster4_ at _mondung_ "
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
        "<ce>                 Ah, here's something to appeal to the",
        "<ce>                        romantic in you, %pcf: a",
        "<ce>                    caddish knight has besmeared the",
        "<ce>                 honor of a fair damsel and refuses to",
        "<ce>                  fight any who would defend her. The",
        "<ce>                 poor girl did the only thing she could",
        "<ce>                 do, and now we have some accounting to",
        "<ce>                   do. You're interested, I take it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     No? I would have thought this",
        "<ce>                    would be your good cheer. Well,",
        "<ce>                     we have plenty more accounters",
        "<ce>                     with a soft spot for corrupted",
        "<ce>                                wenches."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                As I thought. We think the knight does",
        "<ce>                 not yet know about the contract, being",
        "<ce>                 deeply entrenched in a fortress called",
        "<ce>                      ___mondung_. Obviously, this",
        "<ce>                 ill-bred warrior doesn't want to make",
        "<ce>                this too easy on us. Well, the contract",
        "<ce>             calls for the accounting to be in =1stparton_",
        "<ce>                  days and for you to report back here",
        "<ce>                      within that time. Go to it,",
        "<ce>                 %pcf. Defend that poor soiled damsel."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    I don't hear the thanks of our",
        "<ce>                   client, so I take it the knight's",
        "<ce>                    still among the living. Hurry up",
        "<ce>                     and fix that oversight, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    So the rogue knight has entered",
        "<ce>                the hereafter, yes? Perhaps in his next",
        "<ce>                 incarnation he will have the wisdom to",
        "<ce>                  keep his sword sheathed. Well done,",
        "<ce>                            as usual, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That soldier is one mangy mutt, I'll tell you. No honor whatsoever.",
        "<--->",
        "I hear that lady tried to seduce the knight and failed. That's why she's upset."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That warrior has moved on to new lands to corrupt their gentle womenfolk.",
        "<--->",
        "The soldier has left ____questgiver_ like a hurricane, leaving broken hearts behind."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That soldier got what was coming to %g2 if you ask me. What a cad!",
        "<--->",
        "Good that someone isn't afraid to defend a damsel. Damned abominable rogue."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I'd be enchanted to help the knight-slayer any way I can."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   What makes you think that I'd be",
        "<ce>                    interested in talking with a %ra",
        "<ce>                     who can't even slay one lousy",
        "<ce>                    knight? Leave my sight at once."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_, of The Dark Brotherhood",
        " in ___questgiver_, has sent me to",
        " ___mondung_ to find and slay a knight.",
        " The deed is to be done in =1stparton_ days."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                       \"Tell _damsel_...that she",
        "<ce>                     can share soiled...honor with",
        "<ce>                       every farmboy...in %reg,\"",
        "<ce>                  says the knight as you account him.",
        "<ce>                    The contract has been fulfilled."
      ]
    }
  ]
};
