// Translated from vendor/dfu-quests/Quests/00B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "00B00Y00",
  "title": "The Price of Knowledge",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/00B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill =monster_, the School's renegade _monster_, in the hideout, ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to the School of Julianos in ___questgiver_ for your pay",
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
        "text": "=monster_ is dead, and what the School knows is the School's to share again.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=monster_ still keeps the School's secrets.",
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
      "place": "remote dungeon9"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "place foe _monster_ at _mondung_ "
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
        "killed 1 _monster_ saying 1031 "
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
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>      We have but one rule at the School of Julianos -- knowledge",
        "<ce>        is to be shared. Unfortunately, we have a former member",
        "<ce>        of our order who has forsaken this rule and needs to be",
        "<ce>        punished. If we offered you _reward_ gold pieces, would",
        "<ce>        you pursue and slay this erstwhile member of our School?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>       Disappointing. Well, we'll find someone else doubtlessly."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Good. The prodigal one is a",
        "<ce>                      nightblade called =monster_",
        "<ce>                who has taken refuge in %g3 laboratory,",
        "<ce>                      ___mondung_. If you have not",
        "<ce>             returned in =1stparton_ days with _monster_'s",
        "<ce>      blood on your hands, we will assume you have failed or have",
        "<ce>                       joined =monster_ and your",
        "<ce>        reward will be forfeited to someone who will not fail. I",
        "<ce>          trust I've made myself clear. Good luck and goodbye."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "While that nightblade lives, I am not interested in chatting on any subject, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           Very nice, %pcf.",
        "<ce>              Very nice indeed. Here is your _reward_ gold",
        "<ce>                  pieces. We are very grateful to you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I hear there's a nightblade in ___mondung_, selling spells for money.",
        "<--->",
        "Renegade spellcasters are very dangerous. I hope they get that _monster_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=monster_ has supposedly moved on, still selling spells for money.",
        "<--->",
        "I hear the School of Julianos has unleashed the Knights Mentor after someone."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They finally got that _monster_. You can't have undisciplined mages loose.",
        "<--->",
        "Pity about them catching that _monster_. I hear he had a lot of juicy dirt."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>              You're %pcn. Good job with that =monster_,",
        "<ce>                you remember, the renegade spellcaster?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                Hmmph. You really blew that job to slay",
        "<ce>            the renegade spellcaster =monster_, didn't you?"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The School of Julianos in ___questgiver_",
        " has hired me to kill a prodigal",
        " _monster_ of their temple,",
        " =monster_. I have =1stparton_ days to",
        " get to %g3 hideout, ___mondung_,",
        " and back to the School."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                       You have slain =monster_.",
        "<ce>                       The School will be proud."
      ]
    }
  ]
};
