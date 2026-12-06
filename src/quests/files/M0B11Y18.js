// Translated from vendor/dfu-quests/Quests/M0B11Y18.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B11Y18",
  "title": "Lord K'avar Quest Part I",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B11Y18.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _target_ at _targethouse_ at ten tonight",
        "done": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "mark": "_targethouse_"
      },
      {
        "id": "letter",
        "text": "Carry _target_'s letter to _ruler_ in Sentinel",
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "any": [
            {
              "task": "_S.18_"
            },
            {
              "task": "_S.17_"
            }
          ]
        }
      },
      {
        "id": "hunt",
        "text": "Capture or kill _traitor_ in his fortress, ___stronghold_",
        "open": {
          "task": "_S.23_"
        },
        "done": {
          "any": [
            {
              "task": "_S.29_"
            },
            {
              "task": "_S.36_"
            }
          ]
        },
        "mark": "_stronghold_"
      },
      {
        "id": "report",
        "text": "Return to _ruler_ with word of _traitor_",
        "open": {
          "any": [
            {
              "task": "_S.29_"
            },
            {
              "task": "_S.36_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_success_"
            },
            {
              "task": "_S.37_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "letter",
        "text": "Whose hands will the dying man's letter reach?",
        "choices": [
          {
            "id": "queen",
            "text": "Give it to the Queen",
            "sets": "_S.18_"
          },
          {
            "id": "traitor",
            "text": "Give it to the man it names",
            "sets": "_S.17_"
          }
        ]
      },
      {
        "id": "hunt",
        "text": "The traitor has fled. The Queen asks you to go after him.",
        "choices": [
          {
            "id": "hunt",
            "text": "Hunt him down",
            "sets": "_S.23_"
          },
          {
            "id": "decline",
            "text": "Decline",
            "sets": "_S.24_"
          }
        ]
      }
    ],
    "success": "loyal",
    "outcomes": [
      {
        "id": "betrayed",
        "text": "You sold the dead man's letter to the traitor it named.",
        "on": {
          "task": "_S.17_"
        },
        "pay": "betrayal",
        "standing": {
          "Queen_Akorithi": -5,
          "Lord_K'avar": 5
        }
      },
      {
        "id": "slain",
        "text": "The traitor is dead and the Queen remembers who did it.",
        "on": {
          "task": "_success_"
        },
        "pay": "greater",
        "standing": {
          "Queen_Akorithi": 5,
          "Court_of_Sentinel": 3
        }
      },
      {
        "id": "escaped",
        "text": "The traitor slipped away, but the Queen knows you tried.",
        "on": {
          "task": "_S.37_"
        },
        "pay": "standard",
        "standing": {
          "Queen_Akorithi": 3
        }
      },
      {
        "id": "loyal",
        "text": "The Queen has the letter. What she does with it is hers to decide.",
        "on": {
          "task": "_S.34_"
        },
        "pay": "standard",
        "standing": {
          "Queen_Akorithi": 2
        }
      },
      {
        "id": "outrun",
        "text": "The Queen has the letter, but _traitor_ was never run to ground.",
        "on": {
          "all": [
            {
              "task": "_S.18_"
            },
            {
              "task": "_gettraitor_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "Queen_Akorithi": 2
        }
      },
      {
        "id": "failed",
        "text": "The letter never reached anyone who could use it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_amulet_": {
      "item": "amulet"
    },
    "_reward_": {
      "item": "gold"
    },
    "_I.02_": {
      "item": "letter used 1030"
    },
    "_I.03_": {
      "item": "letter used 1031"
    },
    "_I.04_": {
      "item": "dead_body"
    },
    "_queenreward_": {
      "item": "magic_item"
    },
    "_traitorreward_": {
      "item": "diamond"
    },
    "_ruler_": {
      "person": "named Queen_Akorithi atHome"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_target_": {
      "person": "face 1 factiontype Knightly_Guard remote"
    },
    "_enemy_": {
      "person": "face 1 group Resident2 remote"
    },
    "_traitor_": {
      "person": "face 1 named Lord_K'avar"
    },
    "_L.00_": {
      "place": "remote dungeon"
    },
    "_stronghold_": {
      "place": "remote dungeon2"
    },
    "_tavern_": {
      "place": "local tavern"
    },
    "_targethouse_": {
      "place": "local house2"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_aide_": {
      "place": "remote dungeon"
    },
    "_S.00_": {
      "clock": "00:05 0 flag 1 range 0 1"
    },
    "_patsy_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_S.02_": {
      "clock": "3.11:20 13.21:20"
    },
    "_S.03_": {
      "clock": "00:35 0 flag 1 range 0 1"
    },
    "_S.05_": {
      "clock": "02:00"
    },
    "_gettraitor_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_S.35_": {
      "clock": "00:01"
    },
    "_F.00_": {
      "foe": "is 3 Archer"
    },
    "_mages_": {
      "foe": "is 2 Mage"
    },
    "_F.03_": {
      "foe": "is 3 Archer"
    },
    "_mtraitor_": {
      "foe": "is Ranger"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _enemy_ ",
        "start timer _S.03_ ",
        "start timer _S.02_ ",
        "start timer _patsy_ ",
        "log 1020 step 0 ",
        "place npc _enemy_ at _tavern_ ",
        "place npc _traitor_ at _palace_ ",
        "have _I.04_ set _deadbody_"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "have _amulet_ set _S.11_ "
      ]
    },
    {
      "head": "variable _patsy_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "place npc _traitor_ at _stronghold_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "hide npc _questgiver_ ",
        "give pc _I.02_ notify 1032 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 22:00 to 23:59 ",
        "start timer _S.05_ ",
        "hide npc _enemy_ ",
        "place npc _target_ at _targethouse_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place item _I.04_ at _targethouse_ ",
        "hide npc _target_ "
      ]
    },
    {
      "head": "_deadbody_ task:",
      "do": [
        "take _I.04_ from pc"
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _target_ ",
        "pc at _targethouse_ set _S.08_ ",
        "stop timer _S.05_ ",
        "log 1021 step 1 ",
        "hide npc _target_ ",
        "say 1041 ",
        "add _target_ face "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting _I.02_ and _enemy_ clicked ",
        "get item _amulet_ ",
        "say 1040 "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.06_ and not _S.08_ ",
        "_I.03_ used do _S.27_ ",
        "say 1042",
        "create foe _F.00_ every 1 minutes 1 times with 100% success ",
        "create foe _mages_ every 2 minutes 1 times with 100% success ",
        "start timer _S.00_ ",
        "log 1022 step 2 ",
        "get item _I.03_ ",
        "drop _target_ face "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "pc at _L.00_ set _S.12_ ",
        "when _S.11_ and _S.00_ ",
        "reveal _L.00_ ",
        "say 1043 ",
        "teleport pc to _L.00_ "
      ]
    },
    {
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clear _conhouse_ "
      ]
    },
    {
      "head": "_conhouse_ task:",
      "do": [
        "when _S.00_ and not _S.12_ ",
        "create foe _F.03_ every 30 minutes 5 times with 10% success "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "injured _F.03_ ",
        "say 1070 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "toting _I.03_ and _traitor_ clicked ",
        "prompt 1060 yes _S.17_ no _S.19_ "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "toting _I.03_ and _ruler_ clicked ",
        "prompt 1050 yes _S.18_ no _S.20_ ",
        "stop timer _patsy_"
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "start quest 500 500 ",
        "get item _traitorreward_ ",
        "say 1061 ",
        "make _traitorreward_ permanent ",
        "change repute with _traitor_ by +15 ",
        "remove foe _F.03_"
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "give pc _reward_ ",
        "change repute with _ruler_ by +15 "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "stop timer _S.02_ ",
        "get item _I.03_ ",
        "start task _S.02_ ",
        "say 1062 "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "get item _I.03_ "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _S.18_ and not _S.02_ ",
        "say 1054 "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when _S.18_ and _S.02_ ",
        "prompt 1051 yes _S.23_ no _S.24_ "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "pc at _stronghold_ set _S.26_ ",
        "start timer _gettraitor_ ",
        "reveal _stronghold_ ",
        "log 1023 step 3 ",
        "say 1052 "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "say 1053 "
      ]
    },
    {
      "head": "variable _gettraitor_",
      "do": []
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "hide npc _traitor_ ",
        "place foe _mtraitor_ at _stronghold_ "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "reveal _stronghold_ "
      ]
    },
    {
      "head": "_hittraitor_ task:",
      "do": [
        "injured _mtraitor_ ",
        "start timer _S.35_ ",
        "stop timer _gettraitor_ ",
        "say 1071 "
      ]
    },
    {
      "head": "_S.29_ task:",
      "do": [
        "killed 1 _mtraitor_ ",
        "say 1072 "
      ]
    },
    {
      "head": "_S.30_ task:",
      "do": [
        "clicked npc _ruler_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.29_ and _S.30_ ",
        "get item _queenreward_ ",
        "say 1055 ",
        "make _queenreward_ permanent "
      ]
    },
    {
      "head": "_S.32_ task:",
      "do": [
        "when _patsy_ and not _S.23_ "
      ]
    },
    {
      "head": "_S.33_ task:",
      "do": [
        "when _S.21_ or _success_ ",
        "destroy _traitor_ "
      ]
    },
    {
      "head": "_S.34_ task:",
      "do": [
        "when _S.21_ or _S.24_ "
      ]
    },
    {
      "head": "variable _S.35_",
      "do": []
    },
    {
      "head": "_S.36_ task:",
      "do": [
        "when _S.35_ and not _S.29_ ",
        "say 1073 ",
        "remove foe _mtraitor_"
      ]
    },
    {
      "head": "_S.37_ task:",
      "do": [
        "when _S.36_ and _S.30_ ",
        "get item _queenreward_ ",
        "say 1056 ",
        "make _queenreward_ permanent ",
        "unset _S.30_ "
      ]
    },
    {
      "head": "_S.38_ task:",
      "do": [
        "when _S.34_ or _S.37_ ",
        "start quest 501 501 "
      ]
    },
    {
      "head": "_S.39_ task:",
      "do": [
        "when _S.17_ or _gettraitor_ or _success_ "
      ]
    },
    {
      "head": "_S.40_ task:",
      "do": [
        "when _S.32_ or _S.38_ "
      ]
    },
    {
      "head": "_S.41_ task:",
      "do": [
        "when _S.39_ or _S.40_ ",
        "restore _questgiver_ ",
        "make _amulet_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_",
        "say 1003"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   %pcf, I have an important mission",
        "<ce>               that will require the utmost discretion.",
        "<ce>                I can't tell you more unless you agree",
        "<ce>                     to help me. What do you say?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                %oth, I had expected much more of you."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               An old friend of mine is in grave danger,",
        "<ce>                and needs an escort who is handy with a",
        "<ce>                blade and can keep a secret. Naturally,",
        "<ce>                    I thought of you. _target_ will",
        "<ce>              meet you at 10:00 tonight at _targethouse_.",
        "<ce>                %G will tell you more when you arrive.",
        "<ce>              I would come with you, but since I am known",
        "<ce>                as %g3 friend, I might lead %g3 enemies",
        "<ce>                 to %g2. Watch your back on this one."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                We have nothing more to discuss, %pcn."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            You alerted me to a grave threat to the realm.",
        "<ce>              Please accept my sincere thanks as well as",
        "<ce>                          this _reward_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>      _enemy_ has been recruiting mercenaries at ___stronghold_.",
        "<ce>                          I wonder what for?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>      Did you hear about that ambush in __targethouse_? An agent",
        "<ce>                 of the Queen of Sentinel was killed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>    It seems that one of the court nobles of Sentinel was plotting",
        "<ce>     against the throne, but the Queen found out and destroyed his",
        "<ce>                      fortress at ___stronghold_.",
        "                                     <--->",
        "<ce>       _ruler_'s forces attacked ___stronghold_, but I hear that",
        "<ce>        the target of the whole attack, a _traitor_, got away."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce> I hear you got through to _ruler_, although _target_ bought the farm."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>   What happened with that mission to escort  _target_  to  _ruler_?"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_ of the __questgiver_",
        " in ___questgiver_ asked me",
        " to meet _target_ at",
        " _targethouse_ at 10:00",
        " tonight. I know nothing else",
        " except that _target_ is",
        " in danger from powerful enemies."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I met with _target_, and",
        " we are proceeding to Sentinel."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " I was ambushed leaving _targethouse_,",
        " and _target_ was killed. Before",
        " %g died, however, %g slipped me a letter",
        " exposing _traitor_, a member of",
        " _ruler_'s court in Sentinel,",
        " as a traitor. _target_'s dying",
        " wish was that I deliver the letter",
        " to _ruler_. She will want",
        " to see this before =patsy_ days have passed."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdt:",
        " I showed _ruler_ the treasonous",
        " letter, but _traitor_ had",
        " already fled to his fortress",
        " of ___stronghold_.",
        " The Queen asked me to infiltrate",
        " the fortress and capture or kill",
        " _traitor_. She gave me =gettraitor_",
        " days to accomplish this mission",
        " and return to Sentinel."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Dear %pcn,",
        " ",
        " Change of plans. _questgiver_",
        " had to leave town quickly, and asked",
        " me to meet you in _tavern_.",
        " Please come at once. The matter",
        " is extremely urgent.",
        " ",
        "<ce>                                _enemy_"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "My dear _enemy_,",
        " ",
        " I am pleased to hear of your progress",
        " in training my forces at ___stronghold_.",
        " I will send more money as soon as I can",
        " raise it, as you will need to hire more",
        " troops if we hope to defeat _ruler_.",
        " You are surely correct that going into open",
        " battle against her is a lost cause, but I believe",
        " that even for a coup de main against the",
        " Castle itself, we will need more men.",
        " ",
        " We can discuss this matter further in",
        " person when I arrive at ___stronghold_",
        " in a few weeks. If you need to reach me",
        " in the meantime, I am staying in the Palace",
        " at __palace_. If all goes well, we may soon",
        " have a new ally. Once the situation here",
        " is proceeding smoothly again, I must return",
        " to Sentinel to pay my respects (perhaps my",
        " \"final respects\"!) to our dear Queen. Her",
        " agents have been dogging my steps lately,",
        " so I shall allay her suspicions by a show of",
        " fawning subservience which she so appreciates.",
        " ",
        " Keep me informed of your progress.",
        " ",
        "<ce>                            Most sincerely,",
        "<ce>                                    ",
        "<ce>                              _traitor_,",
        "<ce>                               __palace_"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                 A small child of indeterminate gender",
        "<ce>                    hands you a note, and runs away",
        "<ce>                  before you have a chance to react."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                         %pcn, right? I'm glad",
        "<ce>                     I managed to contact you. Did",
        "<ce>                      _questgiver_ tell you much",
        "<ce>                   about what was going on? I didn't",
        "<ce>                   think so. Suffice it to say that",
        "<ce>                    the Necromancers are involved.",
        "<ce>                Dangerous people to cross, indeed. But,",
        "<ce>                 I have an _amulet_ for you which will",
        "<ce>                warn you if agents of the Necromancers",
        "<ce>                   are nearby. Should come in handy.",
        "<ce>                     Keep a wary eye out, friend."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                      You are %pcn? _questgiver_",
        "<ce>                  described you well. I am _target_.",
        "<ce>                 We must proceed to Sentinel at once.",
        "<ce>                  I can tell you no more, except that",
        "<ce>                     the enemies of _ruler_ would",
        "<ce>                         give much to stop us."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                     _target_ gasps, and you turn",
        "<ce>               to see a feathered shaft protruding from",
        "<ce>                 %g3 chest. As %g sinks to %g3 knees,",
        "<ce>            %g slips a letter into your hand, and murmurs,",
        "<ce>                                    ",
        "<ce>                 \"_traitor_ is a traitor to Sentinel.",
        "<ce>                    You must get this to _ruler_.\"",
        "<ce>                                    ",
        "<ce>                           _target_ is dead."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                You are suddenly surrounded by a bright",
        "<ce>                 glow. Looking down, you see that the",
        "<ce>                    light is coming from the amulet",
        "<ce>                     _enemy_ gave you. The ground",
        "<ce>                   seems to open beneath your feet,",
        "<ce>                       and darkness engulfs you."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                   Do you give the treasonous letter",
        "<ce>                              to _ruler_?"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                 \"Yes? What's this letter? Dear %god,",
        "<ce>                  _traitor_ is plotting against me?!",
        "<ce>                Guards! Search the Castle for _traitor_",
        "<ce>                     and bring him to me at once.\"",
        "<ce>                                    ",
        "<ce>                Several guards run from the room. A few",
        "<ce>             minutes later one returns. With a salute, he",
        "<ce>            reports that _traitor_ is nowhere to be found.",
        "<ce>                                    ",
        "<ce>                         _ruler_ turns to you:",
        "<ce>                                    ",
        "<ce>              \"He must have been alerted that his treason",
        "<ce>               was about to be uncovered. Most likely he",
        "<ce>                 has retired to this ___stronghold_ he",
        "<ce>           refers to in his letter. Under the circumstances,",
        "<ce>           I would prefer to avoid a direct attack. You are",
        "<ce>          familiar with the area, yes? Would you perform one",
        "<ce>        more service for me and bring this traitor to justice?\""
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                %pcn, you are proving most loyal to the",
        "<ce>           throne of Sentinel. I will wait =gettraitor_ days",
        "<ce>                before assaulting _traitor_'s fortress.",
        "<ce>             I hereby proclaim _traitor_ outlaw -- capture",
        "<ce>               him if you can, but kill him if you must."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>                Very well. I will deal with him myself."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>                _ruler_ opens the letter and reads it.",
        "<ce>                     Her face darkens with anger.",
        "<ce>                                    ",
        "<ce>                        \"There can be no doubt.",
        "<ce>                         This is his personal",
        "<ce>                          seal and signature.",
        "<ce>                           Guards! Go to the",
        "<ce>                         Great Hall and seize",
        "<ce>                          _traitor_ at once,",
        "<ce>                    and throw him in the dungeon.\"",
        "<ce>                                    ",
        "<ce>                           She turns to you."
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>                 So be it. _traitor_ chose his course,",
        "<ce>               and paid the consequences, thanks to you.",
        "<ce>                  Here is an enchanted _queenreward_",
        "<ce>                     for your service to Sentinel."
      ]
    },
    {
      "id": 1056,
      "lines": [
        "<ce>                  %oth! _traitor_ is a slippery one,",
        "<ce>                  indeed. Well, I will track him down",
        "<ce>                  eventually, never fear. Sentinel's",
        "<ce>                  justice will pursue him wherever he",
        "<ce>                   may hide. His associates have all",
        "<ce>                  been arrested or fled the realm, so",
        "<ce>                 _traitor_ no longer poses any threat,",
        "<ce>                     at least. %pcn, please accept",
        "<ce>                     this enchanted _queenreward_",
        "<ce>                     for your service to Sentinel."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>            Do you give the treasonous letter to _traitor_?"
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>              I seem to have misjudged you, %pcn. Perhaps",
        "<ce>             we can be friends after all. Here, take this",
        "<ce>                  _traitorreward_ for your troubles."
      ]
    },
    {
      "id": 1062,
      "lines": [
        "<ce>                 _traitor_ looks at you intently. The",
        "<ce>               color drains from his face as he realizes",
        "<ce>                who you are, and before anyone can stop",
        "<ce>                 him he turns and bolts for the door."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>                    %ra dog, you will pay for your",
        "<ce>                   meddling in _traitor_'s affairs."
      ]
    },
    {
      "id": 1071,
      "lines": [
        "<ce>                   Surrender and be dragged through",
        "<ce>                  the streets of Sentinel as a public",
        "<ce>                           spectacle? Never!"
      ]
    },
    {
      "id": 1072,
      "lines": [
        "<ce>                          _traitor_ is dead."
      ]
    },
    {
      "id": 1073,
      "lines": [
        "<ce>                   _traitor_ throws down his weapon.",
        "<ce>                   Thinking he is surrendering, you",
        "<ce>                   pause in your attack, but instead",
        "<ce>                    he twists a ring on his finger.",
        "<ce>                   As _traitor_ disappears in a haze",
        "<ce>                 of light, you faintly hear him shout,",
        "<ce>                                    ",
        "<ce>                       \"Tell that bitch that she",
        "<ce>                     hasn't seen the last of me!\""
      ]
    }
  ]
};
