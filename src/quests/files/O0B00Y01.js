// Translated from vendor/dfu-quests/Quests/O0B00Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B00Y01",
  "title": "Arms Supply",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B00Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _weapons_ to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        },
        "mark": "_contact_"
      },
      {
        "id": "return",
        "text": "Bring _contact_'s loot back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_qgclicked_"
        }
      }
    ],
    "branches": [
      {
        "id": "ambush",
        "text": "Someone knows you are smuggling _weapons_ for the Guild and demands you turn them over.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the _weapons_",
            "sets": "_yes_"
          },
          {
            "id": "refuse",
            "text": "Refuse and fight",
            "sets": "_no_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "defied",
        "text": "You defied the watch to its face, delivered the arms and brought back the loot.",
        "on": {
          "all": [
            {
              "task": "_qgclicked_"
            },
            {
              "task": "_no_"
            },
            {
              "task": "_greklith_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": 3
        },
        "legal": -2
      },
      {
        "id": "fought",
        "text": "You saw off the ambush, kept the _weapons_ moving and brought back the loot.",
        "on": {
          "all": [
            {
              "task": "_qgclicked_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": 2
        }
      },
      {
        "id": "done",
        "text": "The _weapons_ reached _contact_, and _contact_'s _gems_ reached the Guild. Simple, as promised.",
        "on": {
          "task": "_qgclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "watch",
        "text": "You surrendered the Guild's smuggled _weapons_ to the watch.",
        "on": {
          "all": [
            {
              "task": "_yes_"
            },
            {
              "task": "_greklith_"
            }
          ]
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": -3
        },
        "legal": 2,
        "failure": true
      },
      {
        "id": "surrendered",
        "text": "You gave up the Guild's _weapons_ to save your own skin.",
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
        "text": "The loot never came back from ___contact_.",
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
    "_reward_": {
      "item": "gold range 25 to 75"
    },
    "_weapons_": {
      "item": "weapon"
    },
    "_gems_": {
      "item": "gem"
    },
    "_questgiver_": {
      "person": "face 72 group Questor"
    },
    "_contact_": {
      "person": "face 80 group Group_5.0 remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 1 4"
    },
    "_guards_": {
      "foe": "is Warrior"
    },
    "_F.01_": {
      "foe": "is 2 Thief"
    },
    "_F.02_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1030 step 0 ",
        "get item _weapons_ "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "toting _gems_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _weapons_ and _contact_ clicked ",
        "get item _gems_ ",
        "say 1010 "
      ]
    },
    {
      "head": "until _npcclicked_ performed:",
      "do": [
        "create foe _guards_ every 150 minutes 4 times with 5% success ",
        "create foe _F.02_ every 179 minutes 4 times with 5% success ",
        "create foe _F.01_ every 163 minutes 4 times with 5% success "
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
        "when _qgtalk_ and not _qgclicked_",
        "say 1003",
        "clear _clearclick_ _qgtalk_"
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _weapons_ permanent ",
        "make _gems_ permanent ",
        "have _weapons_ set _S.11_ ",
        "have _gems_ set _keptgems_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "variable _pchasitem2_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _F.01_ ",
        "prompt 1022 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "take _weapons_ from pc saying 1023 ",
        "change repute with _questgiver_ by -20 ",
        "restrain foe _guards_ ",
        "restrain foe _F.02_ ",
        "restrain foe _F.01_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _F.02_ ",
        "prompt 1021 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _guards_ ",
        "prompt 1020 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "change repute with _questgiver_ by -10 "
      ]
    },
    {
      "head": "_keptgems_ task:",
      "do": [
        "change repute with _questgiver_ by -20 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    Awright, %pcf, this is a simple",
        "<ce>                sort of assignment. One you should have",
        "<ce>                  no trouble with. All you gotta do is",
        "<ce>               bring this _weapons_ over to our agent in",
        "<ce>                          ___contact_, get %g3",
        "<ce>                   payment for it, and bring it back.",
        "<ce>                    Think you can handle that, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   No? How much more simple you want",
        "<ce>                   yer assignment to be? Stand still",
        "<ce>                    while I slap you with eels? And",
        "<ce>                   that might not be such a bad idea!",
        "<ce>                          %oth, what a waste."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Okay then, your contact is a",
        "<ce>                            =contact_, about",
        "<ce>                   what you'd expect. Supposed to be",
        "<ce>                    hanging around a nook they call",
        "<ce>                       __contact_ in ___contact_.",
        "<ce>                           Now, _contact_ has",
        "<ce>                    picked up some loot out there in",
        "<ce>                         ___contact_ and wants",
        "<ce>                   you to bring it back to us. If you",
        "<ce>                  think you can handle all that, we'll",
        "<ce>                expect you back here in =1stparton_ days",
        "<ce>                  with no excuses. All right then. Go."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    Yeah, you're back, but where's",
        "<ce>                           _contact_'s loot?",
        "<ce>                   You're not thinking about getting",
        "<ce>                      smart on us, are you, %pcf?",
        "<ce>                    'Cause if you are, think again."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Oh, that's a nice _gems_.",
        "<ce>                           _contact_ gave you",
        "<ce>                      that? %oth, %g must be doing",
        "<ce>                        okay out in ___contact_.",
        "<ce>                        Good going, %pcf. Here's",
        "<ce>                    _reward_ gold for your trouble."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The city guards are watching everyone with weapons like hawks these days.",
        "<--->",
        "The %t is apparently scared of assassination. The guards are out in force."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "They arrested some =contact_. Apparently, %g was an arms dealer.",
        "<--->",
        "The Thieves Guild isn't so hot. One of them got arrested in __contact_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear they're smuggling _weapons_s in. That takes a lot of nerve.",
        "<--->",
        "The %t was paranoid about the Thieves Guild's smuggling, but %g's over it now."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Yeah, whatcha want, %pcf? The _gems_ back, maybe?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               If you ain't got nothing from _contact_,",
        "<ce>                  I ain't innerested in talking, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                      Well done, %pcf. I couldn't",
        "<ce>                  have made it here as easily carrying",
        "<ce>                   that _weapons_. Here's a sample of",
        "<ce>                  what I've stolen so far... a _gems_.",
        "<ce>                   Bring it back to _questgiver_ and",
        "<ce>                     let %g2 know I'm fine. Thanks",
        "<ce>                      again, %pcf. See you later."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       Halt in the name of %nrn!",
        "<ce>                        I know you are smuggling",
        "<ce>                       weapons. Surrender or face",
        "<ce>                           the consequences."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      I heard you were smuggling",
        "<ce>                       _weapons_s for the Thieves",
        "<ce>                       Guild. Give them to me and",
        "<ce>                        I will spare your life."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                       We want those _weapons_s.",
        "<ce>                         Turn them over and we",
        "<ce>                      won't rough you up too bad."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                      Now get out of here before",
        "<ce>                             you get hurt."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " _questgiver_ of the Thieves Guild",
        " in ___questgiver_ has asked that I",
        " deliver this _weapons_ to _contact_",
        " in __contact_ in ___contact_,",
        " who will then give me some loot to bring back.",
        " I have =1stparton_ days to complete the task."
      ]
    }
  ]
};
