// Translated from vendor/dfu-quests/Quests/A0C0XY04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C0XY04",
  "title": "The Impostor",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C0XY04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Find the daedric _ingredient_ somewhere in ___dungeon_",
        "done": {
          "any": [
            {
              "item": "_ingredient_"
            },
            {
              "task": "_S.11_"
            },
            {
              "task": "_yes_"
            }
          ]
        },
        "mark": "_dungeon_"
      },
      {
        "id": "deliver",
        "text": "Bring the daedric _ingredient_ to _qgiver_ at _meetingplace_",
        "open": {
          "any": [
            {
              "item": "_ingredient_"
            },
            {
              "task": "_S.11_"
            }
          ]
        },
        "done": {
          "task": "_giveingredient_"
        },
        "mark": "_meetingplace_"
      },
      {
        "id": "token",
        "text": "Use the guardian's token on _qgiver_ at _meetingplace_",
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_givetoken_"
        },
        "mark": "_meetingplace_"
      },
      {
        "id": "shaman",
        "text": "Kill the orc shaman behind _qgiver_'s face",
        "open": {
          "any": [
            {
              "task": "_giveingredient_"
            },
            {
              "task": "_givetoken_"
            }
          ]
        },
        "done": {
          "task": "_shamandead_"
        },
        "mark": "_meetingplace_"
      }
    ],
    "branches": [
      {
        "id": "guardian",
        "text": "The daedra guarding the _ingredient_ warns that _qgiver_ means to kill you.",
        "choices": [
          {
            "id": "spare",
            "text": "Spare the guardian and take its token",
            "sets": "_yes_"
          },
          {
            "id": "fight",
            "text": "Fight on for the _ingredient_",
            "sets": "_no_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "pact",
        "text": "You broke the impostor's illusion with the guardian's token, and the Mages Guild trusts you more.",
        "on": {
          "task": "_givereward_"
        },
        "pay": "own"
      },
      {
        "id": "betrayed",
        "text": "You took the guardian's token and killed it anyway, and its masters will not forget.",
        "on": {
          "task": "_betrayguardian_"
        },
        "pay": "none"
      },
      {
        "id": "slain",
        "text": "The orc shaman behind _qgiver_'s face is dead. There was never any _artifact_.",
        "on": {
          "task": "_shamandead_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "_agent_'s client never got the daedric _ingredient_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_artifact_": {
      "item": "artifact Chrysamere anyInfo 1025"
    },
    "_ingredient_": {
      "item": "lodestone"
    },
    "_token_": {
      "item": "pearl"
    },
    "_qgiver_": {
      "person": "face 1 group Chemist local"
    },
    "_agent_": {
      "person": "group Questor"
    },
    "_dummymage_": {
      "person": "face 1 faction The_Mages_Guild remote"
    },
    "_dummyorc_": {
      "person": "face 1 named Gortwog"
    },
    "_dummydarkb_": {
      "person": "face 49 faction The_Dark_Brotherhood remote"
    },
    "_dungeon_": {
      "place": "remote dungeon7"
    },
    "_meetingplace_": {
      "place": "local apothecary"
    },
    "_extratime_": {
      "clock": "00:30 0 flag 1 range 0 1"
    },
    "_totaltime_": {
      "clock": "90.00:00 0 flag 17 range 0 2"
    },
    "_guardian_": {
      "foe": "is Daedra_seducer"
    },
    "_monster_": {
      "foe": "is Orc_shaman"
    },
    "_orc_": {
      "foe": "is Orc_warlord"
    },
    "_daedras_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _totaltime_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "give item _ingredient_ to _guardian_ ",
        "place foe _guardian_ at _dungeon_ ",
        "place npc _qgiver_ at _meetingplace_ "
      ]
    },
    {
      "head": "_giveingredient_ task:",
      "do": [
        "toting _ingredient_ and _qgiver_ clicked saying 1013 ",
        "give item _ingredient_ to _monster_ ",
        "cast Shield spell on _monster_ ",
        "cast Spell_Reflection spell on _monster_ "
      ]
    },
    {
      "head": "_hitguardian_ task:",
      "do": [
        "injured _guardian_ ",
        "prompt 1012 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "log 1011 step 1 ",
        "get item _token_ ",
        "say 1030 ",
        "restrain foe _guardian_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1035 "
      ]
    },
    {
      "head": "variable _clickonqgiver_",
      "do": []
    },
    {
      "head": "_givetoken_ task:",
      "do": [
        "toting _token_ and _qgiver_ clicked saying 1014 ",
        "cast Silence spell on _monster_ "
      ]
    },
    {
      "head": "_shamandead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "start timer _extratime_ "
      ]
    },
    {
      "head": "_givereward_ task:",
      "do": [
        "when _givetoken_ and _shamandead_ ",
        "change repute with _dummymage_ by +25",
        "change repute with _dummyorc_ by -10 ",
        "say 1015"
      ]
    },
    {
      "head": "_extratime_ task:",
      "do": [
        "make _ingredient_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_totaltime_ task:",
      "do": [
        "make _ingredient_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_revealmonsters_ task:",
      "do": [
        "when _giveingredient_ or _givetoken_ ",
        "create foe _orc_ every 1 minutes 1 times with 100% success ",
        "hide npc _qgiver_ ",
        "place foe _monster_ at _meetingplace_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "killed 1 _guardian_ "
      ]
    },
    {
      "head": "_betrayguardian_ task:",
      "do": [
        "when _yes_ and _S.11_ ",
        "create foe _daedras_ every 1 minutes 3 times with 100% success ",
        "take _token_ from pc saying 1020 ",
        "change repute with _dummydarkb_ by -75 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         My name is _agent_. I",
        "<ce>                     represent someone that needs",
        "<ce>                   to... acquire something. Whoever",
        "<ce>                     delivers it will be rewarded",
        "<ce>                          with _artifact_. I",
        "<ce>                    don't know what that is, but I",
        "<ce>                    am told it is an item of power.",
        "<ce>                           Are you willing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Forget you ever saw me. I have",
        "<ce>                    powerful friends. If you cause",
        "<ce>                    me any trouble, they will hunt",
        "<ce>                     you down like a rogue thief."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       You must get the daedric",
        "<ce>                    _ingredient_ from ___dungeon_.",
        "<ce>                    I don't know where that is, but",
        "<ce>                       I'm sure you can find it.",
        "<ce>                       When you have the daedric",
        "<ce>                       _ingredient_, bring it to",
        "<ce>                     _meetingplace_ here in town.",
        "<ce>                     There you will meet _qgiver_,",
        "<ce>                 and %g will give you the _artifact_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                     I hear the king is making an",
        "<ce>                   important announcement next week."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 Some poor fool went into ___dungeon_.",
        "<ce>                  I hear the place is full of demons."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                      Stay away from _qgiver_. I",
        "<ce>                    hear %g is a liar and a cheat."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                Sorry about the incident with _qgiver_.",
        "<ce>                 I suppose I ought to help you just to",
        "<ce>                            make up for it."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  That business with _qgiver_ wasn't",
        "<ce>                 my fault. I'm not about to get mixed",
        "<ce>               up with you now, so just leave me alone."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " I met with _agent_ of ___agent_.",
        " %G told me that a mysterious client of",
        " %g3 was looking for daedric _ingredient_.",
        " If I can find it, I will get the _artifact_.",
        " The daedric _ingredient_ is somewhere",
        " in ___dungeon_.  When I find it, I am",
        " to meet a _qgiver_ at",
        " _meetingplace_ here in __meetingplace_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "On %qdt,",
        " the guardian of the daedric _ingredient_",
        " told me that _agent_'s mysterious",
        " client doesn't even have the _artifact_.",
        " If I hand over the daedric _ingredient_,",
        " death will be my only reward. The guardian",
        " gave me a magical token that will render",
        " _qgiver_ helpless."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>               I will fight you to the death to protect",
        "<ce>                 the daedric _ingredient_. You should",
        "<ce>                   know that _qgiver_ is not what %g",
        "<ce>                 seems. The _artifact_ is a long lost",
        "<ce>                 item of great power that %g has never",
        "<ce>                  owned. %G means to kill you once %g",
        "<ce>                     has possession of the daedric",
        "<ce>                    _ingredient_. Cease this futile",
        "<ce>                 attack and I will give you a magical",
        "<ce>                    token that can render _qgiver_",
        "<ce>                 helpless. If you kill %g2, I can see",
        "<ce>                   to it that the Mages Guild looks",
        "<ce>                   favorably upon you for quite some",
        "<ce>                     time. Do you accept my offer?"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      Fool! Did you really think",
        "<ce>                       that I would give you the",
        "<ce>                          _artifact_ for this",
        "<ce>                    daedric _ingredient_? The only",
        "<ce>                       reward I have for you is",
        "<ce>                       death! See me as I really",
        "<ce>                       am and tremble in fear. I",
        "<ce>                        am =monster_. Kill him!"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                     Wha... I have been betrayed!",
        "<ce>                     You have broken the illusion",
        "<ce>                      and cast a spell of silence",
        "<ce>                     on me. That cursed _guardian_",
        "<ce>                    =guardian_ put you up to this,",
        "<ce>                     didn't %g? To arms! Help me!",
        "<ce>                               To arms!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                      In your mind, you hear the",
        "<ce>                       soft whisper of an alien",
        "<ce>                          voice, \"Well done,",
        "<ce>                             %pcn. Slaying",
        "<ce>                        _qgiver_, or =monster_",
        "<ce>                       as %g is known to %g3 own",
        "<ce>                       people, has earned you a",
        "<ce>                        reward. Members of the",
        "<ce>                      Mages Guild now trust you",
        "<ce>                        far more than before.\""
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       You have a truly devious",
        "<ce>                       mind. I admire that. But",
        "<ce>                       you should know that I am",
        "<ce>                        not to be trifled with.",
        "<ce>                       I take back my token and",
        "<ce>                      curse you to be mistrusted",
        "<ce>                         by my closest allies."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "The Chrysamere is an ancient artifact of great power.",
        "<--->",
        "It is a legendary magical artifact."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Take this token then."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "Prepare to die!"
      ]
    }
  ]
};
