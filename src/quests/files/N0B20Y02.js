// Translated from vendor/dfu-quests/Quests/N0B20Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B20Y02",
  "title": "Protect an Honored Mage",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B20Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "guard",
        "text": "Guard _sleepingmage_ in the _magesguild_ through the three hours of the trance",
        "done": {
          "all": [
            {
              "task": "_S.12_"
            },
            {
              "not": {
                "task": "_S.04_"
              }
            }
          ]
        },
        "fail": {
          "task": "_S.04_"
        },
        "mark": "_magesguild_"
      },
      {
        "id": "assassins",
        "text": "Stop the assassins sent to kill _sleepingmage_",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_magesguild_"
      },
      {
        "id": "flee",
        "text": "Survive the bounty hunters the Guild sends after you",
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "task": "_talisman_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The assassins are dead, and _sleepingmage_ passed safely into the Aetherius.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "slain",
        "text": "You killed _sleepingmage_, and the Guild named you an oath-breaker.",
        "on": {
          "task": "_talisman_"
        },
        "pay": "none",
        "failure": true,
        "standing": {
          "The_Mages_Guild": -5
        }
      },
      {
        "id": "failed",
        "text": "_sleepingmage_ disappeared, and you were meant to be guarding him.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_magicitem_": {
      "item": "magic_item"
    },
    "_sleepingmage_": {
      "person": "face 5 faction The_Mages_Guild male local"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_magesguild_": {
      "place": "local magery"
    },
    "_oneday_": {
      "clock": "1.03:00"
    },
    "_S.09_": {
      "clock": "7.00:00"
    },
    "_S.12_": {
      "clock": "03:00"
    },
    "_F.00_": {
      "foe": "is 3 Nightblade"
    },
    "_mage_": {
      "foe": "is Mage"
    },
    "_F.02_": {
      "foe": "is 2 Assassin"
    },
    "_F.03_": {
      "foe": "is Knight"
    },
    "_F.04_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _oneday_ ",
        "start timer _S.12_ ",
        "log 1010 step 0 ",
        "create npc at _magesguild_ ",
        "place npc _sleepingmage_ at _magesguild_ "
      ]
    },
    {
      "head": "variable _oneday_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "create foe _F.00_ every 55 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _F.00_ saying 1011 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 3 _F.00_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _sleepingmage_ say 1012 ",
        "hide npc _sleepingmage_ ",
        "change repute with _sleepingmage_ by -10 ",
        "cast Spell_Shield spell on _mage_ ",
        "cast Spell_Absorption spell on _mage_ ",
        "place foe _mage_ at _magesguild_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when not _S.12_ and not _S.04_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _S.03_ and _S.12_ and not _S.04_ ",
        "give pc _magicitem_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _mage_ ",
        "create foe _F.03_ every 30 minutes 10 times with 10% success ",
        "create foe _F.04_ every 2 minutes 5 times with 50% success ",
        "create foe _F.02_ every 25 minutes 10 times with 10% success ",
        "start timer _S.09_ ",
        "change repute with _sleepingmage_ by -50 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _mage_ saying 1013 "
      ]
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _F.02_ saying 1014 ",
        "injured _F.03_ saying 1014 ",
        "injured _F.04_ saying 1030 "
      ]
    },
    {
      "head": "_talisman_ task:",
      "do": [
        "when _S.07_ and _S.09_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "hide npc _sleepingmage_ "
      ]
    },
    {
      "head": "until _S.12_ performed:",
      "do": [
        "pc at _magesguild_ set _S.01_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        I am _qgiver_, servant",
        "<ce>                     to the mighty _sleepingmage_.",
        "<ce>                       I have been instructed to",
        "<ce>                     find guild members to protect",
        "<ce>                      %g2 while %g lies in a spell",
        "<ce>                    trance. _sleepingmage_ suspects",
        "<ce>                        that a rival of %g3 may",
        "<ce>                       send assassins to slay %g2",
        "<ce>                         while %g is helpless.",
        "<ce>                    %G will give you an ensorcelled",
        "<ce>                              _magicitem_",
        "<ce>                          if the assassins are",
        "<ce>                 stopped. Will you take up this quest?",
        "                                     <--->",
        "<ce>                     It is a very great honor, my",
        "<ce>                            dear %pcf, to be",
        "<ce>                       selected to aid the famous",
        "<ce>                          _sleepingmage_, whom",
        "<ce>                   I trust you have heard of before.",
        "<ce>                     Yes, %g has specifically asked",
        "<ce>                     for you to guard %g2 while %g",
        "<ce>                   sleeps. Obviously, a mage of such",
        "<ce>                    standing has enemies jealous of",
        "<ce>                    %g3 enormous power. I trust you",
        "<ce>                        will accept this honor?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Hmmm. Guild members are",
        "<ce>                      normally more helpful. I am",
        "<ce>                        sure _sleepingmage_ will",
        "<ce>                             remember this."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    As I expected.  _sleepingmage_",
        "<ce>                is just beginning his three-hour trance,",
        "<ce>                 so you must guard _magesguild_ during",
        "<ce>                 that time and protect him while he is",
        "<ce>                 vulnerable. At the end of his trance,",
        "<ce>                he will be transported to the Aetherius.",
        "<ce>                  Once he is safe, the Guild will send",
        "<ce>                       someone with your reward."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   A young woman in deep blue robes",
        "<ce>                          bows low before you.",
        "<ce>                                    ",
        " \"The Guild sends its compliments on a",
        " job well done. _sleepingmage_",
        " is most grateful.  Here is the",
        " _magicitem_ %g promised.\""
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_sleepingmage_ is a legend in ___sleepingmage_.",
        "<--->",
        "_sleepingmage_ has been resting after casting a powerful spell."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Something happened to _sleepingmage_ while %g slept. I think %g may be dead.",
        "<--->",
        "_sleepingmage_ disappeared. No one knows if %g's alive or dead."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_sleepingmage_ awoke after %g3 long sleep, good as new.",
        "<--->",
        "_sleepingmage_ was attacked while %g slept, but %g was defended by a guard."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "For what you've done for _sleepingmage_, of course, I'm happy to help you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    _sleepingmage_ has disappeared,",
        "<ce>                    and you were to guard %g2, %pcf.",
        "<ce>                     I have nothing to say to you.",
        "<ce>                        At least, nothing nice."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt: ",
        " I agreed to protect",
        " _sleepingmage_ at",
        " the _magesguild_ while",
        " %g lies helpless in a trance.",
        " I must guard %g2 for 3 hours",
        " starting immediately."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    Stand aside, apprentice whelp!",
        "<ce>                   We mean to cut down _sleepingmage_",
        "<ce>                     before he can awaken. Move or",
        "<ce>                        we'll cut you down, too."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                     Fool! You should know better",
        "<ce>                      than to disturb a mage in a",
        "<ce>                      spell trance. You shall pay",
        "<ce>                       for this! Leave this guild",
        "<ce>                      hall now. I will bring this",
        "<ce>                       matter before the Circle."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      If you kill me, you will be",
        "<ce>                     thrown out of the Mages Guild!",
        "<ce>                        Leave now or suffer the",
        "<ce>                             consequences."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                     I claim bounty on this oath-",
        "<ce>                      breaker to the Mages Guild,",
        "<ce>                    for the death of _sleepingmage_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     Alert the Archmagister!  This",
        "<ce>                %ra assassin has killed _sleepingmage_!",
        "<ce>                   Bar the doors!  To arms, to arms!"
      ]
    }
  ]
};
