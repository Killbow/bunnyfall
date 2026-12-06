// Translated from vendor/dfu-quests/Quests/Z0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Z0C00Y00",
  "title": "Mephala's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/Z0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Get into the palace at __palace_ and assassinate the knight _enemy_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_palace_"
      },
      {
        "id": "claim",
        "text": "Meet Mephala's servant _qgfriend_ at __qgfriend_ in ___qgfriend_ for the _artifact_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_enemy_ is dead, Mephala is in a better mood, and her _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "You were late, as Mephala knew you would be, and the Blade went back to her.",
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
      "item": "artifact Ebony_Blade anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Mephala remote anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian remote anyInfo 1011"
    },
    "_enemy_": {
      "person": "face 1 factiontype Knightly_Guard remote"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Knight"
    },
    "_guards_": {
      "foe": "is Warrior"
    },
    "_bodyguard_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1020 step 0 ",
        "pc at _palace_ set _S.06_ ",
        "place npc _enemy_ at _palace_ "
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
        "when _npcclicked_ and not _mondead_ ",
        "say 1003",
        "clear _npcclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "create foe _guards_ every 2 minutes 10 times with 25% success ",
        "hide npc _enemy_ ",
        "place foe _monster_ at _palace_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _monster_ ",
        "create foe _bodyguard_ every 1 minutes 1 times with 100% success ",
        "say 1041 "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _guards_ saying 1040 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              I might have known it would be you. I ought",
        "<ce>            to never answer these summonings. Well, perhaps",
        "<ce>               it is natural for a worm to want to evolve",
        "<ce>                  into a wasp. Very well, %pcf, I will",
        "<ce>             give you power, but you must do something for",
        "<ce>               me first. I need someone to assassinate a",
        "<ce>              certain troublesome minor noble. Can I rely",
        "<ce>                            on you for that?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               That is just as well. I have better uses",
        "<ce>                 for my time than building a power base",
        "<ce>                   for ungrateful, lazy guttersnipes."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Well, that's something, anyhow. You can find",
        "<ce>                     this irksome official _enemy_",
        "<ce>              in __palace_, snug and secure in his palace,",
        "<ce>                as he believes. I don't know how you're",
        "<ce>             going to gain entry, but perhaps you will come",
        "<ce>             up with an idea. Perhaps. If you don't manage",
        "<ce>                  to kill yourself, go to ___qgfriend_",
        "<ce>              and I'll arrange for a servant to bring you",
        "<ce>                your new power source, the _artifact_. I",
        "<ce>                   will ask my servant _qgfriend_ to",
        "<ce>           wait for you for =1stparton_ days at __qgfriend_.",
        "<ce>                 Do not, please, be late. That is all."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     No, no, no, no! You kill the",
        "<ce>                          knight in __palace_",
        "<ce>                    first, then you come to see me!",
        "<ce>                        %oth, Mephala was right."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Good day, %pcf, I'm _qgfriend_.",
        "<ce>            Mephala told me that you might show up, but she",
        "<ce>             did cast some doubts about the chances of you",
        "<ce>                 surviving the encounter with _enemy_.",
        "<ce>           Well, it's a good thing I brought the Blade, then,",
        "<ce>              isn't it? Sorry if you got a bad talking-to",
        "<ce>                       from Mephala. With _enemy_",
        "<ce>               dead, she should be in a much better mood.",
        "<ce>                    And for that alone, I thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_enemy_ says %g can find %g3 way to the headquarters of the Dark Brotherhood.",
        "<--->",
        "The Dark Brotherhood must be terrified with _enemy_ working against them."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Dark Brotherhood sent someone to get _enemy_, but they couldn't kill %g2!",
        "<--->",
        "After that failed assassination attempt, _enemy_ has moved out of __palace_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_enemy_ must have been too close to finding the location of Nightside Asylum.",
        "<--->",
        "I guess the Dark Brotherhood heard about _enemy_ and %g3 ambitions."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is that snobby =qgfriend_ slumming in __qgfriend_, %di of here.",
        "<--->",
        "_qgfriend_ is the name of that =qgfriend_ %di of here in __qgfriend_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is one of Mephala's agents in %reg, operating out of __qgfriend_.",
        "<--->",
        "_qgfriend_ is a pawn of Mephala; %g's a =qgfriend_ at __qgfriend_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Mephala is the Daedra Regent of Murder, and Patroness of the Dark Brotherhood.",
        "<--->",
        "Mephala is one of the Princes of Oblivion whose sphere is Murder."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce> The _artifact_ is an artifact of vampiric power, draining its victim",
        " of life, even as it feeds its owner."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have made a contract with one of the Daedra",
        " Princes, Mephala -- I will slay an official",
        " named _enemy_ and she will give me",
        " an artifact called the _artifact_. Her contact",
        " _qgfriend_ will wait for me for =1stparton_",
        " days in __qgfriend_ of ___qgfriend_.",
        " The only other complication is that Mephala tells me",
        " that _enemy_ lives in the palace",
        " at __palace_. Could be difficult to",
        " get to %g2."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                       Mephala would be proud--",
        "<ce>                         _enemy_ is dead.  Time",
        "<ce>                          to make your escape."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>              Who are you and what are you doing in here?"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>           You sneaking assassins are all the same.  That's",
        "<ce>           why I decided to get myself some real protection.",
        "<ce>               =bodyguard_!  Wake up, you big oaf.  Kill!"
      ]
    }
  ]
};
