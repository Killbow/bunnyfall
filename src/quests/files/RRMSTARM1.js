// Translated from vendor/roleplay-realism/Quests/RRMSTARM1.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "RRMSTARM1",
  "title": "The Master Armorer",
  "switch": "quests.mods",
  "from": "vendor/roleplay-realism/Quests/RRMSTARM1.txt",
  "sheet": {
    "objectives": [
      {
        "id": "contact",
        "text": "Meet the guild's contact, _contact_, at the Fighters Guild hall in __guild_",
        "done": {
          "task": "_contactFirst_"
        },
        "mark": "_guild_"
      },
      {
        "id": "track",
        "text": "Track the finely armored soldiers to their lord's stronghold, using the witnesses' accounts or the trackers'",
        "open": {
          "task": "_contactFirst_"
        },
        "done": {
          "task": "_atFort_"
        }
      },
      {
        "id": "free",
        "text": "Win _armorer_'s freedom from _lord_ at __fort_: the Brotherhood's contract, a million gold, or the sword",
        "open": {
          "task": "_request_"
        },
        "done": {
          "task": "_rescued_"
        },
        "mark": "_fort_"
      },
      {
        "id": "contract",
        "text": "Recover the Dark Brotherhood's contract. Meet _dbContact_ at _dbTavern_ in __dbTavern_.",
        "optional": true,
        "open": {
          "task": "_meetDB_"
        },
        "done": {
          "task": "_haveContract_"
        }
      },
      {
        "id": "home",
        "text": "Take _armorer_ back to _contact_ in __guild_ and help him choose a new home",
        "open": {
          "task": "_rescued_"
        },
        "done": {
          "any": [
            {
              "task": "_headS_"
            },
            {
              "task": "_headW_"
            },
            {
              "task": "_headSW_"
            }
          ]
        }
      }
    ],
    "outcomes": [
      {
        "id": "fought",
        "text": "You cut through _lord_'s garrison until they gave _armorer_ up, and he has a new forge.",
        "on": {
          "all": [
            {
              "task": "_submission_"
            },
            {
              "any": [
                {
                  "task": "_headS_"
                },
                {
                  "task": "_headW_"
                },
                {
                  "task": "_headSW_"
                }
              ]
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "bought",
        "text": "You paid _lord_ a million gold for _armorer_'s freedom, and he has a new forge.",
        "on": {
          "all": [
            {
              "task": "_lordPaid_"
            },
            {
              "any": [
                {
                  "task": "_headS_"
                },
                {
                  "task": "_headW_"
                },
                {
                  "task": "_headSW_"
                }
              ]
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "contract",
        "text": "The Brotherhood's own contract broke _lord_'s hold, and _armorer_ has a new forge.",
        "on": {
          "all": [
            {
              "task": "_lordForce_"
            },
            {
              "any": [
                {
                  "task": "_headS_"
                },
                {
                  "task": "_headW_"
                },
                {
                  "task": "_headSW_"
                }
              ]
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "done",
        "text": "_armorer_ is free, and has settled at a new forge.",
        "on": {
          "success": true
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_lord_'s garrison held, and _armorer_ still works their forge.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Mods"
  },
  "cast": {
    "_guild_": {
      "place": "local fighters"
    },
    "_fortExt_": {
      "place": "permanent Northrock_Fort_Ext"
    },
    "_fort_": {
      "place": "permanent Northrock_Fort"
    },
    "_dbTavern_": {
      "place": "remote tavern"
    },
    "_dbHideout_": {
      "place": "remote clothingshop"
    },
    "_contact_": {
      "person": "faction The_Fighters_Guild"
    },
    "_armorer_": {
      "person": "named Orthus_Dharjen"
    },
    "_lord_": {
      "person": "named Lord_Verathon"
    },
    "_captain_": {
      "person": "named Captain_Ulthega"
    },
    "_dbContact_": {
      "person": "faction The_Dark_Brotherhood male"
    },
    "_darkBrother_": {
      "foe": "is Assassin"
    },
    "_dbFriend1_": {
      "foe": "is Thief"
    },
    "_dbFriend2_": {
      "foe": "is Nightblade"
    },
    "_doorGuard_": {
      "foe": "is Warrior"
    },
    "_guard1_": {
      "foe": "is Warrior"
    },
    "_guard2_": {
      "foe": "is Warrior"
    },
    "_guard3_": {
      "foe": "is Warrior"
    },
    "_guard4_": {
      "foe": "is Warrior"
    },
    "_guard5_": {
      "foe": "is Warrior"
    },
    "_guard6_": {
      "foe": "is Warrior"
    },
    "_guard7_": {
      "foe": "is Warrior"
    },
    "_guard8_": {
      "foe": "is Warrior"
    },
    "_guard9_": {
      "foe": "is Warrior"
    },
    "_guard10_": {
      "foe": "is Warrior"
    },
    "_soldiers_": {
      "foe": "is 8 Warrior"
    },
    "_soldiersChase_": {
      "foe": "is 2 Warrior"
    },
    "_letter1_": {
      "item": "letter used 1066"
    },
    "_reports_": {
      "item": "letter used 1027"
    },
    "_dbContract_": {
      "item": "letter used 1090"
    },
    "_trackers_": {
      "clock": "03.03:00"
    },
    "_dbDeal_": {
      "clock": "06.05:00"
    },
    "_killAll_": {
      "clock": "02.00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _contact_ at _guild_",
        "place npc _armorer_ at _fort_ marker 0",
        "place npc _lord_ at _fort_ marker 1",
        "place npc _captain_ at _fort_ marker 2",
        "place foe _doorGuard_ at _fort_ marker 3",
        "restrain foe _doorGuard_",
        "place foe _guard1_ at _fort_ marker 4",
        "place foe _guard2_ at _fort_ marker 5",
        "place foe _guard3_ at _fort_ marker 6",
        "place foe _guard4_ at _fort_ marker 7",
        "place foe _guard5_ at _fort_ marker 8",
        "place foe _guard6_ at _fort_ marker 9",
        "place foe _guard7_ at _fort_ marker 10",
        "place foe _guard8_ at _fort_ marker 11",
        "place foe _guard9_ at _fort_ marker 12",
        "place foe _guard10_ at _fort_ marker 13",
        "restrain foe _guard1_",
        "restrain foe _guard2_",
        "restrain foe _guard3_",
        "restrain foe _guard4_",
        "restrain foe _guard5_",
        "restrain foe _guard6_",
        "restrain foe _guard7_",
        "restrain foe _guard8_",
        "restrain foe _guard9_",
        "restrain foe _guard10_",
        "pc at _fortExt_ set _atFort_ saying 1026",
        "pc at _fort_ set _insideFort_ saying 1020",
        "pc at _dbHideout_ set _inHideout_",
        "give item _dbContract_ to _darkBrother_",
        "have _dbContract_ set _haveContract_"
      ]
    },
    {
      "head": "_clickedContact_ task:",
      "do": [
        "clicked npc _contact_"
      ]
    },
    {
      "head": "_clearNpcClicks_ task:",
      "do": [
        "when _atFort_",
        "clear _clickedContact_ _clickedCaptain_ _clickedArmorer_"
      ]
    },
    {
      "head": "_contactFirst_ task:",
      "do": [
        "when _clickedContact_ and not _request_ and not _metContact_",
        "say 1060",
        "log 1010 step 0",
        "prompt 1061 yes _negotiateTrackers_ no _talkToWitnesses_"
      ]
    },
    {
      "head": "_talkToWitnesses_ task:",
      "do": [
        "get item _reports_",
        "say 1062",
        "log 1019 step 1",
        "unset _negotiateTrackers_ _payForTrackers_",
        "clear _clickedContact_",
        "setvar _metContact_"
      ]
    },
    {
      "head": "_negotiateTrackers_ task:",
      "do": [
        "say 1063",
        "clear _clickedContact_ _cancelTrackers_ _payForTrackers_",
        "setvar _metContact_"
      ]
    },
    {
      "head": "_payForTrackers_ task:",
      "do": [
        "when _clickedContact_ and not _request_ and _metContact_ and _negotiateTrackers_",
        "pay 7000 gold do _employTrackers_ otherwise do _cancelTrackers_"
      ]
    },
    {
      "head": "_employTrackers_ task:",
      "do": [
        "say 1064",
        "log 1018 step 1",
        "start timer _trackers_",
        "unset _cancelTrackers_ _payForTrackers_"
      ]
    },
    {
      "head": "_cancelTrackers_ task:",
      "do": [
        "prompt 1161 yes _talkToWitnesses_ no _negotiateTrackers_",
        "clear _clickedContact_ _cancelTrackers_ _payForTrackers_"
      ]
    },
    {
      "head": "_trackers_ task:",
      "do": [
        "reveal _fort_",
        "give pc _letter1_ notify 1065"
      ]
    },
    {
      "head": "_contactQuery_ task:",
      "do": [
        "when _clickedContact_ and _request_ and not _meetDB_ and not _rescued_",
        "say 1067",
        "log 1012 step 3",
        "setvar _meetDB_",
        "place npc _dbContact_ at _dbTavern_",
        "repute with _dbContact_ exceeds 30 do _dbRepHigh_",
        "clear _clickedContact_"
      ]
    },
    {
      "head": "_contactContract_ task:",
      "do": [
        "when _clickedContact_ and _haveContract_",
        "say 1069",
        "unset _contactMeetDB_",
        "clear _clickedContact_"
      ]
    },
    {
      "head": "_contactMeetDB_ task:",
      "do": [
        "when _clickedContact_ and _request_ and _meetDB_ and not _rescued_ and not _haveContract_",
        "say 1068",
        "clear _clickedContact_"
      ]
    },
    {
      "head": "_contactRescued_ task:",
      "do": [
        "when _clickedContact_ and _rescued_",
        "say 1070",
        "say 1071",
        "promptmulti 1072 4:noChoice _dirRand_ 24:south _headS_ 25:west _headW_ 28:swest _headSW_ "
      ]
    },
    {
      "head": "_dirRand_ task:",
      "do": [
        "pick one of _headS_ _headW_ _headSW_"
      ]
    },
    {
      "head": "_headS_ task:",
      "do": [
        "worldupdate building ARMRAM03.RMB 14 at 240 in region 52 variant _master",
        "say 1075",
        "log 1015 step 5",
        "journal note 1105",
        "drop _armorer_ face",
        "give pc nothing",
        "end quest"
      ]
    },
    {
      "head": "_headW_ task:",
      "do": [
        "worldupdate building ARMRAM03.RMB 14 at 33 in region 18 variant _master",
        "say 1076",
        "log 1016 step 5",
        "journal note 1106",
        "drop _armorer_ face",
        "give pc nothing",
        "end quest"
      ]
    },
    {
      "head": "_headSW_ task:",
      "do": [
        "worldupdate building ARMRAM03.RMB 14 at 44 in region 48 variant _master",
        "say 1077",
        "log 1017 step 5",
        "journal note 1107",
        "drop _armorer_ face",
        "give pc nothing",
        "end quest"
      ]
    },
    {
      "head": "_dbContactMeet_ task:",
      "do": [
        "clicked npc _dbContact_ ",
        "say 1080"
      ]
    },
    {
      "head": "_dbContactHiRep_ task:",
      "do": [
        "when _dbContactMeet_ and _dbRepHigh_",
        "say 1081",
        "log 1013 step 4",
        "start timer _dbDeal_"
      ]
    },
    {
      "head": "_dbContactLoRep_ task:",
      "do": [
        "when _dbContactMeet_ and not _dbRepHigh_",
        "say 1082",
        "log 1014 step 4",
        "place foe _darkBrother_ at _dbHideout_",
        "restrain foe _darkBrother_"
      ]
    },
    {
      "head": "_dbDeal_ task:",
      "do": [
        "destroy _dbContact_",
        "give pc _dbContract_ notify 1083"
      ]
    },
    {
      "head": "_clickedBrother_ task:",
      "do": [
        "clicked foe _darkBrother_"
      ]
    },
    {
      "head": "_inHideout_ task:",
      "do": [
        "destroy _dbContact_"
      ]
    },
    {
      "head": "_dbCritKill_ task:",
      "do": [
        "when _clickedBrother_ and _critKill_",
        "say 1091",
        "kill foe _darkBrother_"
      ]
    },
    {
      "head": "_dbThief_ task:",
      "do": [
        "when _clickedBrother_ and _thief_ and not _critKill_",
        "get item _dbContract_ saying 1092"
      ]
    },
    {
      "head": "_dbBackstab_ task:",
      "do": [
        "when _clickedBrother_ and _backKill_ and not _thief_ and not _critKill_",
        "say 1093",
        "kill foe _darkBrother_"
      ]
    },
    {
      "head": "_dbStartFight_ task:",
      "do": [
        "when _clickedBrother_ and not _thief_ and not _critKill_ and not _backKill_",
        "unset _dbCritKill_ _dbThief_ _dbBackstab_",
        "injured _darkBrother_",
        "say 1094"
      ]
    },
    {
      "head": "_dbFight_ task:",
      "do": [
        "when _inHideout_ and _dbStartFight_",
        "enemies makehostile",
        "create foe _dbFriend1_ every 0 minutes 1 times with 100% success",
        "create foe _dbFriend1_ every 0 minutes 1 times with 100% success",
        "create foe _dbFriend2_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_injuredDBfriend_ task:",
      "do": [
        "injured _dbFriend1_",
        "injured _dbFriend2_",
        "start quest RRMSTARM2"
      ]
    },
    {
      "head": "_noContract_ task:",
      "do": [
        "when _clickedBrother_ and _atFort_ and not _haveContract_",
        "say 1024"
      ]
    },
    {
      "head": "variable _metContact_",
      "do": []
    },
    {
      "head": "variable _dbRepHigh_",
      "do": []
    },
    {
      "head": "variable _meetDB_",
      "do": []
    },
    {
      "head": "variable _haveContract_",
      "do": []
    },
    {
      "head": "variable _atFort_",
      "do": []
    },
    {
      "head": "variable _insideFort_",
      "do": []
    },
    {
      "head": "variable _hostile_",
      "do": []
    },
    {
      "head": "variable _intro_",
      "do": []
    },
    {
      "head": "variable _ask_",
      "do": []
    },
    {
      "head": "variable _request_",
      "do": []
    },
    {
      "head": "variable _denied_",
      "do": []
    },
    {
      "head": "variable _permit_",
      "do": []
    },
    {
      "head": "variable _rescued_",
      "do": []
    },
    {
      "head": "_clickedLord_ task:",
      "do": [
        "clicked npc _lord_"
      ]
    },
    {
      "head": "_clickedCaptain_ task:",
      "do": [
        "clicked npc _captain_"
      ]
    },
    {
      "head": "_clickedArmorer_ task:",
      "do": [
        "clicked npc _armorer_"
      ]
    },
    {
      "head": "_attackedGuard_ task:",
      "do": [
        "injured _doorGuard_",
        "injured _guard1_",
        "injured _guard2_",
        "injured _guard3_",
        "injured _guard4_",
        "injured _guard5_",
        "injured _guard6_",
        "injured _guard7_",
        "injured _guard8_",
        "injured _guard9_",
        "injured _guard10_",
        "say 1023",
        "setvar _hostile_"
      ]
    },
    {
      "head": "_clickedDoorGuard_ task:",
      "do": [
        "clicked foe _doorGuard_ ",
        "say 1048"
      ]
    },
    {
      "head": "_makeHostile_ task:",
      "do": [
        "when _hostile_ and _insideFort_",
        "clear _permit_",
        "start timer _killAll_",
        "enemies makehostile",
        "create foe _soldiers_ every 1 minutes 2 times with 100% success",
        "create foe _soldiers_ every 2 minutes indefinitely with 100% success"
      ]
    },
    {
      "head": "_chaseHostile_ task:",
      "do": [
        "when _hostile_ and not _insideFort_ and _atFort_",
        "say 1025",
        "create foe _soldiersChase_ every 1 minutes 4 times with 100% success"
      ]
    },
    {
      "head": "_submission_ task:",
      "do": [
        "killed 60 _soldiers_ saying 1022",
        "unset _clickedCaptain_ _clickedLord_ _lordPaid_ _hostile_",
        "stop timer _killAll_",
        "enemies clear",
        "setvar _permit_"
      ]
    },
    {
      "head": "_cancelHostile_ task:",
      "do": [
        "when _permit_ and _hostile_ and not _rescued_",
        "stop timer _killAll_",
        "enemies clear",
        "unset _hostile_"
      ]
    },
    {
      "head": "_cancelKillAll_ task:",
      "do": [
        "when _rescued_ and _hostile_ and _atFort_",
        "stop timer _killAll_"
      ]
    },
    {
      "head": "_killAll_ task:",
      "do": [
        "end quest saying 1003"
      ]
    },
    {
      "head": "_lordNoIntro_ task:",
      "do": [
        "when _clickedLord_ and not _intro_",
        "prompt 1038 yes _lordAnger_ no _lordAvoid_"
      ]
    },
    {
      "head": "_lordAvoid_ task:",
      "do": [
        "clear _clickedLord_"
      ]
    },
    {
      "head": "_lordAnger_ task:",
      "do": [
        "say 1030",
        "setvar _hostile_"
      ]
    },
    {
      "head": "_lordNoIntro2_ task:",
      "do": [
        "when _clickedLord_ and not _intro_ and _lordAvoid_",
        "start task _lordAnger_"
      ]
    },
    {
      "head": "_lordIntro_ task:",
      "do": [
        "when _clickedLord_ and _intro_ and not _ask_ and not _hostile_",
        "say 1031",
        "say 1032",
        "setvar _ask_",
        "clear _clickedLord_"
      ]
    },
    {
      "head": "_lordAsk_ task:",
      "do": [
        "when _clickedLord_ and _intro_ and _ask_ and not _request_",
        "say 1033",
        "clear _clickedLord_"
      ]
    },
    {
      "head": "_lordRequest_ task:",
      "do": [
        "when _clickedLord_ and _request_ and not _permit_ and not _hostile_ and not _denied_ and not _haveContract_",
        "say 1034",
        "setvar _denied_",
        "clear _clickedLord_"
      ]
    },
    {
      "head": "_lordForce_ task:",
      "do": [
        "when _clickedLord_ and _haveContract_ and not _permit_",
        "say 1036",
        "clear _clickedLord_ _clickedArmorer_ _clickedCaptain_",
        "setvar _permit_",
        "take _dbContract_ from pc"
      ]
    },
    {
      "head": "_lordPay_ task:",
      "do": [
        "when _clickedLord_ and _denied_ and not _haveContract_ and not _permit_",
        "pay 1000000 money do _lordPaid_ otherwise do _lordGoAway_"
      ]
    },
    {
      "head": "_lordGoAway_ task:",
      "do": [
        "say 1033",
        "clear _lordPay_ _clickedLord_ _lordGoAway_"
      ]
    },
    {
      "head": "_lordPaid_ task:",
      "do": [
        "say 1035",
        "clear _clickedCaptain_ _clickedLord_ _clickedArmorer_",
        "unset _lordPay_",
        "setvar _permit_"
      ]
    },
    {
      "head": "_lordHavePermit_ task:",
      "do": [
        "when _clickedLord_ and _request_ and _permit_ and not _hostile_",
        "say 1037"
      ]
    },
    {
      "head": "_captainNoIntro_ task:",
      "do": [
        "when _clickedCaptain_ and not _intro_ and not _hostile_",
        "say 1040",
        "setvar _intro_",
        "clear _clickedCaptain_"
      ]
    },
    {
      "head": "_captainIntro_ task:",
      "do": [
        "when _clickedCaptain_ and _intro_ and not _ask_",
        "say 1041",
        "clear _clickedCaptain_"
      ]
    },
    {
      "head": "_captainAsk_ task:",
      "do": [
        "when _clickedCaptain_ and _intro_ and _ask_ and not _request_",
        "say 1042",
        "clear _clickedCaptain_"
      ]
    },
    {
      "head": "_captainShow_ task:",
      "do": [
        "when _clickedCaptain_ and _request_ and _haveContract_ and not _permit_",
        "say 1044",
        "clear _clickedCaptain_"
      ]
    },
    {
      "head": "_captainHavePermit_ task:",
      "do": [
        "when _clickedCaptain_ and _permit_ and not _hostile_",
        "say 1043"
      ]
    },
    {
      "head": "_armorerHostile_ task:",
      "do": [
        "when _clickedArmorer_ and _hostile_ and not _permit_",
        "say 1058",
        "clear _clickedArmorer_"
      ]
    },
    {
      "head": "_armorerNoIntro_ task:",
      "do": [
        "when _clickedArmorer_ and not _intro_ and not _hostile_ and not _permit_",
        "say 1050",
        "clear _clickedArmorer_"
      ]
    },
    {
      "head": "_seenTrespassing_ task:",
      "do": [
        "when _armorerNoIntro_ and not _stealth_",
        "setvar _hostile_",
        "say 1021"
      ]
    },
    {
      "head": "_armorerIntro_ task:",
      "do": [
        "when _clickedArmorer_ and _intro_ and not _ask_ and not _permit_",
        "say 1051",
        "clear _clickedArmorer_"
      ]
    },
    {
      "head": "_armorerAsk_ task:",
      "do": [
        "when _clickedArmorer_ and _intro_ and _ask_ and not _request_",
        "say 1052",
        "say 1053",
        "say 1054",
        "log 1011 step 2",
        "setvar _request_",
        "clear _clickedArmorer_"
      ]
    },
    {
      "head": "_armorerContract_ task:",
      "do": [
        "when _clickedArmorer_ and _insideFort_ and _haveContract_ and not _permit_",
        "say 1055",
        "clear _clickedArmorer_"
      ]
    },
    {
      "head": "_rescue_ task:",
      "do": [
        "when _clickedArmorer_ and _permit_ ",
        "say 1059",
        "log 1049 step 5",
        "hide npc _armorer_ ",
        "add _armorer_ face",
        "change repute with _armorer_ by +80",
        "setvar _rescued_",
        "clear _clickedContact_",
        "unset _contactMeetDB_ _contactContract_"
      ]
    },
    {
      "head": "_stealth_ task:",
      "do": [
        "when skill Stealth is at least 80"
      ]
    },
    {
      "head": "_streetwise_ task:",
      "do": [
        "when skill Streetwise is at least 60"
      ]
    },
    {
      "head": "_pickpocket_ task:",
      "do": [
        "when skill Pickpocket is at least 50"
      ]
    },
    {
      "head": "_crit_ task:",
      "do": [
        "when skill CriticalStrike is at least 70"
      ]
    },
    {
      "head": "_backstab_ task:",
      "do": [
        "when skill Backstabbing is at least 60"
      ]
    },
    {
      "head": "_thief_ task:",
      "do": [
        "when _stealth_ and _pickpocket_"
      ]
    },
    {
      "head": "_backKill_ task:",
      "do": [
        "when _stealth_ and _backstab_"
      ]
    },
    {
      "head": "_critKill_ task:",
      "do": [
        "when _streetwise_ and _crit_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>__fort_ is no longer on alert for you, and have locked the doors.",
        "<ce>You have failed to rescue _armorer_ from his predicament in the",
        "<ce>____fort_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Excellent work Master, I'm so pleased that ",
        "<ce>you were able to rescue _armorer_ from ",
        "<ce>__fort_ all the way out here in the",
        "<ce>____fort_. I feel much better now ",
        "<ce>that the sitution has been resolved",
        "<ce>so satisfactorily.",
        "<ce>",
        "<ce>It's been an absolute privilege to watch someone ",
        "<ce>of your experience and expertise at work, Master ",
        "<ce>%pcl. I can certainly see why you're a master  ",
        "<ce>of the guild. Please do pop in and say hello if you're",
        "<ce>ever up in these mountains again, won't you?",
        "<ce>",
        "<ce>[You make a note of where _armorer_ said he  ",
        "<ce> was headed to in your notebook, and say goodbye]"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce> The guards over at the __fort_",
        "<ce> in ____fort_ have such fancy ",
        "<ce> armor. I wonder where they get such ",
        "<ce> workmanship?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce> You're that %ra that rescued the master",
        "<ce> armorer _armorer_ from ",
        "<ce> __fort_. Bloody nobility. Think",
        "<ce> they can treat commoners like dirt and",
        "<ce> get away with it. Praise be for champions",
        "<ce> like you who help the common folk."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt:",
        " I met with _contact_ of the Fighters Guild",
        " in __guild_ who told me about the rumors regarding ",
        " a master armorer called _armorer_ who has not ",
        " been seen for a long time.",
        "    I'm investigating to see if I can find out where ",
        " these troops with fine armor are from, what's going ",
        " on, and whether or not it's connected with %g3 ",
        " disappearance."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "on %qdt:",
        " I have found the armorer, _armorer_. He is  ",
        " trapped at __fort_ in servitude to a noble called",
        " _lord_. He and his troops seem to be nothing",
        " more than brigands and renegades, and you suspect ",
        " this lord is probably the disgraced or illegitimate",
        " son of some noble family somewhere. ",
        "    They have kept the smith trapped by taking out a ",
        " contract with the Dark Brotherhood and threatening his ",
        " daughter with death. Fighting the entire garrison at the ",
        " fort is unlikely to be possible, so I need to get hold of ",
        " this contract to free _armorer_ from the villainous ",
        " clutches of _lord_. Maybe I should pay my guild",
        " contact in __guild_ a visit to see if a meeting with ",
        " the Dark Brotherhood can be arranged.",
        "    Alternatively, _lord_ has agreed to release",
        " the smith if I pay the ridiculous sum of a million ",
        " gold pieces."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "on %qdt:",
        " My guild contact in __guild_, _contact_, ",
        " has arranged a meeting for me with the Dark ",
        " Brotherhood over in __dbTavern_. ",
        "    They will wait for me in a tavern called ",
        " _dbTavern_. Look for someone called ",
        " _dbContact_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "on %qdt:",
        " At a meeting with a representative of the Dark",
        " Brotherhood I discovered that this contract is ",
        " unsanctioned. Due to my good standing with the ",
        " Dark Brotherhood, they are going to deal with ",
        " this renegade swiftly, retrieving the contract ",
        " and delivering it directly to me within the week. ",
        " Whoever this transgressing member is, they're ",
        " about to regret ever having taken money from ",
        " _lord_ against the code of their order!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "on %qdt:",
        " At a meeting with a representative of the Dark",
        " Brotherhood I discovered that this contract is ",
        " unsanctioned. The brotherhood met with me out ",
        " of respect for my rank in the Fighters Guild, ",
        " but they are not going to deal with this ",
        " transgressing brother until they're ready to do ",
        " so, which is not quick enough for my purposes. ",
        "    However, I have been permitted to retrieve ",
        " the contract myself on the understanding that I ",
        " do it quietly without hurting any other members ",
        " in the process. If I do, there will be costly ",
        " consequences. I should be able to find the ",
        " renegade member at __dbHideout_ ",
        " in _dbHideout_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "on %qdt:",
        " Thankfully I was able to release _armorer_ from",
        " his entrapment by _lord_ at __fort_.",
        " He has headed south to a small town called Pjiga in",
        " the Mournoth region to set up a new forge and teach",
        " an apprentice."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "on %qdt:",
        " Thankfully I was able to release _armorer_ from",
        " his entrapment by _lord_ at __fort_.",
        "    He has headed west to a small town called Penmore",
        " in Glenpoint to set up a new forge and teach an ",
        " apprentice."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "on %qdt:",
        " Thankfully I was able to release _armorer_ from",
        " his entrapment by _lord_ at __fort_.",
        "    He has headed south west to a small town called ",
        " Paponirea in Tigonus to set up a new forge and",
        " teach an apprentice."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "on %qdt:",
        " My guild contact in __guild_, _contact_, ",
        " has employed some local rangers to locate the source",
        " of these well-armored warriors the locals are talking",
        " about.",
        "    My contact will send me a letter once the trackers",
        " return, which should be after three or so days."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "on %qdt:",
        " My guild contact in __guild_, _contact_, ",
        " has given me his notes made from the eyewitness accounts",
        " of three reliable witnesses, hopefully giving clues to",
        " the wherabouts of the mysterious troops and their leader."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>[A guard to your left speaks to you as you enter]",
        "<ce>",
        "<ce>Hey, who're you? What're ya doing 'ere an' whaddya ya ",
        "<ce>want %ra? Yeah, over 'ere on your left! Oy, you deaf?",
        "<ce>",
        "<ce>You'd best go 'n speak to _captain_ immediately!",
        "<ce> ",
        "<ce>Continue further down to the left here, an' then",
        "<ce>go inna the large hall. He wears a yellow tunic ",
        "<ce>an' red cape, you can't miss 'im. Keep ya weapons ",
        "<ce>sheathed and don't try any funny stuff, or we'll ",
        "<ce>'ave your guts fer garters."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>[A guard behind you sees you speaking and calls out]",
        "<ce>",
        "<ce>Hey, what are you doing in there? You've made a big ",
        "<ce>mistake, we don't take kindly to trespassers here.",
        "<ce>",
        "<ce>You'll not leave here alive %ra..."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>[As you slice through yet another of their number, the lord shouts]",
        "<ce>",
        "<ce>%oth! This bloody %ra's a Daedra in human form or something...  ",
        "<ce>",
        "<ce>EVERYONE STOP!",
        "<ce>",
        "<ce>We surrender Master %pcl. ",
        "<ce>",
        "<ce>Take _armorer_ and just leave, he's not worth the",
        "<ce>loss of so many warriors for, no matter how good the ",
        "<ce>armor he makes is."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>Argghhh. You're going to pay in blood for that, %ra!"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>You've arrived back at __fort_ but you failed to retrieve the",
        "<ce>contract from the renegade Dark Brother. You only have two",
        "<ce>options left to rescue _armorer_, either pay the 1 million gold ",
        "<ce>gold or fight an entire garrison of soldiers. Neither option is",
        "<ce>particularly appealing."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>The warriors of __fort_ and their leader are enraged and will",
        "<ce>be searching for you for the next couple of days"
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>You've finally found __fort_ out here in the remote hills",
        "<ce>of ____guild_. It's way off the beaten track and ",
        "<ce>miles away from anyplace else. ",
        "<ce>",
        "<ce>They must have rebuilt the place from an old ruin, as you ",
        "<ce>can see obvious sign of repairs and evidence that a large",
        "<ce>group is living at the fort. Significant construction work",
        "<ce>has taken place relatively recently. You suspect the fort ",
        "<ce>cellars have been converted to a barracks. This place is ",
        "<ce>likely to be more dangerous than it might first appear."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>Eyewitness reports regarding the finely armored warriors ",
        "<ce>seen in the region recently from _contact_.",
        "<ce>",
        "1: While out with his sheep, a shepherd from Moorton Farm",
        "  had a few sheep 'confiscated' by a group of well-armored ",
        "  'knights'. The sheep pastures are to the east of their",
        "  farm and the warriors headed off that way.",
        "<ce>",
        "2: A well dressed, but rude '_captain_' insisted on ",
        "  buying all the wine from the Hawkwing Orchard cheaply. He ",
        "  was backed up by several rough looking men in fine armor. ",
        "  They appeared to take the wine barrels towards the south.",
        "  (don't mix this up with Hawking Orchard a ways to the west)",
        "<ce>",
        "3: A funeral procession headed for the Masterhart Graveyard",
        "  was forced off the road by a unit of well-armed men ",
        "  heading northeast. They showed absolutely no concern or ",
        "  respect for either the funeral goers, or the deceased.",
        "<ce>"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>What's this, a mangy %ra?",
        "<ce>",
        "<ce>You think you can just barge in here and speak to me?",
        "<ce>",
        "<ce>Captain, have the guards chase this idiot out of here!"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>So, you're here from the Fighters Guild? I'm sure my",
        "<ce>captain has told you to behave yourself, see that ",
        "<ce>you do so else my guards get some free training.",
        "<ce>",
        "<ce>Does the guild need help from us with something?",
        "<ce>I might consider it for a large fee.",
        "<ce>",
        "<ce>Come on, what do you want? Out with it!"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>Who makes our armor? Haha. ",
        "<ce>Well, who made your armor, %ra?",
        "<ce>",
        "<ce>That's a bit of an impertinent question, but there's a ",
        "<ce>simple answer. We have our own armorer, of course.",
        "<ce>",
        "<ce>Does that surprise you, that we have such a fine smith all",
        "<ce>the way out here in the middle of nowhere? You city types",
        "<ce>are so arrogant. No, he doesn't want to work for anyone",
        "<ce>else, and I won't allow him to freelance.",
        "<ce>",
        "<ce>You're out of luck."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>Do you have something else to discuss with me? No?",
        "<ce>Then get out of my face and stop bothering me, %ra."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>So _armorer_ wishes to leave does he? Bah! ",
        "<ce>Who would craft our armor then, I ask you? How would  ",
        "<ce>we protect ourselves from invaders, eh? No, %ra, ",
        "<ce>he's staying right where he is.",
        "<ce>",
        "<ce>Tell you what. I'm not an unreasonable man. If you cover ",
        "<ce>the expense of hiring a new armorer, then I'll release him.",
        "<ce>I'd say about 1 million gold would suffice. That will be ",
        "<ce>rather difficult you say? Don't worry, I take credit notes.",
        "<ce>",
        "<ce>[He smirks and waves you away]"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>What? You actually got... hmmm, yes, that's about enough.",
        "<ce> ",
        "<ce>All right then, I’ll release _armorer_. You got quite the",
        "<ce>bargain there guildmaster! Now take him and get out of here.",
        "<ce>",
        "<ce>[He can barely contain his amusement and mirth]"
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce>%oth! How the hell did you get hold of that? ",
        "<ce>",
        "<ce>The Brotherhood has failed me, curse them. Seems I  ",
        "<ce>underestimated you %ra. ",
        "<ce>",
        "<ce>Okay, fine then, take _armorer_ with you!",
        "<ce>",
        "<ce>We're going to miss his craftmanship but I know when the ",
        "<ce>game is up. Just know that your seniority within the ",
        "<ce>Fighters Guild is the only reason you're even leaving ",
        "<ce>here alive. I suggest that you don't ever cross our path ",
        "<ce>again, %ra."
      ]
    },
    {
      "id": 1037,
      "lines": [
        "<ce>Get out of here. Begone!"
      ]
    },
    {
      "id": 1038,
      "lines": [
        "<ce>You were warned to not approach _lord_ before",
        "<ce>before speaking to _captain_ first.",
        "<ce>",
        "<ce>Do you want to ignore this advice?"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>What business do you have with us, %ra?",
        "<ce>",
        "<ce>Well, well. A Master of the Fighters Guild you say?",
        "<ce>",
        "<ce>We have no issues with the Fighters Guild, ",
        "<ce>so let's keep it that way, eh?",
        "<ce>",
        "<ce>You may move around our fortress freely and speak",
        "<ce>with our lord. But, don't cause any trouble or do",
        "<ce>anything stupid as we won't hesitate to cut you",
        "<ce>down, representative of the Fighters Guild or not."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>Where do we get such fine quality armor? Well you're ",
        "<ce>a nosey %ra aren't you? I'm not going to answer that,  ",
        "<ce>ask our lord, but I suggest you tread carefully."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>You want _armorer_? I warn you, _lord_ ",
        "<ce>has become quite attached to our armorer  ",
        "<ce>and his craftmanship."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>If not for the beef it would start with the Fighters  ",
        "<ce>Guild, I'd have the men carve you open like a pig.  ",
        "<ce>Just take the damn smith and get out of here. ",
        "<ce>",
        "<ce>We don't ever want to see you again."
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>Where did you get that from? Damn you, _lord_",
        "<ce>is going to be in a bad mood for weeks. Curses on you",
        "<ce>and your pox ridden guild. "
      ]
    },
    {
      "id": 1048,
      "lines": [
        "<ce>What ya looking at?",
        "<ce>",
        "<ce>We're watching ya, so come on, jus' giv'us an excuse... ",
        "<ce>We like fightin' folk like you, hell, any folk what",
        "<ce>get in our way."
      ]
    },
    {
      "id": 1049,
      "lines": [
        "on %qdt:",
        " Thankfully I was able to release _armorer_ from",
        " his entrapment by _lord_ at __fort_.",
        " I'm taking him back to the _guild_ in ",
        " __guild_ so we can discuss what comes next."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>Who the hell are you? Go away, or you'll get us both killed.",
        "<ce>Heavens above leave damn you! Before the guards see you."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>[He glances nervously over your shoulder as you speak..]",
        "<ce>",
        "<ce>Who the hell are you? Go away, or you'll get me into trouble.",
        "<ce>I can't want to be seen talking to you."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>I overheard a guard saying that you were asking the lord ",
        "<ce>about me. Franky, I'm amazed you're still alive, and even ",
        "<ce>more surprised you're able to wander freely about the ",
        "<ce>place. Seems like it might be safe to talk to you then.",
        "<ce>",
        "<ce>I'm _armorer_ and I'm trapped here, Master %pcl. ",
        "<ce>",
        "<ce>Been here for nearly two years now, making armor for these",
        "<ce>damned bandits. Oh, don't let them fool you, their 'lord' is",
        "<ce>not noble in any way. No, he's led this band of renegades",
        "<ce>and cut-throats for years and they cleared out and setup",
        "<ce>in this fort a few years back. They use it as a base, as ",
        "<ce>it's pretty isolated up here in the mountains, they can ",
        "<ce>operate from here with relative impunity."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>How did I end up trapped here you ask? Gambling and drinking.",
        "<ce>",
        "<ce>After my wife died and my daughter married, I decided to travel",
        "<ce>some while I still could. So, I sold my forge, hung up my tools",
        "<ce>and travelled around for several months before ending up in",
        "<ce>these mountains. One night I was too deep in my cups, as I was",
        "<ce>missing my wife something fierce, and started gambling with",
        "<ce>some local lord. Seemed more like a ruffian, but he had money.",
        "<ce>Ended up with quite the debt to this 'lord' and we came to an",
        "<ce>arrangement where I would work crafting armor for him and his ",
        "<ce>men to pay off the debt."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>Three months! It was only supposed to be for three months.",
        "<ce>",
        "<ce>But when the time was up, and I started preparing to",
        "<ce>leave, they surrounded me and told me I was going ",
        "<ce>nowhere. I knew I couldn't fight my way out alone, so I",
        "<ce>began to make plans to sneak out and escape, but the ",
        "<ce>captain came and made it very clear that if I were to go ",
        "<ce>missing, that my daughter would die. This cursed 'lord' ",
        "<ce>has paid the Dark Brotherhood for a contract on her, to ",
        "<ce>be carried out on his word if I go missing. That damnable ",
        "<ce>cut-throat son of a bitch knew he had me, and I've been",
        "<ce>here ever since.",
        "<ce>",
        "<ce>My daughter's all I have left now, since my wife passed. ",
        "<ce>She lives with her husband, farming peacefully. I'll never  ",
        "<ce>let her come to harm, which means I am trapped here in ",
        "<ce>servitude until I die, unless some miracle occurs."
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>How on earth did you get hold of the contract, %pcf?",
        "<ce>Bloody hell, that doesn't matter - maybe tell me later, the ",
        "<ce>important thing is you've given me my freedom back. Thank ",
        "<ce>the heavens, you're my savior. I'll be ready to leave just",
        "<ce>as soon as you've shown it to _lord_, so he ",
        "<ce>knows that his scheme is dead and buried then we can",
        "<ce>be on our way."
      ]
    },
    {
      "id": 1058,
      "lines": [
        "<ce>%oth %ra, you're crazy! ",
        "<ce>You'll never beat a whole garrison by yourself. ",
        "<ce>Dibella have mercy on your soul."
      ]
    },
    {
      "id": 1059,
      "lines": [
        "<ce>%oth! Thank you so much, %pcf. ",
        "<ce>",
        "<ce>I never thought the day would come!",
        "<ce>Come on, let's get the hell out of here."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>Welcome to __guild_, Master %pcl.",
        "<ce> ",
        "<ce>My name is _contact_ and I'm very pleased",
        "<ce>to see you here indeed, since the situation we have   ",
        "<ce>is a rather perplexing one to say the least.",
        "<ce>",
        "<ce>We've been hearing rumors of a local noble whose soldiers ",
        "<ce>and personal guard have been seen clad in unusually fine ",
        "<ce>armor. Thing is, no one knows anything much about this",
        "<ce> 'noble'. Not where he resides or what family he's from.",
        "<ce>",
        "<ce>I've been looking into the matter for a while now, and",
        "<ce>have found three reliable locals who've witnessed ",
        "<ce>them firsthand and gathered their accounts."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>I've taken the liberty of making inquiries with a ",
        "<ce>local group of rangers about tracking down these  ",
        "<ce>soldiers and their mysterious leader. Unfortunately,   ",
        "<ce>expertise like this doesn't come cheap, and it will ",
        "<ce>cost 7000 gold pieces to engage their services. ",
        "<ce>",
        "<ce>Alternatively, you could try to search for the ",
        "<ce>location yourself. I can give you my notes with    ",
        "<ce>accounts provided by the three reliable local",
        "<ce>eye-witnesses, which is all we have to go on.",
        "<ce>",
        "<ce>So, would you like me to employ the trackers? ",
        "<ce>I'll obviously need you to provide the 7000 ",
        "<ce>gold to cover their price, if that's okay?"
      ]
    },
    {
      "id": 1161,
      "lines": [
        "<ce>You don't have the 7000 gold? So should I cancel hiring",
        "<ce>the rangers? You'll need to track them down yourself ",
        "<ce>using my notes of the witness accounts if we cancel."
      ]
    },
    {
      "id": 1062,
      "lines": [
        "<ce>Fair enough, it's not a trivial sum so I understand not ",
        "<ce>wanting to spend that much. Here you go, here are my",
        "<ce>notes made when speaking to the three witnesses.",
        "<ce>",
        "<ce>Good luck and let me know if you need any help once you",
        "<ce>track down these troops and their leader, and hopefully ",
        "<ce>also discover a bit more about the situation. Do tread ",
        "<ce>carefully, I doubt that they'll be very forgiving if you ",
        "<ce>anger them from the sound of the reports."
      ]
    },
    {
      "id": 1063,
      "lines": [
        "<ce>Alright then, I'll get in touch with the trackers and have",
        "<ce>them start as soon as you return with the money, assuming ",
        "<ce>you still want to proceed. They don't accept letters of ",
        "<ce>credit, so you need to bring me real gold pieces."
      ]
    },
    {
      "id": 1064,
      "lines": [
        "<ce>Thank you for bringing the gold, Master %pcl. I'm glad",
        "<ce>not to have to cover the cost from my own meagre pocket.",
        "<ce>",
        "<ce>I'll contact the trackers and have them start their search ",
        "<ce>immediately. They said that with the vague directions and ",
        "<ce>such a large and inhospitable area to cover, it will likely",
        "<ce>take three or four days to cover the area. Once I hear from ",
        "<ce>them, I shall send you a letter with their findings."
      ]
    },
    {
      "id": 1065,
      "lines": [
        "<ce>A youthful redguard, wearing mismatched pieces of ",
        "<ce>worn armor, steps confidently up to you with a",
        "<ce>letter in his calloused hand.",
        "<ce>",
        "<ce>\"Letter from the Guild, Master %pcl.\"",
        "        <--->",
        "<ce>A scarred nord woman briskly walks up to you. She shifts",
        "<ce>one of her many weapons aside, pulls out a crumpled letter",
        "<ce>and thrusts it into your hands before striding away.",
        "        <--->",
        "<ce>An armored argonian slithers up to you. They hold ",
        "<ce>hold up a letter in one claw and hiss at you,",
        "<ce>\"I erect the spine of greeting, Master %pcl.\" ",
        "<ce>before passing you the letter. They take a pace",
        "<ce>back, bow, and then swiftly disappear into the crowd."
      ]
    },
    {
      "id": 1066,
      "lines": [
        "Master %pcn,",
        " ",
        "    Great news, the trackers we employed have found the ",
        "noble and his warriors. Turns out they've taken residence ",
        "in an old fortified monastery somewhere east of __guild_. ",
        "It is in the hills, way off the beaten track, and miles ",
        "away from anywhere else.",
        "<ce>",
        "    They must have rebuilt the place, as by all accounts",
        "it's been rundown for several generations to the point ",
        "where most locals are not even aware of its existence. ",
        "<ce>",
        "    The place is called __fort_ and I've enclosed",
        "a map of how to reach it. Good luck and let me know if",
        "you need any help once you uncover a bit more about the ",
        "situation. Tread carefully, I doubt that they'll be very",
        "forgiving if you anger them.",
        " ",
        "<ce>                           Yours sincerely,",
        " ",
        "<ce>                            _contact_"
      ]
    },
    {
      "id": 1067,
      "lines": [
        "<ce>What? A Dark Brotherhood contract on his daughter?",
        "<ce>That's obscene!",
        "<ce>",
        "<ce>I will setup a meeting for you with the brotherhood,",
        "<ce>as they should be willing to at least meet with a ",
        "<ce>master of our guild out of respect. However, whether ",
        "<ce>they will help you is another matter entirely.",
        "<ce>",
        "<ce>Go to _dbTavern_ over in __dbTavern_, I'll",
        "<ce>ensure that a representative will be waiting for ",
        "<ce>you. Be careful around the dark brothers, they ",
        "<ce>are not to be trifled with."
      ]
    },
    {
      "id": 1068,
      "lines": [
        "<ce>I hope you're able to retrieve the contract and ",
        "<ce>free _armorer_, %pcf. Remember, be careful around",
        "<ce>the dark brothers, we want to keep on their good",
        "<ce>side for the sake of the guild."
      ]
    },
    {
      "id": 1069,
      "lines": [
        "<ce>Excellent work Master %pcl! ",
        "<ce>",
        "<ce>So you have retrieved the contract and now you ",
        "<ce>can free _armorer_. That's fantastic news.",
        "<ce>",
        "<ce>Bring him back here, so we can help arrange a nice  ",
        "<ce>quiet place for him to live. I'm sure we can find ",
        "<ce>somewhere suitable."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>Welcome to __guild_, _armorer_. ",
        "<ce>Please accept our help after your ordeal.",
        "<ce>",
        "<ce>Master %pcl, we will help him get back on his ",
        "<ce>feet and set up home with a new forge in a small ",
        "<ce>town somewhere nice and quiet.",
        "<ce>",
        "<ce>Where would you like to settle down, _armorer_?",
        "<ce>",
        "<ce>We're assuming someplace far away from the ",
        "<ce>____guild_..."
      ]
    },
    {
      "id": 1071,
      "lines": [
        "<ce>I'm not sure. To tell you the truth I'm just ",
        "<ce>grateful to be away from that cursed place and ",
        "<ce>out of _lord_'s clutches at last.",
        "<ce>",
        "<ce>I'm forever in your debt Master %pcl!",
        "<ce>",
        "<ce>Hmm, I think that I will settle somewhere peaceful with",
        "<ce>a new forge and finally take on an apprentice. I really",
        "<ce>should pass on my skills before I get too old, you know. ",
        "<ce>I'm certainly tired of crafting armor myself after the ",
        "<ce>past couple of years. Teaching will make a nice change.",
        "<ce>",
        "<ce>I can always make an exception for you though, %pcf.",
        "<ce>Although I can't ever repay you for rescuing me, I  ",
        "<ce>can forge custom armor for you once I'm settled down.",
        "<ce>down. Please do drop in and see me anytime."
      ]
    },
    {
      "id": 1072,
      "lines": [
        "<ce>Hmmm, which direction shall I head in then?",
        "<ce>",
        "<ce>Should I head to the West, maybe to the South, or",
        "<ce>perhaps even to the warmer climes of the South West?",
        "<ce>",
        "<ce>Any advice or thoughts on this matter Master %pcl?"
      ]
    },
    {
      "id": 1075,
      "lines": [
        "<ce>Okay then %pcf, I've decided to head south and settle in",
        "<ce>a small town called Pjiga in the Mournoth region. Please",
        "<ce>drop by any time you're in the area or if you need some",
        "<ce>particular armor crafted. You will always be welcome in",
        "<ce>my forge.",
        "<ce>",
        "<ce>Goodbye and thanks again!"
      ]
    },
    {
      "id": 1076,
      "lines": [
        "<ce>Okay then %pcf, I'm going to head west and settle in",
        "<ce>a small town called Penmore in Glenpoint. Please do ",
        "<ce>drop by any time you're in the area or if you need some",
        "<ce>particular armor crafted. You will always be welcome at",
        "<ce>my forge.",
        "<ce>",
        "<ce>Goodbye and thanks again!"
      ]
    },
    {
      "id": 1077,
      "lines": [
        "<ce>Okay then %pcf, I'm going to head south west to the sun",
        "<ce>and sand to settle in a small place called Paponirea in",
        "<ce>Tigonus. Please drop by any time you're in the area or ",
        "<ce>when you need some specifc armor crafted. You will always ",
        "<ce>be welcome at my home.",
        "<ce>",
        "<ce>Goodbye and thanks again!"
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>Greetings Master %pcl. Thank you, and your guild also,",
        "<ce>for bringing this to our attention. We were previously ",
        "<ce>unaware of this contract, which you say has been taken ",
        "<ce>out on a peasant woman as a means of blackmailing her",
        "<ce>father who's another commoner of no real consequence, ",
        "<ce>however skilled he may be at crafting armor. ",
        "<ce>",
        "<ce>Although the uninformed may think the Dark Brotherhood",
        "<ce>a simple group of killers for hire, nothing could be",
        "<ce>farther from the truth. A contract is a holy communion",
        "<ce>between us and our Dark Queen. To allow it to be used ",
        "<ce>for leverage in a labor dispute is beneath us.",
        "<ce>",
        "<ce>Our wayward member will have known this and, if they  ",
        "<ce>truly followed our code, would have refused the money.",
        "<ce>It seems that greed has corrupted them enough to sell",
        "<ce>unsanctioned contracts in the name of the Brotherhood."
      ]
    },
    {
      "id": 1081,
      "lines": [
        "<ce>You do not need to sully your own blade with this renegades",
        "<ce>blood, %pcn. Since you're a good friend of the brotherhood, ",
        "<ce>we will deal with this matter swiftly for you, and deliver",
        "<ce>the heretical contract directly to you within the next",
        "<ce>few days. We ask simply that when you have no more need of ",
        "<ce>this document, you will destroy this affront to our order."
      ]
    },
    {
      "id": 1082,
      "lines": [
        "<ce>We will deal with this renegade brother at some point",
        "<ce>and the contract will be void, but we do not feel any ",
        "<ce>urgency regarding the situation. There are many more  ",
        "<ce>important machinations and intrigues to deal with first. ",
        "<ce>",
        "<ce>You have our permission to go and deal with our wayard ",
        "<ce>member in the meantime. Be warned, however, do not harm",
        "<ce>any others of our order while doing this, else we will ",
        "<ce>hunt you down and exact vengence.",
        "<ce>",
        "<ce>Given the circumstances, we may make an exception for a hefty",
        "<ce>price, but if you are unable to pay, then there's nothing we",
        "<ce>can do and you will die.",
        "<ce>",
        "<ce>You will find this greedy traitor at _dbHideout_ ",
        "<ce>in __dbHideout_."
      ]
    },
    {
      "id": 1083,
      "lines": [
        "<ce> Reaching into your pack for something,",
        "<ce> you spy a note that was not there before.",
        "        <--->",
        "<ce> You feel a parchment slip into your hand and hear",
        "<ce> the sound of footsteps scampering away. There is ",
        "<ce> no other sign of the mysterious courier.",
        "        <--->",
        "<ce>A girl steps forward saying",
        "<ce>\"Letter for you %pcn.\"",
        "<ce>She hands you a note before sprinting away."
      ]
    },
    {
      "id": 1090,
      "lines": [
        "<ce>A contract between _lord_ and the Dark Brotherhood.",
        "<ce>It stipulates conditions for _lord_ to have",
        "<ce>_armorer_'s daughter murdered in the case of him ",
        "<ce>leaving _fort_ without _lord_'s permission."
      ]
    },
    {
      "id": 1091,
      "lines": [
        "<ce>You engage the renegade in conversation, putting them at",
        "<ce>ease using your knowledge of street level language and",
        "<ce>customs. As soon as their guard drops, you skillfully",
        "<ce>make a blindingly fast strike to the throat, crushing",
        "<ce>their windpipe. As the body sags, you catch it and",
        "<ce>quietly lower it to the floor. No one else has been",
        "<ce>alerted, so now you can retrieve the contract and leave. "
      ]
    },
    {
      "id": 1092,
      "lines": [
        "<ce>You sneak behind the renegade without them seeing you.",
        "<ce>As soon as you are close enough, you skillfully pilfer",
        "<ce>the contract without detection."
      ]
    },
    {
      "id": 1093,
      "lines": [
        "<ce>You sneak behind the renegade without them detecting you.",
        "<ce>As soon as you are close enough, you skillfully stab",
        "<ce>them through the back of the neck, severing the spine",
        "<ce>and straight through the throat. As they sag to the floor,",
        "<ce>gurgling blood, you catch the body and quietly lower it.",
        "<ce> No one else has been alerted, so now you can now",
        "<ce>retrieve the contract and leave. "
      ]
    },
    {
      "id": 1094,
      "lines": [
        "<ce>[You try to catch the renegade out, but are not skilled enough]",
        "<ce>",
        "<ce>You should not have come here. I don't like unexpected",
        "<ce>guests. My mates and I will cut you into little pieces."
      ]
    },
    {
      "id": 1105,
      "lines": [
        "After being rescued _armorer_ went to Pjiga in Mournoth."
      ]
    },
    {
      "id": 1106,
      "lines": [
        "After being rescued _armorer_ went to Penmore in Glenpoint. "
      ]
    },
    {
      "id": 1107,
      "lines": [
        "After being rescued _armorer_ went to Paponirea in Tigonus. "
      ]
    }
  ]
};
