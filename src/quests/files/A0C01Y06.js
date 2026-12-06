// Translated from vendor/dfu-quests/Quests/A0C01Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C01Y06",
  "title": "An Unexpected Journey Part II",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C01Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _master_ at _meetingplace_ in __meetingplace_",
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
              "task": "_S.12_"
            }
          ]
        },
        "mark": "_dungeon_"
      },
      {
        "id": "revenge",
        "text": "Find the orc shaman and settle the score",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_traitordead_"
        }
      },
      {
        "id": "hideout",
        "text": "Look for the orc shaman at _hidingplace_ in __hidingplace_",
        "optional": true,
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.12_"
        },
        "mark": "_hidingplace_"
      }
    ],
    "branches": [
      {
        "id": "silence",
        "text": "_qgiver_ sent you into the trap, and offers gold to keep it quiet.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold and let _qgiver_ go",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Tell the guard how _qgiver_ sold you to an orc",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "bought",
        "text": "The orc shaman is dead, and _qgiver_'s gold bought your silence.",
        "on": {
          "task": "_qlpaid_"
        },
        "pay": "standard"
      },
      {
        "id": "reported",
        "text": "The orc shaman is dead, and the guard knows who lured you into its trap.",
        "on": {
          "all": [
            {
              "task": "_traitordead_"
            },
            {
              "task": "_qlalt_"
            }
          ]
        },
        "pay": "standard",
        "legal": 3
      },
      {
        "id": "slain",
        "text": "The orc shaman who wore _master_'s face is dead.",
        "on": {
          "task": "_traitordead_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The orc shaman got away with it.",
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
    "_qgiver_": {
      "person": "group Questor"
    },
    "_master_": {
      "person": "face 1 group Group_6.0 local anyInfo 1020 rumors 1021"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_meetingplace_": {
      "place": "local tavern"
    },
    "_hidingplace_": {
      "place": "remote house1"
    },
    "_escapetime_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_shortdelay_": {
      "clock": "00:01"
    },
    "_S.13_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_mmaster_": {
      "foe": "is Orc_shaman"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _hidingplace_ ",
        "start timer _escapetime_ ",
        "log 1010 step 0 ",
        "place npc _master_ at _meetingplace_ "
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
        "clicked npc _master_ say 1012 ",
        "start timer _shortdelay_ ",
        "hide npc _master_ ",
        "cast Shield spell on _mmaster_ ",
        "cast Spell_Reflection spell on _mmaster_ ",
        "cast Free_Action spell on _mmaster_ ",
        "place foe _mmaster_ at _meetingplace_ "
      ]
    },
    {
      "head": "_traitordead_ task:",
      "do": [
        "killed 1 _mmaster_ ",
        "give pc nothing ",
        "start timer _S.13_ "
      ]
    },
    {
      "head": "_teleportpc_ task:",
      "do": [
        "pc at _hidingplace_ set _S.12_ ",
        "when not _traitordead_ and _shortdelay_ ",
        "reveal _dungeon_ ",
        "log 1011 step 1 ",
        "say 1035 ",
        "place foe _mmaster_ at _hidingplace_ ",
        "place npc _master_ at _hidingplace_ ",
        "teleport pc to _dungeon_ "
      ]
    },
    {
      "head": "_hittraitor_ task:",
      "do": [
        "injured _mmaster_ "
      ]
    },
    {
      "head": "variable _revenge_",
      "do": []
    },
    {
      "head": "_foundme_ task:",
      "do": [
        "when _S.12_ and _hittraitor_ and _teleportpc_ ",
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
        "log 1030 step 2 ",
        "say 1013 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickqgiver_ and not _teleportpc_ ",
        "clear _clickqgiver_ _clearclick_ ",
        "clear _clickqgiver_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "hide npc _master_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         My name is _qgiver_.",
        "<ce>                My master has asked me to find a brave",
        "<ce>                 adventurer for a dangerous mission. I",
        "<ce>                cannot tell you more, other than to say",
        "<ce>                that it is worth _gold_ gold pieces to",
        "<ce>                 whoever succeeds. Are you interested?",
        "                                     <--->",
        "<ce>                   Call me _qgiver_. I know someone",
        "<ce>                 that may have some work of interest.",
        "<ce>                 There's _gold_ gold in it for whoever",
        "<ce>                            can do the job."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   I shall seek elsewhere for a hero",
        "<ce>                     to fulfill my master's quest."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Go to _meetingplace_. There you",
        "<ce>                    will find my master, _master_.",
        "                                     <--->",
        "<ce>                  Ask for _master_ in _meetingplace_",
        "<ce>                    and %g will have a job for you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 =mmaster_ is dead.  Your enemies will",
        "<ce>                  think twice before attempting such",
        "<ce>                           treachery again."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                I heard that an orc was spotted in town",
        "<ce>                     today. I hope they catch him."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                  Did you hear the one about the %ra",
        "<ce>                 that got teleported to the bottom of",
        "<ce>               a dungeon? It's really funny! Oh. Sorry."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                   Hey! You're that %ra that killed",
        "<ce>                   the orc witch doctor! Good work!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                Ok, Ok. I guess I owe you one for that",
        "<ce>             incident with the orc shaman. He was magicked",
        "<ce>                      to look like a regular guy."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 Just stay away! I didn't mean to get",
        "<ce>              anyone hurt. That orc was magicked to look",
        "<ce>               like a regular guy. It's not my fault he",
        "<ce>                    teleported you into a dungeon."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I met _qgiver_ in ___qgiver_,",
        " who told me %g3 master,",
        " _master_, would pay _gold_ gold",
        " pieces for an unknown but certainly",
        " dangerous task. %G1 is staying in",
        " _meetingplace_ in __meetingplace_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The traitor =mmaster_, disguised as",
        " _master_, magicked me",
        " to ___dungeon_. If I ever",
        " get out, %g will regret our next meeting."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                Know me for who I really am. I am your",
        "<ce>                   mortal enemy, =mmaster_! I have a",
        "<ce>                    special fate in store for you."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                    Don't hurt me, %pcn! I didn't",
        "<ce>               know what _master_ was planning. I ain't",
        "<ce>               got no beef with you, honest. %G didn't",
        "<ce>                   tell me nothin', I swear, %g just",
        "<ce>                 paid me to send you to %g2. It's %g2",
        "<ce>                   you want, not me, right? I hear",
        "<ce>                     %g's moved to __hidingplace_.",
        "<ce>                          Look for %g2 there."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                   I don't know how you escaped from",
        "<ce>                   ___dungeon_, %pcf. It won't do you",
        "<ce>                   much good, though. Prepare to die!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   _master_? No, I don't think %g's",
        "<ce>                           from around here.",
        "                                     <--->",
        "<ce>                   _master_ is new in town. I'm not",
        "<ce>                         sure where %g's from."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                 _master_ has been asking around about",
        "<ce>                               some %ra.",
        "                                     <--->",
        "<ce>               _master_ is staying here in town. I hear",
        "<ce>               %g's been asking a lot of questions about",
        "<ce>               a %ra. You're a %ra, aren't you? Maybe",
        "<ce>                        %g was looking for you?"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " I have learned that =mmaster_",
        " is now hiding out in __hidingplace_."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "The orc shaman's chanting rises."
      ]
    }
  ]
};
