// Translated from vendor/dfu-quests/Quests/O0B00Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B00Y11",
  "title": "Antique Ivory",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B00Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _heist_ from _target_ in __target_",
        "done": {
          "item": "_heist_"
        },
        "mark": "_target_"
      },
      {
        "id": "deliver",
        "text": "Bring the _heist_ to _questgiver_ at __questgiver_ within two days",
        "done": {
          "task": "_S.07_"
        }
      },
      {
        "id": "flee",
        "text": "Get out of town and hand the _heist_ to _contact_ in _safehouse_ in __safehouse_",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.12_"
        },
        "mark": "_safehouse_"
      }
    ],
    "branches": [
      {
        "id": "posse",
        "text": "A posse has run you down and demands the ivory you stole from _target_.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the ivory",
            "sets": "_yes_"
          },
          {
            "id": "refuse",
            "text": "Refuse, so they will have to take it",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "clean",
    "outcomes": [
      {
        "id": "clean",
        "text": "No fuss, no muss: the ivory is with the client and the finder's fee is with you.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "standard"
      },
      {
        "id": "delivered",
        "text": "The burglary went loud, but the ivory reached _contact_. The Guild kept its word, if not your fee.",
        "on": {
          "task": "_S.12_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": 3
        }
      },
      {
        "id": "surrendered",
        "text": "You handed the ivory to the posse and ran. The Guild's client never got it, and the Guild knows why.",
        "on": {
          "task": "_yes_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": -3
        },
        "failure": true
      },
      {
        "id": "failed",
        "text": "The ivory never reached the Guild's client.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_heist_": {
      "item": "ivory"
    },
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 44 group Questor"
    },
    "_contact_": {
      "person": "face 1 group Local_3.0 remote"
    },
    "_dummy_": {
      "person": "face 209 group Resident1 local"
    },
    "_target_": {
      "place": "local house1 anyInfo 1011 rumors 1011"
    },
    "_safehouse_": {
      "place": "remote house3"
    },
    "_time_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_S.01_": {
      "clock": "2.00:00 0 flag 1 range 0 1"
    },
    "_guard_": {
      "foe": "is Rogue"
    },
    "_posse_": {
      "foe": "is 3 Archer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _heist_ at _target_ ",
        "dialog link for location _safehouse_ person _contact_ ",
        "start timer _S.01_ ",
        "start timer _time_ ",
        "log 1020 step 0 ",
        "pc at _target_ set _S.02_ ",
        "place npc _contact_ at _safehouse_ "
      ]
    },
    {
      "head": "_time_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "until _S.02_ performed:",
      "do": [
        "clear _S.06_ _S.05_ "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _guard_ ",
        "say 1060 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 05:30 to 19:00 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.04_ and _S.02_ ",
        "create foe _guard_ every 2 minutes 6 times with 50% success "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when not _S.04_ and _S.02_ ",
        "create foe _guard_ every 10 minutes 3 times with 50% success "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting _heist_ and _questgiver_ clicked "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "killed 1 _guard_ ",
        "killed 1 _posse_ ",
        "say 1061 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when not _greklith_ and _S.07_ and not _S.01_ ",
        "give pc _reward_ ",
        "end quest"
      ]
    },
    {
      "head": "_qgtalk_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgtalk_ and not _S.07_",
        "say 1003",
        "clear _clearclick_ _qgtalk_"
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _greklith_ and _S.07_ ",
        "create foe _posse_ every 60 minutes 20 times with 50% success ",
        "log 1021 step 1 ",
        "get item _heist_ ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.10a_ task:",
      "do": [
        "when _S.07_ and _S.01_ ",
        "create foe _posse_ every 60 minutes 20 times with 50% success ",
        "log 1021 step 1 ",
        "get item _heist_ ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "toting _heist_ and _contact_ clicked ",
        "say 1051 ",
        "change repute with _questgiver_ by +2 ",
        "end quest"
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "injured _posse_ ",
        "have _heist_ set _S.18_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "give item _heist_ to _posse_ ",
        "say 1052 ",
        "restrain foe _posse_ ",
        "clear _S.10_ _S.07_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1053 "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _S.13_ and _S.08_ ",
        "say 1063 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.13_ and not _S.08_ and _S.18_ ",
        "prompt 1062 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "variable _S.18_",
      "do": []
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "clicked item _heist_ say 1040 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     %pcf, a simple game.  An item",
        "<ce>                     in a house that needs lifting.",
        "<ce>                           Are you up for it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  You'll go far in the Thieves Guild",
        "<ce>                  with that attitude.  Sure you will."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    That's the spirit.  As I said,",
        "<ce>                     nothing complicated about this",
        "<ce>                     job.  A client wants to get a",
        "<ce>                    hold of a certain antique ivory",
        "<ce>                     piece which currently resides",
        "<ce>                     in _target_ here in __target_.",
        "<ce>                     You have two days to bring it",
        "<ce>                      to me, for a finder's fee of",
        "<ce>                             _reward_ gold."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      The _heist_?  Where is it?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Excellent work, %pcf.  Just the way",
        "<ce>                  I like these jobs to go, no fuss, no",
        "<ce>                  muss.  Here's the _reward_ gold, and",
        "<ce>                  congratulations on a job well done."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_dummy_ has hired on a lot of extra guards at _target_ for some reason."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Did you hear about the bungled break-in at _target_?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>Someone broke in to _target_ and got away with _dummy_'s precious antique",
        "<ce>           ivory, right under the noses of all those guards!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for you, my catburgling friend?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I can't seem to forget the botch you made of that simple heist."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce> _target_ is swarming with hired guards these days.  I don't know why."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have two days to steal a piece",
        " of antique ivory from _target_",
        " here in __target_.  I am to",
        " deliver it to _questgiver_ at",
        " __questgiver_ for _reward_ gold."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " My burglary did not go smoothly.",
        " _questgiver_ told me to get out",
        " of town with the ivory.  I am to",
        " deliver it to _contact_ who",
        " will meet me in _safehouse_",
        " in __safehouse_."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  This looks like the piece of ivory",
        "<ce>                    _questgiver_ sent you to steal."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                    %pcf, what are you doing here?",
        "<ce>                    I don't know how you could botch",
        "<ce>                     such a simple job, but if you",
        "<ce>                  don't get yourself and that blasted",
        "<ce>                   ivory out of town, we're all going",
        "<ce>                  to end up in the slammer, or worse.",
        "<ce>                  I don't give a damn about your skin,",
        "<ce>                 but the Thieves Guild has a reputation",
        "<ce>                 to uphold, and we promised our client",
        "<ce>                 that item.  Get over to __safehouse_.",
        "<ce>                 _contact_ will meet you in _safehouse_",
        "<ce>                     there.  Don't screw up again."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                   Well, if it isn't %pcn, the Inept",
        "<ce>                   Catburglar?  At least you managed",
        "<ce>                  to get through with the item.  Says",
        "<ce>                   something about your brawn, if not",
        "<ce>                   your brains.  You didn't actually",
        "<ce>                   expect to still get paid, did you?"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                  You're smarter than you look.  Now",
        "<ce>                   run along before we decide to turn",
        "<ce>                    you over to the __target_ guard."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>                 Then we're just going to have to take",
        "<ce>                         it off your dead body."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                  %oth, you're a feisty one, aintcha?",
        "<ce>                  Better get outta here before I have",
        "<ce>                           to really hurt ya."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                     This %ra scum killed =guard_!"
      ]
    },
    {
      "id": 1062,
      "lines": [
        "<ce>                   Don't move, or I'll cut you down",
        "<ce>                  where you stand!  Give us the ivory",
        "<ce>                        you stole from _target_",
        "<ce>                          and I'll let you go."
      ]
    },
    {
      "id": 1063,
      "lines": [
        "<ce>                  We know how to deal with murdering",
        "<ce>                     scum like you.  =posse_, just",
        "<ce>                    be careful not to get any blood",
        "<ce>                    on _dummy_'s ivory when you cut",
        "<ce>                           this %ra's throat."
      ]
    }
  ]
};
