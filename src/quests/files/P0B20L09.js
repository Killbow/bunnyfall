// Translated from vendor/dfu-quests/Quests/P0B20L09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B20L09",
  "title": "The Vanguard",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B20L09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vamp_'s summons at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "step": 1
            }
          ]
        }
      },
      {
        "id": "slay",
        "text": "Drive the werecreatures from ___mondung_ and slay their leader, the wereboar =wereboar_",
        "open": {
          "any": [
            {
              "task": "_S.06_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "tusk",
        "text": "Bring =wereboar_'s tusk back to _vamp_ as a trophy",
        "open": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "item": "_I.01_"
            }
          ]
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=wereboar_ is dead, ___mondung_ is ready for the ancients of %vam, and the tusk is yours to keep.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The lycanthropes still hold ___mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1010"
    },
    "_I.01_": {
      "item": "tusk"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Werewolf"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vamp_ ",
        "pc at _mondung_ set _S.07_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.09_ ",
        "give pc _letter_ notify 1017 ",
        "place foe _wereboar_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "change repute with _vamp_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _vampclicked_ ",
        "reveal _mondung_ ",
        "log 1013 step 1 ",
        "say 1011 "
      ]
    },
    {
      "head": "_nononono_ task:",
      "do": [
        "when _vampclicked_ and not _S.04_ ",
        "clear _vampclicked_ _nononono_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "toting _I.01_ and _vamp_ clicked ",
        "give pc _I.01_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "killed 1 _wereboar_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vamp_ ",
        "log 1012 step 0 ",
        "create npc _vamp_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "create foe _F.00_ every 12 minutes 30 times with 50% success "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _wereboar_ ",
        "give item _I.01_ to _wereboar_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "start timer _queston_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error: Questtext 1000 Called"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "Error: Questtext 1003 Called"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  I salute you, slayer of werebeasts.",
        "<ce>                 Your bloodfather will be very pleased",
        "<ce>                  to hear about the efficiency of your",
        "<ce>                 extermination.  Keep =wereboar_'s tusk",
        "<ce>                    as a badge of honor among %vam."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "___mondung_ is the one dungeon no one should ever enter. Ever."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "There was triumphant howling coming out of ___mondung_ the other night."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Things are peaceful, still as a grave, in ___mondung_ again."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "                   __vamp_",
        "                    ___vamp_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "      %vam need you.",
        " Come immediately.",
        " ",
        " ",
        "                  Yours in Death,",
        " ",
        "                  _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      Honored %pcn, good evening.",
        "<ce>                The ancients of %vam are to meet shortly",
        "<ce>               in %reg, but as if in mockery, a group of",
        "<ce>                 lycanthropes have set up residence in",
        "<ce>                  ___mondung_, where the ancients plan",
        "<ce>                to convene.  Pray, show these vermin and",
        "<ce>                 others of their kind that ___mondung_",
        "<ce>          belongs to %vam and we will tolerate no trespassers.",
        "<ce>           Kill as many of them as possible, including their",
        "<ce>             leader, a wereboar.  Return back here with one",
        "<ce>             of his tusks in =queston_ nights time and %vam",
        "<ce>                 will be most grateful. Fare thee well."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I have received a letter",
        " from _vamp_ of %vam,",
        " urgently requesting my presence",
        " at __vamp_ in ___vamp_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " _vamp_ has sent me to",
        " ___mondung_, where a group of impudent",
        " werecreatures have dared intrude on",
        " %vam ground. I am to show the misshaped",
        " creatures the error of their ways",
        " and return to _vamp_ in =queston_ nights",
        " with the tusk of their leader as a trophy."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                    A pale, wild-eyed boy hands you",
        "<ce>                   a letter and then disappears into",
        "<ce>                             the darkness."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    You have slain =wereboar_, the",
        "<ce>                    lycanthropes' leader.  They will",
        "<ce>                    now know better than to trespass",
        "<ce>                        in a stronghold of %vam."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                 Don't make me kill you, bloodsucker.",
        "<ce>                 Go back and tell %vam that =wereboar_",
        "<ce>              sent you home because you didn't play nice.",
        " "
      ]
    }
  ]
};
