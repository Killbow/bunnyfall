// Translated from vendor/dfu-quests/Quests/P0B01L02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B01L02",
  "title": "The Vampire Relic",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B01L02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _vamprelic_ from its secured chamber in the Mages Guild of __itemdung_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_pchasitem_"
            },
            {
              "item": "_vamprelic_"
            }
          ]
        },
        "mark": "_itemdung_"
      },
      {
        "id": "bring",
        "text": "Bring the _vamprelic_ to _vampire_ at __vampire_ in ___vampire_",
        "open": {
          "any": [
            {
              "task": "_pchasitem_"
            },
            {
              "item": "_vamprelic_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        },
        "mark": "_vampire_"
      }
    ],
    "branches": [
      {
        "id": "relic",
        "text": "_vampire_ holds out a hand for the relic you stole.",
        "choices": [
          {
            "id": "serve",
            "text": "Give it to %vam",
            "sets": "_qlkeep_"
          },
          {
            "id": "defy",
            "text": "Keep it for yourself",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "served",
        "text": "The elder circle's _vamprelic_ is back in the keeping of %vam.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "kept",
        "text": "You kept the elder circle's _vamprelic_ for yourself, and %vam will not soon forget it.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_vampire_ waited, and the _vamprelic_ never came.",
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
    "_vamprelic_": {
      "item": "religious anyInfo 1013 used 1015"
    },
    "_letter_": {
      "item": "letter used QuestorOffer"
    },
    "_vampire_": {
      "person": "factiontype Vampire_Clan remote anyInfo 1011 rumors 1010"
    },
    "_itemdung_": {
      "place": "remote magery"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_mages_": {
      "foe": "is Mage"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _vamprelic_ at _itemdung_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.06_ ",
        "give pc _letter_ notify 1030 "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "toting _vamprelic_ and _vampire_ clicked ",
        "give pc nothing ",
        "change repute with _vampire_ by +5 ",
        "end quest "
      ]
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked item _vamprelic_ ",
        "create foe _mages_ every 2 minutes 2 times with 25% success ",
        "create foe _battlemage_ every 1 minutes 4 times with 25% success "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _vamprelic_ permanent ",
        "change repute with _vampire_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "variable _clearclick_",
      "do": []
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1020 step 0 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "start timer _1stparton_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "My dear %pcf,",
        " ",
        "    We have a small task for you to perform to",
        " prove your resolution to be one of us. There is",
        " a _vamprelic_ of ours sequestered like a",
        " bit of trite incunabula in the Mages Guild of",
        " __itemdung_. Liberate it from its prison",
        " within =1stparton_ days when they plan to move it",
        " to a more secure location.",
        "    Once you have the _vamprelic_, come to me.",
        " I will wait for you for =1stparton_ days at",
        " __vampire_ in ___vampire_. I am",
        " easy to recognize. Look for a =vampire_.",
        "    I am looking forward to making your acquaintance",
        " less formally, %pcf. Do not fail to come.",
        " ",
        "<ce>                               In Death,",
        "<ce>                           _vampire_ of %vam"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Dagtext 1001 Called."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Dagtext 1002 Called."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Pleased to meet you at last, %pcf.",
        "<ce>                      I, of course, am _vampire_.",
        "<ce>                            %vam tribe will",
        "<ce>                       take proper possession of",
        "<ce>                       the _vamprelic_. Don't get",
        "<ce>                     any silly ideas about getting",
        "<ce>                     paid for this. It is an honor",
        "<ce>                          just to serve %vam."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Mages Guild is getting rid of a lot of its old useless junk, I hear.",
        "<--->",
        "I hear there's a dump where all the Mages Guilds are sending their old stuff."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "With all the security at the Mages Guild, there's something worth stealing.",
        "<--->",
        "They sent that load of old dusty junk out of the Mages Guild at last."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The three stars of Locanda glowed last night. That stands for unholy alliances.",
        "<--->",
        "The Mages Guild is perplexed about that burglary. Who would want that thing?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Salutations, %pcn. Thank you again for the _vamprelic_."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                       %pcf, now is not the time",
        "<ce>                   to test the limits of my patience.",
        "<ce>                    My letter expressly asked you to",
        "<ce>                         bring the _vamprelic_,",
        "<ce>                      but where is it? A very poor",
        "<ce>                       showing, %pcf.  Very poor."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "A sinister-looking character by that name is %di of here in __vampire_.",
        "<--->",
        "An odd =vampire_ named _vampire_ is staying at __vampire_, %di of here."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_vampire_ is a member of %vam tribe, a mentor to its youthlings.",
        "<--->",
        "_vampire_ is a fairly young member of %vam, but proud and strong too."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Just a _vamprelic_. Not a very pretty sight.",
        "<--->",
        "A weird-looking _vamprelic_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "From what I hear, it's a _vamprelic_ of the elder circle of %vam.",
        "<--->",
        "It's a _vamprelic_ used in certain secret rituals of %vam masters."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I received a letter from _vampire_",
        " of ___vampire_ who has given me =1stparton_ nights",
        " to steal a _vamprelic_ out of its secured chamber",
        " in the Mages Guild of __itemdung_. Once",
        " the deed has been done, I am to bring the _vamprelic_",
        " to _vampire_ at __vampire_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   A rolled parchment on the ground",
        "<ce>                     catches your eye.  As you take",
        "<ce>                   a closer look, you are astonished",
        "<ce>                  to see that it is addressed to you."
      ]
    }
  ]
};
