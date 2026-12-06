// Translated from vendor/dfu-quests/Quests/P0A01L00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0A01L00",
  "title": "The Rite of Acceptance",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0A01L00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay =monster_, the vampire of a lesser bloodline lodged in ___mondung_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "meet",
        "text": "Find _questgiver_, a =questgiver_, at __questgiver_ in ___questgiver_",
        "open": {
          "task": "_mondead_"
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
        "mark": "_questgiver_"
      }
    ],
    "branches": [
      {
        "id": "rite",
        "text": "_questgiver_ offers you the ring that marks %vam's own.",
        "choices": [
          {
            "id": "ring",
            "text": "Take the ring of %vam",
            "sets": "_qlkeep_"
          },
          {
            "id": "oath",
            "text": "Take no ring, and swear the blood-oath instead",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "ring",
        "text": "You wear the ring of %vam, and the family has made you its own.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "oath",
        "text": "You took no ring: the blood-oath binds you to %vam closer than any ring could.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "_questgiver_ waited, and left __questgiver_ before you came.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_reward_": {
      "item": "ring"
    },
    "_letter_": {
      "item": "letter used QuestorOffer"
    },
    "_questgiver_": {
      "person": "factiontype Vampire_Clan remote anyInfo 1010 rumors 1011"
    },
    "_mondung_": {
      "place": "remote dungeon0"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.06_ ",
        "give pc _letter_ notify 1020 ",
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
        "killed 1 _monster_ ",
        "say 1030 ",
        "create npc _questgiver_ "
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
      "head": "_readletter_ task:",
      "do": [
        "reveal _mondung_ readmap",
        "log 1015 step 0 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "start timer _1stparton_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Dear %pcn,",
        " ",
        "    For some time, we have watched you. In fact,",
        " we have watched you since you received the unholy",
        " blessing of vampirism. You have had your odd",
        " and awkward moments, but we are not displeased",
        " with the vampire you have become.",
        "    The time has come for you to learn of your",
        " heritage, the proud lineage of %vam,",
        " the greatest of the vampiric bloodlines. To",
        " prove your allegiance, however, we require a",
        " sacrifice.",
        "     There is a haunt nearby where lodges a",
        " member of a lesser bloodline. Go to the place",
        " called ___mondung_, and slay =monster_,",
        " this foul insult to our race. When the deed",
        " is completed, come to __questgiver_ in",
        " ___questgiver_ and find me. I am instantly",
        " recognizable: look for a =questgiver_.",
        "     I will wait for =1stparton_ days,",
        " %pcf. After that time, I will leave.",
        " I hope we do not miss one another.",
        " ",
        "<ce>                              _questgiver_"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called!"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    Look, I don't want to be rude,",
        "<ce>                     but I'm expecting someone, so",
        "<ce>                            just shove off."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Excellent, %pcf. You'll make",
        "<ce>                 a fine member of %vam. Welcome to the",
        "<ce>                  family.  I am known as _questgiver_.",
        "<ce>                    %vam will continue to watch your",
        "<ce>                 progress, and we may contact you from",
        "<ce>                    time to time on family business.",
        "<ce>                  Here is a ring that marks you as one",
        "<ce>                                 of us."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They say ___mondung_ is inhabited again by someone or something.",
        "<--->",
        "There's some weird =questgiver_ over at __questgiver_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Thank %god that weird =questgiver_ left __questgiver_.",
        "<--->",
        "It seems that ___mondung_ has been abandoned once again."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Lots of people are wondering what could have possibly slain a _monster_.",
        "<--->",
        "Wonder whether that _monster_ was killed by something much worse than it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called. Not sposed to be."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called. Not sposed to be."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "_questgiver_?  Never heard of %g2.  Does %g live around here?"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "That =questgiver_ is a mentor of the vampiric bloodline, %vam.",
        "<--->",
        "_questgiver_ is a proud and capable member of %vam bloodline."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I received a letter from",
        " a member of my \"family.\"",
        " I have been told to slay a \"member",
        " of a lesser bloodline,\" presumably",
        " not one of %vam, in a",
        " place called ___mondung_.",
        " Then I am to go to ___questgiver_",
        " to __questgiver_ and see",
        " a =questgiver_ by the",
        " name of _questgiver_",
        " before %g leaves in =1stparton_",
        " days."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                     A gaunt, pale child hands you",
        "<ce>                       a letter then darts away."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                      You have slain the vampire",
        "<ce>                               =monster_."
      ]
    }
  ]
};
