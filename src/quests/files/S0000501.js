// Translated from vendor/dfu-quests/Quests/S0000501.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000501",
  "title": "Lord K'avar Quest Part III",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000501.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _queen_'s letter at Castle Sentinel",
        "open": {
          "any": [
            {
              "step": 0
            },
            {
              "item": "_letter_"
            }
          ]
        },
        "done": {
          "task": "_S.09_"
        },
        "fail": {
          "task": "_patsy_"
        }
      },
      {
        "id": "hunt",
        "text": "Find _traitor_ in the dungeons of Castle Wayrest and bring him back to Sentinel",
        "open": {
          "step": 1
        },
        "done": {
          "any": [
            {
              "task": "_yes_"
            },
            {
              "task": "_S.07_"
            }
          ]
        },
        "fail": {
          "task": "_time2_"
        },
        "mark": "_wayrest_"
      },
      {
        "id": "return",
        "text": "Return to _queen_ in Sentinel",
        "open": {
          "any": [
            {
              "task": "_yes_"
            },
            {
              "task": "_S.07_"
            }
          ]
        },
        "done": {
          "task": "_S.14_"
        },
        "fail": {
          "task": "_time2_"
        }
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "taken",
        "text": "Sentinel's knights took _traitor_ off your hands before you reached the Queen, and the reward went with him.",
        "on": {
          "task": "_S.16_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "missed",
        "text": "You never answered _queen_'s letter, and she found other hands for the hunt.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "captured",
        "text": "_traitor_ came back to Sentinel in chains, and _queen_ had him executed.",
        "on": {
          "all": [
            {
              "task": "_yes_"
            },
            {
              "not": {
                "task": "_time2_"
              }
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "slain",
        "text": "_traitor_ died fighting in Castle Wayrest, and _queen_ was content the matter is closed.",
        "on": {
          "all": [
            {
              "task": "_S.07_"
            },
            {
              "not": {
                "task": "_time2_"
              }
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_traitor_ is still at large.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1030"
    },
    "_reward1_": {
      "item": "item class 4 subclass 26"
    },
    "_reward2_": {
      "item": "gold"
    },
    "_queen_": {
      "person": "face 224 named Queen_Akorithi atHome"
    },
    "_traitor_": {
      "person": "face 217 named Lord_K'avar"
    },
    "_wayrest_": {
      "place": "permanent WayrestCastle2"
    },
    "_S.00_": {
      "clock": "12.06:00 23.18:00"
    },
    "_patsy_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_time2_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is 3 Archer"
    },
    "_mtraitor_": {
      "foe": "is Ranger"
    }
  },
  "stages": [
    {
      "head": "Place aide remote dungeon",
      "do": []
    },
    {
      "head": null,
      "do": [
        "create foe _F.00_ every 2000 minutes 5 times with 100% success ",
        "start timer _S.00_ ",
        "have _letter_ set _startpatsy_"
      ]
    },
    {
      "head": "_startpatsy_ task:",
      "do": [
        "start timer _patsy_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "_letter_ used do _readletter_ ",
        "give pc _letter_ notify 1031 ",
        "place npc _traitor_ at _wayrest_ marker 3"
      ]
    },
    {
      "head": "variable _patsy_",
      "do": []
    },
    {
      "head": "_time2_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1020 step 0 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _queen_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _traitor_ ",
        "hide npc _traitor_ ",
        "say 1041 ",
        "place foe _mtraitor_ at _wayrest_ marker 3"
      ]
    },
    {
      "head": "_hittraitor_ task:",
      "do": [
        "injured _mtraitor_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _mtraitor_ ",
        "say 1043 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _hittraitor_ and not _S.07_ ",
        "prompt 1042 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.04_ and _S.00_ ",
        "stop timer _patsy_",
        "start timer _time2_ ",
        "log 1021 step 1 ",
        "say 1040 ",
        "remove log step 0",
        "start task _stagger_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _S.04_ and not _S.00_",
        "clear _S.04_ _notyet_"
      ]
    },
    {
      "head": "variable _stagger_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _stagger_ and _S.04_ and not _hittraitor_",
        "clear _S.04_ _clearclick_"
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _yes_ and _S.04_ ",
        "say 1050 ",
        "drop _traitor_ face "
      ]
    },
    {
      "head": "_traitordead_ task:",
      "do": [
        "when _S.07_ and _S.04_ ",
        "say 1051 ",
        "unset _S.04_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "log 1022 step 2 ",
        "say 1044 ",
        "add _traitor_ face ",
        "place foe _mtraitor_ at aide "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1045 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.10_ or _traitordead_ ",
        "give pc _reward1_",
        "give pc _reward2_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _patsy_ and not _S.09_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _yes_ and _time2_ ",
        "say 1061 ",
        "end quest "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "injured _F.00_ ",
        "say 1060 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  %pcn, I knew I could count on you.",
        "<ce>                The friendship of the Queen of Sentinel",
        "<ce>                 is reward enough, but I have prepared",
        "<ce>                   some more-tangible gifts, as well."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>    _traitor_ escaped from the dungeons of Castle Sentinel, I hear.",
        "<ce>          He was about to be executed for treason, you know."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>      _traitor_ was trying to get Wayrest to support his claim to",
        "<ce>     the throne of Sentinel, but the _queen_'s agents got to him.",
        "<ce>      No one knows what happened to him, but I assume he's dead."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I received a letter from _queen_",
        " of Sentinel.  She says that _traitor_",
        " has escaped, and she would like me",
        " to come see her about tracking him down",
        " again."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " _queen_'s spies have learned that",
        " _traitor_ is in Wayrest, stirring",
        " up trouble against Sentinel.  He",
        " is hiding somewhere in the dungeons",
        " of the royal castle there.  I am",
        " to find him and bring him back to",
        " Sentinel for execution in =time2_ days."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " _traitor_ is my prisoner.  I am",
        " on my way back to Sentinel to turn",
        " him over to _queen_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Dear %pcn,",
        " ",
        "   I regret to inform you that your noble",
        " service to Sentinel has been undone.",
        " _traitor_ still has a few friends, it seems.",
        " He has escaped from the dungeon, only days",
        " before he was to be hanged.",
        "   I would be most grateful for your assistance",
        " in putting this matter to rest once and for all.",
        " Please come and see me within =patsy_ days.",
        " ",
        "<ce>                             Your friend,",
        "<ce>                                    ",
        "<ce>                          _queen_ of Sentinel"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>               A stocky knight in the livery of Sentinel",
        "<ce>                     stops before you and salutes.",
        "<ce>                                    ",
        "<ce>                   \"%pcn? A letter for you, personal",
        "<ce>                    message from _queen_ herself.\""
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                Ah, %pcn, I was hoping you would come.",
        "<ce>             My spies have located the elusive _traitor_.",
        "<ce>               He has turned up at the court of Wayrest,",
        "<ce>              of all places, apparently trying to obtain",
        "<ce>             support for his pathetic claim to my throne.",
        "<ce>               Wayrest would not be so rash as to openly",
        "<ce>            give refuge to a convicted traitor to Sentinel,",
        "<ce>             but he is hiding somewhere in Castle Wayrest,",
        "<ce>            and I want you to find him and bring him back.",
        "<ce>             Alive if possible, but kill him if necessary.",
        "<ce>                     Do not let him escape again.",
        "<ce>                          You have =time2_ days."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                    You again! %oth, will you give",
        "<ce>                me no peace? I'll settle you this time!"
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                  \"Stop! Don't kill me! I surrender!\"",
        "<ce>                                    ",
        "<ce>                 Do you accept _traitor_'s surrender?"
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                    The traitor _traitor_ is dead."
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>                      _traitor_ drops his weapon,",
        "<ce>                    and you quickly bind his hands",
        "<ce>                     and blindfold him to prevent",
        "<ce>                  any further trickery.  Now to make",
        "<ce>                      your escape from Wayrest..."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                  Then, by %god, we can die together!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>              Well, well, if it isn't my loyal _traitor_,",
        "<ce>             come back to me.  Did you really believe you",
        "<ce>                could escape my wrath? Guards, take him",
        "<ce>                downstairs and execute him immediately."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                _traitor_ deserved death.  I would have",
        "<ce>                 preferred to execute him publicly, as",
        "<ce>               an example to others of his ilk, but I am",
        "<ce>          pleased that this sordid matter is finally closed."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                 Did you think that you could dispose",
        "<ce>                   of _traitor_ so easily? A Lord of",
        "<ce>                 Sentinel is no one to cross lightly!"
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                A knight in Sentinel livery approaches.",
        "<ce>                   \"I'll take this traitorous swine",
        "<ce>                    _traitor_ off your hands now.\""
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "cast:_reward1_",
    "cast:_reward2_",
    "cast:_queen_",
    "cast:_traitor_",
    "cast:_wayrest_",
    "task:0",
    "cast:_S.00_",
    "cast:_patsy_",
    "cast:_time2_",
    "cast:_F.00_",
    "cast:_mtraitor_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22",
    "task:23"
  ]
};
