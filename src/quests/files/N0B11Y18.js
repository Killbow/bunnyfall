// Translated from vendor/dfu-quests/Quests/N0B11Y18.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B11Y18",
  "title": "Former Student Part I",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B11Y18.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the rebel mage _rebel_ at _rebelhouse_ in ___rebelhouse_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_rebelhouse_"
      },
      {
        "id": "slay",
        "text": "Destroy _rebel_. He will not stand still to be killed.",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.08_"
        },
        "mark": "_rebelhouse_"
      },
      {
        "id": "letter",
        "text": "Give _rebel_'s letter to _questgiver_ and say you found no sign of him",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_S.15_"
        }
      },
      {
        "id": "report",
        "text": "Report _rebel_'s death to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "branches": [
      {
        "id": "rebel",
        "text": "_rebel_ asks why you kill on the Guild's command, and bids you join him instead.",
        "choices": [
          {
            "id": "spare",
            "text": "Spare him and carry his letter home",
            "sets": "_S.02_"
          },
          {
            "id": "fight",
            "text": "Refuse him and fight",
            "sets": "_S.03_"
          }
        ]
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "spared",
        "text": "You let _rebel_ go and carried his letter home. _questgiver_ thinks he slipped away.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "standard",
        "standing": {
          "Baltham_Greyman": 5,
          "The_Mages_Guild": -2
        }
      },
      {
        "id": "slain",
        "text": "_rebel_ is dead, and the Guild's rules stand.",
        "on": {
          "task": "_success_"
        },
        "pay": "greater",
        "standing": {
          "The_Mages_Guild": 3
        }
      },
      {
        "id": "failed",
        "text": "_questgiver_ never heard what became of _rebel_.",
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
    "_letter_": {
      "item": "letter used 1040"
    },
    "_reward_": {
      "item": "magic_item"
    },
    "_rebel_": {
      "person": "named Baltham_Greyman"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_rebelhouse_": {
      "place": "remote house1"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.04_": {
      "clock": "00:01 00:05"
    },
    "_S.05_": {
      "clock": "00:01 00:10"
    },
    "_S.06_": {
      "clock": "00:01 00:14"
    },
    "_healer_": {
      "clock": "00:02 00:18"
    },
    "_mage1_": {
      "foe": "is Mage"
    },
    "_mage2_": {
      "foe": "is Mage"
    },
    "_mage3_": {
      "foe": "is Mage"
    },
    "_mage4_": {
      "foe": "is Mage"
    },
    "_F.04_": {
      "foe": "is Mage"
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
        "start timer _qtime_",
        "log 1020 step 0 ",
        "place npc _rebel_ at _rebelhouse_ "
      ]
    },
    {
      "head": "_qtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _rebel_ ",
        "prompt 1030 yes _S.02_ no _S.03_ ",
        "hide npc _rebel_"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "start quest 502 502 ",
        "log 1021 step 1 ",
        "get item _letter_ ",
        "say 1031 ",
        "remove foe _mage2_",
        "remove foe _F.04_",
        "remove foe _mage1_",
        "remove foe _mage4_",
        "remove foe _mage3_"
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "start timer _S.04_ ",
        "say 1032 ",
        "hide npc _rebel_",
        "place foe _mage1_ at _rebelhouse_ ",
        "cast Spell_Reflection spell on _mage1_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "pc at _rebelhouse_ set _S.19_ ",
        "remove foe _mage1_",
        "say 1060 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "create foe _mage3_ every 1 minutes 1 times with 100% success",
        "say 1061 ",
        "start timer _S.06_ ",
        "remove foe _mage2_"
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "create foe _mage4_ every 1 minutes 1 times with 100% success",
        "say 1062 ",
        "start timer _healer_ ",
        "remove foe _mage3_"
      ]
    },
    {
      "head": "_healer_ task:",
      "do": [
        "create foe _F.04_ every 1 minutes 1 times with 100% success",
        "say 1063 ",
        "remove foe _mage4_"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "killed 1 _mage2_ ",
        "killed 1 _F.04_ ",
        "killed 1 _mage4_ ",
        "killed 1 _mage3_ ",
        "killed 1 _mage1_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.08_ or _S.02_ ",
        "stop timer _healer_ ",
        "stop timer _S.06_ ",
        "stop timer _S.05_ ",
        "stop timer _S.04_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _mage1_ ",
        "cast Heal spell on _mage1_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _mage2_ ",
        "prompt 1050 yes _S.02_ no _S.03_ ",
        "cast Heal spell on _mage2_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "injured _mage3_ ",
        "prompt 1051 yes _S.02_ no _S.03_ ",
        "cast Heal spell on _mage3_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "injured _mage4_ ",
        "prompt 1052 yes _S.02_ no _S.03_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "injured _F.04_ ",
        "prompt 1053 yes _S.02_ no _S.03_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "toting _letter_ and _questgiver_ clicked ",
        "say 1041 "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _qgclicked_ and _S.08_ ",
        "say 1042 "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.15_ or _success_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.19_",
      "do": []
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.04_ and not _S.19_ and not _S.08_ ",
        "create foe _mage2_ every 1 minutes 1 times with 100% success ",
        "start timer _S.05_ ",
        "cast Spell_Reflection spell on _mage2_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               You are a loyal member of the Mages Guild,",
        "<ce>                 are you not, %pct?  I have some guild",
        "<ce>                  business of the gravest import that",
        "<ce>                      I would like you to handle."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Perhaps you are not as loyal as I thought."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Very good. There is a rebel mage that we",
        "<ce>                need eliminated, by the name of _rebel_.",
        "<ce>              A former pupil of mine, showed some promise",
        "<ce>            but lacked the loyalty to the ancient principles",
        "<ce>               of the Guild that are so important to its",
        "<ce>               continued survival.  We have learned that",
        "<ce>            %g is currently doing some kind of unsanctioned",
        "<ce>               research over in ___rebelhouse_, apparently",
        "<ce>            oblivious to the danger.  You have =qtime_ days",
        "<ce>            to dispose of this menace and report back to me."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                             Begone, %pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   I made this _reward_ myself as a",
        "<ce>               token of my appreciation for your service",
        "<ce>                          to the Mages Guild."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have undertaken to find and",
        " destroy a rebel mage, who currently",
        " resides in ___rebelhouse_.  Once I",
        " have disposed of this mage, _rebel_,",
        " I am to report back to _questgiver_ of",
        " ___questgiver_'s Mages Guild.",
        " I have =qtime_ days."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I agreed to spare _rebel_'s life.",
        " He said I should just tell _questgiver_",
        " that I found no sign of _rebel_ in ",
        " ___rebelhouse_, except for a letter which",
        " he gave me."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   So, _questgiver_ has sent another",
        "<ce>                  of %g3 lackeys to bring me to heel.",
        "<ce>                 The old men who run the Mages Guild",
        "<ce>               have no sense of adventure, take no risks,",
        "<ce>                dare nothing, and learn nothing.  I have",
        "<ce>               never lifted a finger against them, except",
        "<ce>                to repudiate their control.  Yet, simply",
        "<ce>               because I refuse to abide by their rules,",
        "<ce>               the Mages Guild would slay me!  Why do you",
        "<ce>               give them your blind obedience, killing on",
        "<ce>                command like a hired assassin?  Join me",
        "<ce>                       and we will defy them all!"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                Wonderful!  Just tell old _questgiver_",
        "<ce>               that I was not here, but left this letter",
        "<ce>                  for %g2.  I must depart, but I will",
        "<ce>                  contact you as soon as I can cook us",
        "<ce>                 up a truly smashing adventure.  Ta ta!"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                Well then, I shall have to convince you",
        "<ce>               the hard way.  Defend yourself, mageling!"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "Dear _questgiver_,",
        " ",
        "   So sorry I missed you.  I would love",
        " to catch up on old times with you. Do you",
        " remember the days when I dutifully learned",
        " at your knee, as if you had more to teach me",
        " than the stale repetition of past greatness?",
        " =mage1_, the Archmagister =mage3_ --",
        " in their day the Mages Guild was an institution",
        " worthy of respect.  No more. I cannot offer my",
        " allegiance to a Guild whose sole purpose is to",
        " quash all original thought.",
        " ",
        "   If you send more of your enforcers against",
        " me, I will be forced to defend myself.  Consider",
        " yourself warned.",
        " ",
        "<ce>                           Your humble pupil,",
        "<ce>                                    ",
        "<ce>                                _rebel_"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                     Why... that impertinent!  I am",
        "<ce>                      speechless!  You can now see",
        "<ce>                      why _rebel_ must be stopped",
        "<ce>                   at all costs, before he undermines",
        "<ce>                    everything the Guild stands for.",
        "<ce>                   It is unfortunate that you missed",
        "<ce>                 that miserable little sot, but I have",
        "<ce>                       no doubt that we will soon",
        "<ce>                         track him down again."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                   Very good, %pct.  The Mages Guild",
        "<ce>                  cannot survive if we do not enforce",
        "<ce>                 our own rules, harsh as they may seem."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                    Stop this pointless attack, and",
        "<ce>                            join me instead!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                    Surely you are ready to concede",
        "<ce>              my point?  We could have such fun together!"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>               _questgiver_ has taught you persistence,",
        "<ce>                at least.  But why remain a slave to the",
        "<ce>                rules and regulations of the hidebound?",
        "<ce>                  Join my merry band of Guild defiers!"
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>                 You are beginning to try my patience,",
        "<ce>                  but I will give you one last chance.",
        "<ce>                   Cease your attack, and I will let",
        "<ce>                          bygones be bygones."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                 Perhaps we should take this outside."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                          Yoo-hoo, over here!"
      ]
    },
    {
      "id": 1062,
      "lines": [
        "<ce>               Did _questgiver_ forget to tell you about",
        "<ce>               my skill in magicka when %g was preaching",
        "<ce>                about my disloyalty and insubordination?"
      ]
    },
    {
      "id": 1063,
      "lines": [
        "<ce>          Missed me again, my good Guild Drone.  Why haven't",
        "<ce>              your Guild masters taught you these tricks?"
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "cast:_reward_",
    "cast:_rebel_",
    "cast:_questgiver_",
    "task:0",
    "cast:_rebelhouse_",
    "cast:_qtime_",
    "cast:_S.04_",
    "cast:_S.05_",
    "cast:_S.06_",
    "cast:_healer_",
    "cast:_mage1_",
    "cast:_mage2_",
    "cast:_mage3_",
    "cast:_mage4_",
    "cast:_F.04_",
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
