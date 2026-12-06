// Translated from vendor/dfu-quests/Quests/60C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "60C00Y00",
  "title": "Sheogorath's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/60C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Murder the battlemage =monster_ fatally in ___mondung_, and do not invite the mage to tea",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Find Sheogorath's servant _qgfriend_ in the lunatic asylum ___contactdung_ for the _artifact_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "mark": "_contactdung_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=monster_ will eat no posy pies now, and Sheogorath's _artifact_ is yours. Do not point it at anyone dear.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "_qgfriend_ went off to marry the unknown heir of Rowanda, and took the _artifact_ along.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Daedra"
  },
  "cast": {
    "_artifact_": {
      "item": "artifact Wabbajack anyInfo 1013"
    },
    "_questgiver_": {
      "person": "face 112 named Sheogorath anyInfo 1012"
    },
    "_qgfriend_": {
      "person": "face 1 group Innkeeper remote anyInfo 1011 rumors 1014"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_contactdung_": {
      "place": "remote dungeon3"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _contactdung_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ ",
        "place npc _qgfriend_ at _contactdung_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _npcclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _npcclicked_ and not _mondead_",
        "say 1003",
        "clear _npcclicked_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Oh, my. I bet ye weren't expecting me!",
        "<ce>               My unbrothers and nonsisters are sometimes",
        "<ce>                 a bit slow, so I step in for them. Too",
        "<ce>                 bad for thou. You'll just have to cut",
        "<ce>                  thy deal with me. Be quick about it!",
        "<ce>                 Before the hour of the pale be passed,",
        "<ce>                   have I plenty to do elsewhere. So!",
        "<ce>                     Power the %ra craves to rub on",
        "<ce>                   the body and ease the four hundred",
        "<ce>                 sores of mortal life? Yes, Sheogorath",
        "<ce>                  has power, power enough to pull the",
        "<ce>                  branches across the eyes of the moon",
        "<ce>                 and rain blood over Tamriel. For this",
        "<ce>                    power, wilt thou send someone an",
        "<ce>                       invitation to tea for me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     La, rejected by a squalid %ra",
        "<ce>                   with lice in its hair. How far has",
        "<ce>                   Sheogorath risen! I shall have to",
        "<ce>                    ask for a raise in my allowance.",
        "<ce>                             Tirrah, %pct."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                To tea, to a tea party with me! Go, go",
        "<ce>                     to a place called ___mondung_,",
        "<ce>                 where the object of my gallous desires",
        "<ce>                 doth trip and pose and wear blackberry",
        "<ce>                  crowns. Wait ... do not invite this",
        "<ce>                    battlemage to tea with me. Now I",
        "<ce>                        remember. This =monster_",
        "<ce>                    the name is. Kill %g2 to death,",
        "<ce>                murder %g2 fatally, that's what I wish.",
        "<ce>                     Then go from ___mondung_ to a",
        "<ce>                 lunatic asylum called ___contactdung_",
        "<ce>                         and see my =qgfriend_,",
        "<ce>                       _qgfriend_. _artifact_ for",
        "<ce>                you %g will have. Will wait for you for",
        "<ce>                  =1stparton_ days and then will go to",
        "<ce>                marry the unknown heir of Rowanda. Now I",
        "<ce>                     bid you a yapow and gazeenza."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    Excuse me, you don't know this,",
        "<ce>                   but I'm completely mad. And if you",
        "<ce>                  don't shove off, I'll vomit on you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Ah, nice of you to let me out of my",
        "<ce>                 cell, madam jailer. Sheogorath changed",
        "<ce>                 his mind and decided that he wanted to",
        "<ce>                         take =monster_ to tea",
        "<ce>                  after all. But when he found out, %g",
        "<ce>                  was dead, he decided that was best.",
        "<ce>                           That way =monster_",
        "<ce>                 wouldn't eat all the posy pies. Before",
        "<ce>                   I forget, here's _artifact_. Don't",
        "<ce>                            point it at me."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A mad battlemage is terrorizing the countryside around ___mondung_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>___mondung_ is quiet now that that =monster_ moved on, but %g'll be back,",
        "<ce>                              I'll wager."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Good riddance on the battlemage =monster_ in ___mondung_. I hear %g was mad as a magister.",
        "<--->",
        "So, someone finally killed that mad battlemage in ___mondung_. Thank %god."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is that mad, slobbering =qgfriend_ who lives in ___contactdung_.",
        "<--->",
        "<ce>  _qgfriend_ is that crazy =qgfriend_ that came to town a while back.",
        " They say %g actually lives in ___contactdung_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Sheogorath is the Daedra Prince of Insanity. Not a good one to count on.",
        "<--->",
        "Sheogorath is the Mad One, the Daedra who revels in chaos and lunacy."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_artifact_ is an ancient artifact with wildly random magical effects.",
        "<--->",
        "_artifact_ can transform its targets into other creatures."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_qgfriend_ is one of the Daedra Prince Sheogorath's most loyal servants.",
        "<--->",
        "_qgfriend_ is the name of the =qgfriend_ who is a slave of Sheogorath."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Daedra Prince Sheogorath has",
        " promised me an artifact called _artifact_",
        " in exchange for the death of a battlemage",
        " named =monster_. If this battlemage,",
        " who resides in a placed called ___mondung_,",
        " is dead and I meet Sheogorath's contact in",
        " ___contactdung_, _qgfriend_",
        " will give me _artifact_. But I have to",
        " have this all accomplished in =1stparton_ days."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     You have dispatched =monster_",
        "<ce>                    from this mortal plane.  Now to",
        "<ce>                   see if Sheogorath still remembers",
        "<ce>                            your agreement."
      ]
    }
  ]
};
