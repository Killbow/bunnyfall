// Translated from vendor/dfu-quests/Quests/L0B10Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B10Y03",
  "title": "Unauthorized Absence",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B10Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "cousin",
        "text": "Ask _contact_, =target_'s cousin, at __contact_ in ___contact_ where =target_ went",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_contact_"
      },
      {
        "id": "account",
        "text": "Find =target_ in ___mondung_ and do the accounting",
        "open": {
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "task": "_S.04_"
            }
          ]
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=target_ was no deserter but a vampire, and is at rest now. See a temple before you join the family.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=target_'s absence went unaccounted.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "face 176 group Innkeeper"
    },
    "_mondung_": {
      "place": "remote dungeon8"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_target_": {
      "foe": "is Vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "place foe _target_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.04_",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _contact_ ",
        "reveal _mondung_ ",
        "log 1012 step 1 ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "injured _target_ saying 1013 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "killed 1 _target_ saying 1014 "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.04_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   The Brotherhood prides itself on",
        "<ce>                   always knowing where each Brother",
        "<ce>                   is at all times. I could tell you",
        "<ce>                   where you were last Tirdas within",
        "<ce>                 a foot of dirt. One of our Brothers,",
        "<ce>                  however, has disappeared and while",
        "<ce>                  on assignment. You will attempt to",
        "<ce>                            find =target_,",
        "<ce>                  and, unless %g has suitable excuse",
        "<ce>                   for %g3 absence, you will account",
        "<ce>                    %g2. I trust you have time for",
        "<ce>                              this, yes?",
        "                                     <--->",
        "<ce>                  As you know, no one ever leaves the",
        "<ce>                   Dark Brotherhood. One Brother has",
        "<ce>                   disappeared on assignment, and we",
        "<ce>                         must know if =target_",
        "<ce>                    is dead or alive. You have been",
        "<ce>                      picked for this assignment."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Truly? Well, I suppose you're",
        "<ce>                   entitled to refuse an occasional",
        "<ce>                              assignment."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                          Good. =target_ has",
        "<ce>                      a cousin in ___contact_ --",
        "<ce>                          a =contact_ called",
        "<ce>                             _contact_ who",
        "<ce>                   generally can be found at a place",
        "<ce>                        called __contact_. Talk",
        "<ce>                  to %g2 -- firmly -- and find where",
        "<ce>                %g3 cousin is. I'll give you =queston_",
        "<ce>                  days to take care of this business",
        "<ce>                              and return."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                            =target_ was a",
        "<ce>                   vampire? Well, that does explain",
        "<ce>                    things. If you haven't already,",
        "<ce>                      you'll want to get yourself",
        "<ce>                   healed at a temple, so you don't",
        "<ce>                         end up in =target_'s",
        "<ce>                         bloodsucking family."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Nobody, but nobody, doublecrosses the Dark Brotherhood.",
        "<--->",
        "=target_ supposedly went after some baron somewhere in %reg before %g vanished."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Some say that =target_ is dead. But others have seen %g2 ... at night only."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Funny, the Brotherhood offing that bloodsucker. You'd think they'd get along.",
        "<--->",
        "Apparently, =target_'s last target was more than %g expected him to be."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello, %pcf. I hope you've had a priest look at you after that vampire battle."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     I have nothing but scorn for",
        "<ce>                   those who fail their assignments.",
        "<ce>                        Begone with you, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the Dark Brotherhood,",
        " in ___qgiver_ wants me to track",
        " down a Brother who disappeared,",
        " and, if no reasonable explanation",
        " is offered, to do the accounting.",
        " This character, named =target_,",
        " has a cousin living in ___contact_,",
        " a =contact_ named _contact_.",
        " I have =queston_ days to find what",
        " this cousin knows, track =target_",
        " down, and get back to __qgiver_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                     I haven't heard from =target_",
        "<ce>              since %g went off looking for that baron in",
        "<ce>                     ___mondung_. Weird character,",
        "<ce>               that baron. Never came around during the",
        "<ce>               day, lived in that creepy place. It's no",
        "<ce>               wonder someone wanted him dead. Still, if",
        "<ce>                 someone was going to stop my cousin's",
        "<ce>              career in the Brotherhood, I wouldn't have",
        "<ce>                    expected him to be that skinny,",
        "<ce>                              pale baron."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _contact_ told me that",
        " =target_ went to",
        " ___mondung_, looking for",
        " some mysterious baron for an accounting.",
        " ___mondung_ will be my next stop."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                      \"Let me share with you the",
        "<ce>                    immortality the baron gave me,\"",
        "<ce>                           =target_ hisses."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                         The Vampire, =target_",
        "<ce>                          is at last at rest."
      ]
    }
  ]
};
