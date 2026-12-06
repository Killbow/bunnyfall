// Translated from vendor/dfu-quests/Quests/C0B00Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B00Y14",
  "title": "Hunt for Undead",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B00Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "bless",
        "text": "Take the holy water to _priest_ in __priest_ of ___priest_ for the final blessing",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.08_"
        }
      },
      {
        "id": "slay",
        "text": "Slay the undead haunting ___mondung_ and sprinkle the holy water on its remains",
        "done": {
          "task": "_S.07_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The undead of ___mondung_ is slain, and the holy water keeps its spirit from returning.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The undead creature still haunts ___mondung_.",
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
    "_I.00_": {
      "item": "item class 10 subclass 4"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_priest_": {
      "person": "group Cleric remote"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 17 range 1 5"
    },
    "_monster1_": {
      "foe": "is Zombie"
    },
    "_monster2_": {
      "foe": "is Mummy"
    },
    "_monster3_": {
      "foe": "is Ghost"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _qtime_ ",
        "reveal _mondung_ ",
        "get item _I.00_ ",
        "pick one of _S.05_ _S.05_ _S.04_ ",
        "pick one of _S.00_ _S.01_ _S.02_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "place foe _monster1_ at _mondung_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "place foe _monster2_ at _mondung_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "place foe _monster3_ at _mondung_ "
      ]
    },
    {
      "head": "_qtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "log 1021 step 0 ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "log 1020 step 0 "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster1_ ",
        "killed 1 _monster2_ ",
        "killed 1 _monster3_ ",
        "say 1060 ",
        "have _I.00_ set _S.09_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _mondead_ and _S.09_ and not _S.10_ ",
        "take _I.00_ from pc ",
        "say 1061 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "toting _I.00_ and _priest_ clicked ",
        "get item _I.00_ ",
        "say 1051 "
      ]
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.09_ and not _S.08_ and _S.04_ "
      ]
    },
    {
      "head": "_clickqgiver_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _clickqgiver_ and _S.07_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _S.07_ and _clickqgiver_ ",
        "say 1003",
        "clear _clickqgiver_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               %pct, I have a dangerous mission for you.",
        "<ce>              I will tell you up front it involves slaying",
        "<ce>                   a rather powerful undead creature.",
        "<ce>                   Are you still willing to undertake",
        "<ce>                      this task for __questgiver_?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Well, I certainly cannot blame you.",
        "<ce>                      I myself would not dare it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Your courage honors our order, %pcf.",
        "<ce>                   We wish to begin cleansing a place",
        "<ce>                    called ___mondung_.  Long ago it",
        "<ce>                    was one of our temples, but its",
        "<ce>                  desecrated corridors are now haunted",
        "<ce>                  by some undead apparition.  You must",
        "<ce>                 slay this unquiet spirit and sprinkle",
        "<ce>                 its body with this specially prepared",
        "<ce>                 holy water.  If you have not returned",
        "<ce>                in =qtime_ days I will burn incense for",
        "<ce>                your departed soul and send someone else",
        "<ce>                 to avenge you.  May %god go with you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   %pct, if you did not wish to help",
        "<ce>                    cleanse ___mondung_, you should",
        "<ce>                        have told me so before."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Praise %god, you have returned safely!",
        "<ce>                    Our seers already reported that",
        "<ce>                    the evil within ___mondung_ had",
        "<ce>                   been cleansed.  You have done well",
        "<ce>                    in the service of __questgiver_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "__questgiver_ is planning to restore ___mondung_ to its former glory."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>It looks like the evil within ___mondung_ is too strong for __questgiver_",
        "<ce>                             to drive out."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce> __questgiver_ sent one of their order to begin cleansing ___mondung_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>       Greetings, %pcf.  Your foray into ___mondung_ was a great",
        "<ce>                              help to us."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        What can I do for you?  You failed me when I asked you",
        "<ce>             for help with the evil spirit of ___mondung_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_ of __questgiver_",
        " in ___questgiver_ has sent me",
        " to slay an undead creature haunting",
        " ___mondung_.  %G gave me a vial",
        " of specially prepared holy water",
        " which I must sprinkle on the monster's",
        " body in order to prevent its spirit",
        " from returning.  I have =qtime_ days",
        " to return to _questgiver_ or %g",
        " will have to send someone else."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " _questgiver_ of __questgiver_",
        " in ___questgiver_ has sent me",
        " to slay an undead creature haunting",
        " ___mondung_.  First, however, I",
        " must visit _priest_ in __priest_",
        " of ___priest_, who will place the",
        " final blessing on a vial of specially",
        " prepared holy water.  I need to sprinkle",
        " it on the monster's body in order to",
        " prevent its spirit from returning to",
        " ___mondung_.  I have =qtime_ days",
        " to return to _questgiver_ or %g",
        " will have to send someone else."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                Ah, wait, I am so forgetful these days!",
        "<ce>                 You first need to take the holy water",
        "<ce>                      to _priest_, of __priest_ in",
        "<ce>                  ___priest_.  %G will place the final",
        "<ce>                            blessing on it."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                   _priest_ takes the vial from you",
        "<ce>                  without a word.  %G gravely blesses",
        "<ce>                    it, then you.  %G hands it back",
        "<ce>                    and returns to %g3 meditations."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                      \"I am =monster1_!  You may",
        "<ce>                       slay my material form, but",
        "<ce>                       I will always return to my",
        "<ce>                       home here in ___mondung_!\""
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                    As you sprinkle the holy water",
        "<ce>                      over =monster1_'s remains, a",
        "<ce>                     despairing wail echoes through",
        "<ce>                     the dark halls of ___mondung_,",
        "<ce>                    slowly fading into the distance."
      ]
    }
  ]
};
