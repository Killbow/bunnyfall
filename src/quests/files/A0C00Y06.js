// Translated from vendor/dfu-quests/Quests/A0C00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y06",
  "title": "An Unexpected Journey",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _qgiver_'s master at _meetingplace_",
        "done": {
          "task": "_clickonenemy_"
        },
        "mark": "_meetingplace_"
      },
      {
        "id": "escape",
        "text": "Fight your way out of ___dungeon_",
        "open": {
          "step": 1
        },
        "done": {
          "any": [
            {
              "task": "_findtraitor_"
            },
            {
              "task": "_revenge_"
            }
          ]
        },
        "mark": "_dungeon_"
      },
      {
        "id": "revenge",
        "text": "Find _traitor_ and settle the score",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_traitordead_"
        }
      },
      {
        "id": "hideout",
        "text": "Look for _traitor_ at _hidingplace_",
        "optional": true,
        "open": {
          "task": "_findtraitor_"
        },
        "done": {
          "task": "_revenge_"
        },
        "mark": "_hidingplace_"
      }
    ],
    "outcomes": [
      {
        "id": "slain",
        "text": "_traitor_ is dead. The gold was only ever bait.",
        "on": {
          "task": "_traitordead_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "_traitor_ got away with it.",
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
    "_gold_": {
      "item": "gold"
    },
    "_traitor_": {
      "person": "face 1 group Local_4.0 local"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_meetingplace_": {
      "place": "local random"
    },
    "_hidingplace_": {
      "place": "local random"
    },
    "_escapetime_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_shortdelay_": {
      "clock": "00:01 0 flag 1 range 0 1"
    },
    "_mtraitor_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _hidingplace_ ",
        "start timer _escapetime_ ",
        "log 1010 step 0 ",
        "place npc _traitor_ at _meetingplace_ "
      ]
    },
    {
      "head": "_escapetime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _shortdelay_",
      "do": []
    },
    {
      "head": "_clickonenemy_ task:",
      "do": [
        "clicked npc _traitor_ say 1012 ",
        "start timer _shortdelay_ ",
        "hide npc _traitor_ ",
        "place foe _mtraitor_ at _meetingplace_ "
      ]
    },
    {
      "head": "_traitordead_ task:",
      "do": [
        "killed 1 _mtraitor_ ",
        "end quest "
      ]
    },
    {
      "head": "_teleportpc_ task:",
      "do": [
        "pc at _hidingplace_ set _revenge_ ",
        "when not _traitordead_ and _shortdelay_ ",
        "reveal _dungeon_ ",
        "log 1011 step 1 ",
        "place foe _mtraitor_ at _hidingplace_ ",
        "teleport pc to _dungeon_ "
      ]
    },
    {
      "head": "_hittraitor_ task:",
      "do": [
        "injured _mtraitor_ "
      ]
    },
    {
      "head": "variable _revenge_",
      "do": []
    },
    {
      "head": "_foundme_ task:",
      "do": [
        "when _revenge_ and _hittraitor_ and _teleportpc_ ",
        "say 1014 "
      ]
    },
    {
      "head": "variable _questdone_",
      "do": []
    },
    {
      "head": "_clickqgiver_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_findtraitor_ task:",
      "do": [
        "when _clickqgiver_ and _teleportpc_ ",
        "add dialog for location _hidingplace_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickqgiver_ and not _teleportpc_ ",
        "clear _clickqgiver_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         My name is _qgiver_.",
        "<ce>                       My master has asked me to",
        "<ce>                        find a brave adventurer",
        "<ce>                       for a dangerous mission.",
        "<ce>                        I cannot tell you more,",
        "<ce>                       other than to say that it",
        "<ce>                      is worth _gold_ gold pieces",
        "<ce>                       to whoever succeeds. Are",
        "<ce>                            you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      I shall seek elsewhere for",
        "<ce>                         a hero to fulfill my",
        "<ce>                            master's quest."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         Go to _meetingplace_.",
        "<ce>                        There you will find my",
        "<ce>                                master."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I met _qgiver_",
        " in ___qgiver_,",
        " who told me %g3 master in",
        " _meetingplace_ would",
        " pay _gold_ gold pieces for",
        " an unknown but certainly",
        " dangerous task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The traitor _traitor_",
        " magicked me to __dungeon_.",
        " If I ever get out, we will meet again."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       Know me for who I really",
        "<ce>                      am: I am your mortal enemy,",
        "<ce>                          _traitor_! I have a",
        "<ce>                       special fate in store for",
        "<ce>                                 you."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                        I didn't know _traitor_",
        "<ce>                      would betray you like that.",
        "<ce>                       I ain't got no beef with",
        "<ce>                          you, %pcn. %G moved",
        "<ce>                    to _hidingplace_ here in town.",
        "<ce>                          Look for %g2 there."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                         I don't know how you",
        "<ce>                       escaped from ___dungeon_,",
        "<ce>                         %pcf. It won't do you",
        "<ce>                       much good, though. Prepare",
        "<ce>                                to die!"
      ]
    }
  ]
};
