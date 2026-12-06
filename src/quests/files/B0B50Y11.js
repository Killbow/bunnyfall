// Translated from vendor/dfu-quests/Quests/B0B50Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B50Y11",
  "title": "The Exorcism",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B50Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "banish",
        "text": "Banish the spirit haunting ___dungeon_ before _nobleman_ begins to rebuild",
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
              "task": "_S.02_"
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
        "id": "fountain",
        "text": "_nobleman_ means to raise a fountain with your name carved upon it.",
        "choices": [
          {
            "id": "keep",
            "text": "Accept the honor",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Let it be a well for the common folk, with no name on it",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "named",
        "text": "The ghost is laid, and a fountain will bear your name.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "well",
        "text": "The ghost is laid, and the common folk have a well that bears no one's name.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "The ghost still haunts ___dungeon_, and _nobleman_ cannot rebuild.",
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
      "person": "face 182 factiontype Province remote"
    },
    "_local_": {
      "person": "face 77 group Resident2 male local"
    },
    "_dungeon_": {
      "place": "remote dungeon11"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_ghost_": {
      "foe": "is Ghost"
    },
    "_wraith_": {
      "foe": "is Wraith"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _S.04_ _S.05_ "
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
        "killed 1 _wraith_ saying 1011 ",
        "killed 1 _ghost_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _qgiver_ ",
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
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "place foe _wraith_ at _dungeon_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _ghost_ at _dungeon_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            I am _qgiver_.",
        "<ce>                        One of the local nobles,",
        "<ce>                      _nobleman_, has just gotten",
        "<ce>                        the deed to an abandoned",
        "<ce>                      piece of property. Too late,",
        "<ce>                      %g found out it is haunted.",
        "<ce>                      Someone needs to go out and",
        "<ce>                      banish the ghost that haunts",
        "<ce>                      it. Are you willing to take",
        "<ce>                             up this quest?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Ghosts are normally the",
        "<ce>                      temple's problem. Maybe I'll",
        "<ce>                      turn this one over to them."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       _nobleman_ wants to begin",
        "<ce>                    rebuilding within =2dung_ days.",
        "<ce>                    %G has the deed to ___dungeon_,",
        "<ce>                     where you'll find the spirit."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       _nobleman_ will be quite",
        "<ce>                      pleased. %G has even offered",
        "<ce>                       to dedicate a fountain in",
        "<ce>                               your name."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_nobleman_ was crazy to accept the deed to ___dungeon_. Crazy or stupid."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Poor _nobleman_ appealed to %kno to exorcise ___dungeon_, but they failed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "___dungeon_ can be made into a warehouse or a summer home, thanks to %kno."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Greetings, %pcf. After helping us with _nobleman_, what can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You failed %kno when you failed _nobleman_, %pcf. A grave disappointment."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " pled with me to rid ___dungeon_",
        " of a ghost that is haunting",
        " it. I have =2dung_ days before",
        " they need to begin",
        " the reconstruction."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      The ghost has been laid to",
        "<ce>                        rest. _nobleman_ can now",
        "<ce>                          rebuild ___dungeon_."
      ]
    }
  ]
};
