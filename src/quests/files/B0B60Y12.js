// Translated from vendor/dfu-quests/Quests/B0B60Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B60Y12",
  "title": "Eternal Rest",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B60Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "rest",
        "text": "Burn the corpse of _nobleman_'s ancestor in ___dungeon_. Destroy it if it walks.",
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
          "any": [
            {
              "task": "_success_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "grave",
        "text": "_nobleman_ offers you the grave goods of ___dungeon_ for your trouble.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the grave goods",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Leave them with her ashes",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "taken",
        "text": "The old woman is ash, and her grave goods are yours by her heir's gift.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "left",
        "text": "The old woman is ash, and she rests with all that was buried with her.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "Generic_Temple": 3
        }
      },
      {
        "id": "failed",
        "text": "Whatever walks in ___dungeon_ walks there still.",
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
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_nobleman_": {
      "person": "group Resident1 remote"
    },
    "_local_": {
      "person": "face 1 group Resident2 local"
    },
    "_dungeon_": {
      "place": "remote dungeon0"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Mummy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "place foe _monster_ at _dungeon_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _monster_ saying 1011 "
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
        "change repute with _local_ by +4 ",
        "change repute with _nobleman_ by +10 ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    Have I got a good one for you.",
        "<ce>                        It seems _nobleman_ just",
        "<ce>                      read about an ancient family",
        "<ce>                      curse. Now %g is scared out",
        "<ce>                     of %g3 mind. %G wants someone",
        "<ce>                    to go destroy %g3 great, great,",
        "<ce>                       great grandmother, whom %g",
        "<ce>                      fears walks the earth as an",
        "<ce>                      undead monstrosity. Are you",
        "<ce>                           interested, %pct?",
        "                                     <--->",
        "<ce>                 This may potentially be nothing more",
        "<ce>                   than a simple poke around a tomb,",
        "<ce>                      but _nobleman_ has asked us",
        "<ce>                    to investigate the resting place",
        "<ce>                    of %g3 great, great, great grand",
        "<ce>                   mother. Apparently %g had a dream",
        "<ce>                    that %g had been brought to life",
        "<ce>                    and would escape from the family",
        "<ce>                     burial mound in =2dung_ days.",
        "<ce>                   Perhaps it is all perfect rot, but",
        "<ce>                   perhaps not. Will you investigate,",
        "<ce>                                 %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   If you run into any knights that",
        "<ce>                     might take this job, send them",
        "<ce>                                 to me."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     _nobleman_'s ancient ancestor",
        "<ce>                    is entombed in a mausoleum named",
        "<ce>                          ___dungeon_ that was",
        "<ce>                   designed to prevent graverobbing.",
        "<ce>                     There is no proof she is even",
        "<ce>                     undead. Odds are she's just a",
        "<ce>                    corpse. If so, burn the body in",
        "<ce>                    a proper funeral pyre. Get back",
        "<ce>                   within =2dung_ days, or _nobleman_",
        "<ce>                   says the curse will be triggered."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Well I'll be. I didn't figure",
        "<ce>                       _nobleman_'s ancestor was",
        "<ce>                    really one of the walking dead!",
        "<ce>                    You have saved the local people",
        "<ce>                       much misery and suffering."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_nobleman_ is a superstitious fool, but %g3 great grandmother was an odd one.",
        "<--->",
        "_nobleman_ comes from a strange family. Maybe %g3 great grandmother is a zombie."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "%kno looked into _nobleman_'s story and, I guess, decided it was a hoax."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_nobleman_'s great, great grandmother was undead after all! How about that?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "After saving %reg from an undead menace we didn't know we had, what can I do?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "As a matter of fact, I know _nobleman_'s story wasn't a hoax, you sluggard!",
        "<--->",
        "I happen to know there was a real monster in ___dungeon_, you dormouse!",
        "<--->",
        "You failed %kno when you failed _nobleman_, %pcf."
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
        " cremating the corpse of",
        " _nobleman_'s ancient ancestor",
        " in ___dungeon_. There is",
        " a chance it is an undead",
        " horror, which will need to",
        " be put to rest. I have =2dung_",
        " days to finish the quest."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    The _monster_ is laid to rest.",
        "<ce>                       _nobleman_ need not worry",
        "<ce>                         about that curse now."
      ]
    }
  ]
};
