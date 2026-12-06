// Translated from vendor/dfu-quests/Quests/B0B71Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B71Y03",
  "title": "The Artifact",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B71Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "witch",
        "text": "Seek out the witch in ___dungeon1_ who knows where the artifact lies",
        "done": {
          "task": "_S.00_"
        },
        "mark": "_dungeon1_"
      },
      {
        "id": "child",
        "text": "Kidnap _child_ from _palace_ in __palace_ and bring her to _witch_",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.15_"
        },
        "fail": {
          "task": "_S.13_"
        },
        "mark": "_palace_"
      },
      {
        "id": "artifact",
        "text": "Find the artifact in ___dungeon2_",
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.23_"
        },
        "mark": "_dungeon2_"
      }
    ],
    "branches": [
      {
        "id": "child",
        "text": "A guard of _palace_ orders you to put _child_ down, or die.",
        "choices": [
          {
            "id": "release",
            "text": "Put _child_ down",
            "sets": "_S.13_"
          },
          {
            "id": "keep",
            "text": "Keep hold of her and fight your way out",
            "sets": "_S.14_"
          }
        ]
      }
    ],
    "success": "artifact",
    "outcomes": [
      {
        "id": "released",
        "text": "You put _child_ down and she went home. The artifact is lost to you; your honor is not.",
        "on": {
          "task": "_S.13_"
        },
        "pay": "lesser",
        "legal": 2
      },
      {
        "id": "artifact",
        "text": "You gave _child_ to the witch, and the artifact is yours.",
        "on": {
          "task": "_S.23_"
        },
        "pay": "own",
        "standing": {
          "The_Glenmoril_Witches": 3
        },
        "legal": -3
      },
      {
        "id": "failed",
        "text": "The artifact was never found.",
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
    "_aurielshield_": {
      "item": "artifact Auriels_Shield"
    },
    "_aurielsbow_": {
      "item": "artifact Auriels_Bow"
    },
    "_lordsmail_": {
      "item": "artifact Lords_Mail"
    },
    "_witch_": {
      "person": "face 1 faction The_Glenmoril_Witches remote"
    },
    "_child_": {
      "person": "face 211 faction Children female remote"
    },
    "_ruler_": {
      "person": "group Noble remote"
    },
    "_local_": {
      "person": "face 33 group Resident2 local"
    },
    "_questgiver_": {
      "person": "face 67 group Questor"
    },
    "_dungeon1_": {
      "place": "remote dungeon"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_dungeon2_": {
      "place": "remote dungeon"
    },
    "_finddaughter_": {
      "clock": "00:00 0 flag 17 range 1 2"
    },
    "_F.00_": {
      "foe": "is 2 Knight"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    },
    "_warrior_": {
      "foe": "is Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _finddaughter_ ",
        "reveal _dungeon1_ ",
        "log 1010 step 0 ",
        "pick one of _artifact1_ _artifact2_ _artifact3_ ",
        "pc at _palace_ set _S.10_ ",
        "place npc _child_ at _palace_ ",
        "place npc _witch_ at _dungeon1_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _witch_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _child_ say 1025 ",
        "create foe _F.00_ every 3 minutes 5 times with 30% success ",
        "create foe _battlemage_ every 4 minutes 5 times with 25% success ",
        "hide npc _child_ ",
        "add _child_ face ",
        "clear _S.00_"
      ]
    },
    {
      "head": "variable _finddaughter_",
      "do": []
    },
    {
      "head": "variable _artifact1_",
      "do": []
    },
    {
      "head": "variable _artifact2_",
      "do": []
    },
    {
      "head": "variable _artifact3_",
      "do": []
    },
    {
      "head": "_how1_ task:",
      "do": [
        "when _S.16_ and _artifact1_ ",
        "log 1011 step 1 "
      ]
    },
    {
      "head": "_how2_ task:",
      "do": [
        "when _S.16_ and _artifact2_ ",
        "log 1012 step 1 "
      ]
    },
    {
      "head": "_fire_ task:",
      "do": [
        "when _S.16_ and _artifact3_ ",
        "log 1013 step 1 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "create foe _warrior_ every 5 minutes 5 times with 50% success "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _warrior_ saying 1026 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "injured _battlemage_ ",
        "injured _F.00_ ",
        "prompt 1027 yes _S.13_ no _S.14_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "drop _child_ face ",
        "change repute with _local_ by +6 ",
        "change repute with _witch_ by -10 ",
        "end quest "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "change repute with _ruler_ by -50 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _S.01_ and not _S.13_ and _S.00_ ",
        "reveal _dungeon2_"
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _S.00_ and not _S.01_ "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _artifact1_ and _S.15_ ",
        "place item _aurielsbow_ at _dungeon2_ ",
        "log 1050 step 2 ",
        "say 1031 ",
        "drop _child_ face"
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _artifact2_ and _S.15_ ",
        "place item _aurielshield_ at _dungeon2_ ",
        "log 1051 step 2 ",
        "say 1032 ",
        "drop _child_ face"
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _artifact3_ and _S.15_ ",
        "place item _lordsmail_ at _dungeon2_ ",
        "log 1052 step 2 ",
        "say 1033 ",
        "drop _child_ face"
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "clicked item _aurielsbow_ ",
        "make _aurielsbow_ permanent ",
        {
          "raw": "_0x3c_ 19"
        }
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "clicked item _aurielshield_ ",
        "make _aurielshield_ permanent "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "clicked item _lordsmail_ ",
        "make _lordsmail_ permanent "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "when _S.20_ or _S.22_ or _S.21_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _S.00_ and _artifact1_",
        "say 1020 "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "when _S.00_ and _artifact2_",
        "say 1021 "
      ]
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "when _S.00_ and _artifact3_",
        "say 1022 "
      ]
    },
    {
      "head": "variable _love_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      A rumor has surfaced as to",
        "<ce>                     the whereabouts of an ancient",
        "<ce>                       artifact of power. This is",
        "<ce>                          a once in a lifetime",
        "<ce>                       opportunity. Are you up to",
        "<ce>                               it, %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Not the ambitious type, eh?",
        "<ce>                        Some other lucky knight",
        "<ce>                       will be sure to snap this",
        "<ce>                                one up."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       I thought I detected the",
        "<ce>                       gleam of ambition in your",
        "<ce>                         eyes %pcf. Supposedly,",
        "<ce>                       a witch living deep in the",
        "<ce>                         bowels of ___dungeon1_",
        "<ce>                      has discovered a clue about",
        "<ce>                       where to find this thing.",
        "<ce>                          I'd start with her."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                             Your quest is",
        "<ce>                               complete."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "So, you won that which you quested for. What would you have now?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I haven't anything to say to you, %pcf.",
        "<--->",
        "I wasted my breath talking to you before."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I embarked upon a quest to find a legendary",
        " artifact of power. The only clue",
        " _questgiver_ of __questgiver_",
        " was able to provide is that a witch hermited",
        " in ___dungeon1_ might know",
        " something about it."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The witch, _witch_,",
        " in ___dungeon1_ demanded",
        " that I kidnap _child_,",
        " in _palace_, in __palace_,",
        " her great granddaughter, and bring her",
        " to the witch if I am ever to find",
        " _aurielsbow_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " The witch, _witch_,",
        " in ___dungeon1_ demanded",
        " that I kidnap _child_,",
        " in _palace_, in __palace_,",
        " her great granddaughter, and bring her",
        " to the witch if I am ever to find",
        " _aurielshield_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The witch, _witch_,",
        " in ___dungeon1_ demanded",
        " that I kidnap _child_,",
        " in _palace_, in __palace_,",
        " her great granddaughter, and bring her",
        " to the witch if I am ever to find",
        " _lordsmail_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>              I am _witch_. So, you want _aurielshield_.",
        "<ce>          It is true that I know something of it. You must do",
        "<ce>            something for me if you wish to learn my secret.",
        "<ce>            Long ago, when I was young and your grandfather",
        "<ce>                  was less than a gleam in your great",
        "<ce>             grandmother's eye, I gave birth to a daughter.",
        "<ce>        I left the child to be raised by others, but now that my",
        "<ce>                   powers are waning, I need an heir.",
        "<ce>                 My daughter is long dead, but I have a",
        "<ce>                  great granddaughter of the right age",
        "<ce>                     named _child_. Bring her to me",
        "<ce>         within =finddaughter_ days and I will tell you what I",
        "<ce>               know of _aurielshield_. _child_'s parents",
        "<ce>           know nothing of her birthright and will certainly",
        "<ce>                    resist any attempt to take her.",
        "<ce>                     You will find her in _palace_",
        "<ce>                             in __palace_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>               I am _witch_. So, you want _aurielsbow_.",
        "<ce>          It is true that I know something of it. You must do",
        "<ce>            something for me if you wish to learn my secret.",
        "<ce>            Long ago, when I was young and your grandfather",
        "<ce>                  was less than a gleam in your great",
        "<ce>             grandmother's eye, I gave birth to a daughter.",
        "<ce>        I left the child to be raised by others, but now that my",
        "<ce>                   powers are waning, I need an heir.",
        "<ce>                 My daughter is long dead, but I have a",
        "<ce>                  great granddaughter of the right age",
        "<ce>                     named _child_. Bring her to me",
        "<ce>         within =finddaughter_ days and I will tell you what I",
        "<ce>                know of _aurielsbow_. _child_'s parents",
        "<ce>           know nothing of her birthright and will certainly",
        "<ce>                    resist any attempt to take her.",
        "<ce>                     You will find her in _palace_",
        "<ce>                             in __palace_."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                I am _witch_. So, you want _lordsmail_.",
        "<ce>          It is true that I know something of it. You must do",
        "<ce>            something for me if you wish to learn my secret.",
        "<ce>            Long ago, when I was young and your grandfather",
        "<ce>                  was less than a gleam in your great",
        "<ce>             grandmother's eye, I gave birth to a daughter.",
        "<ce>        I left the child to be raised by others, but now that my",
        "<ce>                   powers are waning, I need an heir.",
        "<ce>                 My daughter is long dead, but I have a",
        "<ce>                  great granddaughter of the right age",
        "<ce>                     named _child_. Bring her to me",
        "<ce>         within =finddaughter_ days and I will tell you what I",
        "<ce>                 know of _lordsmail_. _child_'s parents",
        "<ce>           know nothing of her birthright and will certainly",
        "<ce>                    resist any attempt to take her.",
        "<ce>                     You will find her in _palace_",
        "<ce>                             in __palace_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                      What are you doing!? I don't",
        "<ce>                       want to go with you. Help!",
        "<ce>                          Mommy, daddy, help!"
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>                          Intruder! Intruder!"
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>                          Put down _child_ or",
        "<ce>                     I will be forced to kill you."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                     Ah yes, my heir. What did you",
        "<ce>                      say its name was? _child_?",
        "<ce>                         Yes, %g will do fine.",
        "<ce>                         %pcn, you have earned",
        "<ce>                  the right to pursue _aurielshield_.",
        "<ce>                      The stars have told me that",
        "<ce>                    the path to _aurielshield_ leads",
        "<ce>                         through ___dungeon2_.",
        "<ce>                          That is all I know."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                     Ah yes, my heir. What did you",
        "<ce>                      say its name was? _child_?",
        "<ce>                         Yes, %g will do fine.",
        "<ce>                         %pcn, you have earned",
        "<ce>                   the right to pursue _aurielsbow_.",
        "<ce>                      The stars have told me that",
        "<ce>                     the path to _aurielsbow_ leads",
        "<ce>                         through ___dungeon2_.",
        "<ce>                          That is all I know."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>                     Ah yes, my heir. What did you",
        "<ce>                      say its name was? _child_?",
        "<ce>                         Yes, %g will do fine.",
        "<ce>                         %pcn, you have earned",
        "<ce>                    the right to pursue _lordsmail_.",
        "<ce>                      The stars have told me that",
        "<ce>                     the path to _lordsmail_ leads",
        "<ce>                         through ___dungeon2_.",
        "<ce>                          That is all I know."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "%qdt:",
        " _witch_ has told me that",
        " the path to _aurielshield_",
        " is through ___dungeon2_."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "%qdt:",
        " _witch_ has told me that",
        " the path to _aurielsbow_",
        " is through ___dungeon2_."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "%qdt:",
        " _witch_ has told me that",
        " the path to _lordsmail_",
        " is through ___dungeon2_."
      ]
    }
  ]
};
