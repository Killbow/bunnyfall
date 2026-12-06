// Translated from vendor/dfu-quests/Quests/B0B81Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B81Y02",
  "title": "The Lost Artifact",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B81Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the lich raising an army of undead in ___dungeon_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_success_"
        }
      },
      {
        "id": "wizard",
        "text": "Follow the dead seeker's clue to ___dungeon2_",
        "optional": true,
        "open": {
          "task": "_readmap_"
        },
        "done": {
          "task": "_S.13_"
        },
        "mark": "_dungeon2_"
      },
      {
        "id": "ghost",
        "text": "Lay _wizard_'s great grandfather to rest in ___dungeon3_, with the lock of hair on you",
        "open": {
          "task": "_qlyes_"
        },
        "done": {
          "task": "_S.24_"
        },
        "mark": "_dungeon3_"
      },
      {
        "id": "artifact",
        "text": "Take the artifact from _mageguild_ in __mageguild_",
        "open": {
          "task": "_S.24_"
        },
        "done": {
          "task": "_S.33_"
        },
        "mark": "_mageguild_"
      }
    ],
    "branches": [
      {
        "id": "bargain",
        "text": "_wizard_ will lead you to a lost artifact the Mages Guild hid away, in return for a favor.",
        "choices": [
          {
            "id": "favour",
            "text": "Do the wizard's favor",
            "sets": "_qlyes_"
          },
          {
            "id": "refuse",
            "text": "Refuse the wizard",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "artifact",
        "text": "The lich is dust, and the artifact the Mages Guild hid is yours.",
        "on": {
          "all": [
            {
              "task": "_S.33_"
            },
            {
              "task": "_success_"
            }
          ]
        },
        "pay": "own",
        "standing": {
          "The_Mages_Guild": -3
        }
      },
      {
        "id": "refused",
        "text": "The lich is dust. You turned the wizard's bargain down and left the Mages Guild's secret alone.",
        "on": {
          "all": [
            {
              "task": "_no_"
            },
            {
              "task": "_success_"
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "slain",
        "text": "The lich is dust, and %reg is saved.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The order gave its charge to another knight.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
  },
  "cast": {
    "_I.01_": {
      "item": "artifact Warlocks_Ring"
    },
    "_I.02_": {
      "item": "artifact Necromancers_Amulet"
    },
    "_I.03_": {
      "item": "artifact Chrysamere"
    },
    "_I.04_": {
      "item": "artifact Staff_of_Magnus"
    },
    "_map_": {
      "item": "letter used 1020"
    },
    "_I.06_": {
      "item": "item class 17 subclass 13"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_wizard_": {
      "person": "face 1 group Spellcaster remote"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_dungeon2_": {
      "place": "remote dungeon"
    },
    "_mageguild_": {
      "place": "remote magery"
    },
    "_dungeon3_": {
      "place": "remote dungeon0"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.30_": {
      "clock": "180.13:20 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is Ancient_lich"
    },
    "_F.01_": {
      "foe": "is Lich"
    },
    "_ghost_": {
      "foe": "is Wraith"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _ancientlich_ _lich_ _lich_ ",
        "pick one of _artifact1_ _artifact2_ _artifact3_ _artifact4_ "
      ]
    },
    {
      "head": "variable _2dung_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _F.01_ saying 1011 ",
        "killed 1 _F.00_ saying 1011 ",
        "_map_ used do _readmap_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.02_ and _S.01_ ",
        "give pc nothing ",
        "remove log step 0 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _clearclick_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_ancientlich_ task:",
      "do": [
        "give item _map_ to _F.00_ ",
        "place foe _F.00_ at _dungeon_ "
      ]
    },
    {
      "head": "_lich_ task:",
      "do": [
        "give item _map_ to _F.01_ ",
        "place foe _F.01_ at _dungeon_ "
      ]
    },
    {
      "head": "_artifact1_ task:",
      "do": [
        "place item _I.03_ at _mageguild_ "
      ]
    },
    {
      "head": "_artifact2_ task:",
      "do": [
        "place item _I.02_ at _mageguild_ "
      ]
    },
    {
      "head": "_artifact3_ task:",
      "do": [
        "place item _I.04_ at _mageguild_ "
      ]
    },
    {
      "head": "_artifact4_ task:",
      "do": [
        "place item _I.01_ at _mageguild_ "
      ]
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "start timer _S.30_ ",
        "reveal _dungeon2_ readmap",
        "place npc _wizard_ at _dungeon2_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked npc _wizard_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _artifact1_ and _S.13_ ",
        "prompt 1031 yes yes no _no_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _artifact2_ and _S.13_ ",
        "prompt 1032 yes yes no _no_ "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _artifact3_ and _S.13_ ",
        "prompt 1033 yes yes no _no_ "
      ]
    },
    {
      "head": "_potion_ task:",
      "do": [
        "when _artifact4_ and _S.13_ ",
        "prompt 1034 yes yes no _no_ "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "clicked item _I.02_ ",
        "clicked item _I.03_ ",
        "clicked item _I.01_ ",
        "clicked item _I.04_ "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.13_ and _S.20_ ",
        "clear _S.13_ _S.19_ "
      ]
    },
    {
      "head": "variable _S.20_",
      "do": []
    },
    {
      "head": "yes task:",
      "do": [
        "pc at _mageguild_ set _S.25_ ",
        "reveal _dungeon3_",
        "say 1035 ",
        "log 1041 step 1 ",
        "get item _I.06_ ",
        "place foe _ghost_ at _dungeon3_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1030 "
      ]
    },
    {
      "head": "totemReward2 task:",
      "do": [
        "killed 1 _ghost_ ",
        "have _I.06_ set _S.24_ "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "log 1042 step 2 ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "create foe _battlemage_ every 5 minutes 5 times with 50% success "
      ]
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "when _artifact1_ and _S.18_ ",
        "make _I.03_ permanent "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "when _artifact2_ and _S.18_ ",
        "make _I.02_ permanent "
      ]
    },
    {
      "head": "_S.28_ task:",
      "do": [
        "when _artifact3_ and _S.18_ ",
        "make _I.04_ permanent "
      ]
    },
    {
      "head": "_S.29_ task:",
      "do": [
        "when _artifact4_ and _S.18_ ",
        "make _I.01_ permanent "
      ]
    },
    {
      "head": "_S.30_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _2dung_ and not _readmap_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.32_ task:",
      "do": [
        "when _clearclick_ and _2dung_ ",
        "say 1028 "
      ]
    },
    {
      "head": "_S.33_ task:",
      "do": [
        "when _S.26_ or _S.27_ or _S.28_ or _S.29_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         I am _qgiver_ of this",
        "<ce>                     knightly order. I have a most",
        "<ce>                       dangerous quest %pcf. You",
        "<ce>                     are one of the few that could",
        "<ce>                    possibly take it on. A lich is",
        "<ce>                     raising an army of undead. We",
        "<ce>                     need someone to go in and put",
        "<ce>                             a stop to it."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                          I understand, %pcn.",
        "<ce>                    This is too dangerous even for",
        "<ce>                    you. There are one or two other",
        "<ce>                     heroes that might be able to",
        "<ce>                    pull this one off. I'll go ask",
        "<ce>                                 them."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    You are brave indeed. The lich",
        "<ce>                       has made ___dungeon_ into",
        "<ce>                    its lair. Go there and destroy",
        "<ce>                    the foul thing. In =2dung_ days",
        "<ce>                    we will send out someone else,",
        "<ce>                        should you not return."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Hail to the hero, %pcn!",
        "<ce>                       Well done! Your name shall",
        "<ce>                     be recorded in the histories."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "%reg is bracing itself for the Lich's onslaught.",
        "<--->",
        "All %reg is praying that ==qgiver_ can kill that Lich."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Lich has temporarily left ___dungeon_. Temporarily.",
        "<--->",
        "The Lich will return to ___dungeon_. That's a certainty."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "%reg is saved, and we have ==qgiver_ to thank.",
        "<--->",
        "A %ra knight from ==qgiver_ defeated that Arch-Lich."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "It'd be rude of me not to help the rescuer of %reg, eh?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You're lucky that Lich didn't destroy all %reg, %pcf.",
        "<--->",
        "%reg was in serious danger from that Lich. And you didn't care."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " charged me with the duty of",
        " destroying the lich of",
        " ___dungeon_. I have =2dung_",
        " days to finish the task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       The lich is dead. Without",
        "<ce>                       his magical support, the",
        "<ce>                      army of undead will return",
        "<ce>                             to the grave."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "...have found a clue at last!",
        " I dare not even name the lost",
        " artifact of ancient power that",
        " it points toward. It is too",
        " late for me. I will die down",
        " here in ___dungeon2_,",
        " lost among its dark passageways.",
        " First, I will hide my clue.",
        " If I cannot..."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce>                        Sorry, %pcn. You didn't",
        "<ce>                     come back for so long that we",
        "<ce>                    thought you were dead. Another",
        "<ce>                    guild member took up the quest."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   You trudged all the way down here",
        "<ce>                   to speak to me and now you don't",
        "<ce>                   want to continue? Inconceivable!",
        "<ce>                         Get out of my sight!"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                     A pox upon you for disturbing",
        "<ce>                       me %pcn. %oth, of course",
        "<ce>                I know your name, and no I'm not going",
        "<ce>                   to tell you mine. What's the use",
        "<ce>                    in bein' a wizard if you can't",
        "<ce>                    know things normal folks don't.",
        "<ce>                   I also know why you're here. You",
        "<ce>                      want Chrysamere, except you",
        "<ce>                   didn't know it by name, did you?",
        "<ce>                     The only way you're gonna get",
        "<ce>                   it is if you do me a favor first."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                     A pox upon you for disturbing",
        "<ce>                       me %pcn. %oth, of course",
        "<ce>                  I know your name. What's the use in",
        "<ce>                   bein' a wizard if you can't know",
        "<ce>                     things normal folks don't. I",
        "<ce>                    also know why you're here. You",
        "<ce>                    want The Necromancer's Amulet,",
        "<ce>                     except you didn't know it by",
        "<ce>                      name, did you? The only way",
        "<ce>                     you're gonna get it is if you",
        "<ce>                         do me a favor first."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>                     A pox upon you for disturbing",
        "<ce>                       me %pcn. %oth, of course",
        "<ce>                  I know your name. What's the use in",
        "<ce>                   bein' a wizard if you can't know",
        "<ce>                     things normal folks don't. I",
        "<ce>                    also know why you're here. You",
        "<ce>                   want The Staff of Magnus, except",
        "<ce>                    you didn't know it by name, did",
        "<ce>                  you? The only way you're gonna get",
        "<ce>                   it is if you do me a favor first."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>                     A pox upon you for disturbing",
        "<ce>                       me %pcn. %oth, of course",
        "<ce>                  I know your name. What's the use in",
        "<ce>                   bein' a wizard if you can't know",
        "<ce>                     things normal folks don't. I",
        "<ce>                     also know why you're here. You",
        "<ce>                    want The Warlock's Ring, except",
        "<ce>                    you didn't know it by name, did",
        "<ce>                  you? The only way you're gonna get",
        "<ce>                   it is if you do me a favor first."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                    You see, I don't actually know",
        "<ce>                   where your artifact is. My great",
        "<ce>                    grandfather once sought for it.",
        "<ce>                   According to family history, when",
        "<ce>                   he found it the Mages Guild took",
        "<ce>                   it from him and hid it somewhere.",
        "<ce>                   His spirit has never rested easy",
        "<ce>                    since. If you have this lock of",
        "<ce>                   my hair with you when his spirit",
        "<ce>                    is put to rest, he may tell you",
        "<ce>                     where to find what you seek.",
        "<ce>                        He haunts ___dungeon3_."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                    You hold a token of my lineage,",
        "<ce>                     a bit of hair from one of my",
        "<ce>                    decendants. Know ye that I have",
        "<ce>                     wandered these halls for long",
        "<ce>                    decades waiting for this sign.",
        "<ce>                       Go to the _mageguild_ in",
        "<ce>                        __mageguild_. There you",
        "<ce>                      will find what I once lost."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "%qdt:",
        " I have found _wizard_ in",
        " ___dungeon2_. I now must",
        " seek %g3 great grandfather in",
        " ___dungeon3_,",
        " who may be able to tell me the location",
        " of the artifact. _wizard_ has also given",
        " me a lock of %g3 hair so that I may lay him",
        " to rest."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "%qdt:",
        " _wizard_'s great grandfather has told me",
        " that I can find the artifact at _mageguild_",
        " in __mageguild_."
      ]
    }
  ]
};
