// Translated from vendor/dfu-quests/Quests/U0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "U0C00Y00",
  "title": "Boethiah's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/U0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Butcher the spellsword =monster_ in the fortress of ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "fail": {
          "task": "_readletter_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "friend",
        "text": "Find _mfriend_ of ___mfriend_, who warned =monster_ to run",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "task": "_S.09_"
        }
      },
      {
        "id": "hunt",
        "text": "Kill =monster_ in the hiding place _mfriend_ gave up, ___hideout_",
        "open": {
          "all": [
            {
              "task": "_S.08_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "done": {
          "task": "_mondead_"
        },
        "mark": "_hideout_"
      },
      {
        "id": "claim",
        "text": "Meet Boethiah's agent _qgfriend_ at __qgfriend_ in ___qgfriend_ for the _artifact_",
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
        "text": "Charitable =monster_ is butchered, and Boethiah's _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "=monster_ lives on, and Boethiah thinks you puny after all.",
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
      "item": "artifact Ebony_Mail anyInfo 1014"
    },
    "_letter_": {
      "item": "letter used 1040"
    },
    "_questgiver_": {
      "person": "face 112 named Boethiah anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian anyInfo 1011 rumors 1012"
    },
    "_mfriend_": {
      "person": "group Local_4.0 remote"
    },
    "_mondung_": {
      "place": "remote dungeon2"
    },
    "_hideout_": {
      "place": "remote dungeon6"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_escapetime_": {
      "clock": "00:00 0 flag 1 range 2 3"
    },
    "_monster_": {
      "foe": "is Spellsword"
    },
    "_monster1_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _mfriend_ ",
        "start timer _escapetime_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "_letter_ used do _readletter_ ",
        "place foe _monster_ at _mondung_ "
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
        "killed 1 _monster1_",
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
        "say 1003 ",
        "clear _npcclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_escapetime_ task:",
      "do": [
        "start timer _1stparton_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _escapetime_ and not _mondead_ ",
        "place item _letter_ at _mondung_ ",
        "remove foe _monster_",
        "place foe _monster1_ at _hideout_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "clicked npc _mfriend_ ",
        "reveal _hideout_ ",
        "log 1042 step 1 ",
        "say 1041 "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _mfriend_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Power, hah! Would a Mundus-crawling %ra",
        "<ce>             know what to do with real power? You mean you",
        "<ce>              want to be able to bully a few other mortals",
        "<ce>             around, don't you? Well, that can be arranged.",
        "<ce>              I want you to show me you have the mettle to",
        "<ce>              actually use what I give you. Will you kill",
        "<ce>                            someone for it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Pah, you make me sick. Don't summon",
        "<ce>                       me again, %pcf, unless you",
        "<ce>                  grow up or are looking for a fight."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Well, that's a start in the right direction,",
        "<ce>             anyhow. The spellsword I have in mind for you",
        "<ce>                   to butcher for power is =monster_,",
        "<ce>             a perfectly charming and charitable ass who's",
        "<ce>            been annoying the hell out of me for years. You",
        "<ce>             will find %g2 at %g3 fortress, a place called",
        "<ce>                     ___mondung_. Now, don't think",
        "<ce>                     that just because =monster_ is",
        "<ce>             a precious toff, %g doesn't know how to fight.",
        "<ce>            I want to make you work a little for this gift.",
        "<ce>                 After the murder, go meet _qgfriend_,",
        "<ce>                my agent in ___qgfriend_. Just look for",
        "<ce>                      a =qgfriend_ hanging out at",
        "<ce>                __qgfriend_. And don't keep %g2 waiting.",
        "<ce>              I'll tell %g2 you'll be there in =1stparton_",
        "<ce>                 days. That ought to be plenty of time.",
        "<ce>                           I'll be watching."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        Move along, %ra. We've",
        "<ce>                         nothing to talk about."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         So, you're %pcn. Hmm,",
        "<ce>                     you're not as puny as Boethiah",
        "<ce>                 suggested. Take that as a compliment.",
        "<ce>                   Also, take this. Boethiah crafted",
        "<ce>                 this _artifact_. She thinks it should",
        "<ce>                aid you in your search for power. She's",
        "<ce>                 interested in you, that's for certain.",
        "<ce>                  I know from her smile when she said",
        "<ce>                            the word 'puny.'"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The next time there's a vote for mayor, I'm casting mine for =monster_.",
        "<--->",
        "What a sweet, kind, and generous person that =monster_ is. A credit to %reg."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Who in Tamriel would want to assassinate =monster_? Thank %god %g's fine.",
        "<--->",
        "=monster_ had a run-in with an assassin. Luckily, the assassin was incompetent."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It's a tragedy for all of %reg. What monster would've killed =monster_?",
        "<--->",
        "%oth, I can't believe =monster_'s dead. Such a tragic, horrible waste."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is the name of that tough-talking =qgfriend_ over at __qgfriend_.",
        "<--->",
        "That's the name of that bully at __qgfriend_, off over to the %di."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is one of the Daedra Prince Boethiah's agents in Tamriel.",
        "<--->",
        "_qgfriend_ is a mean-spirited bully who works for the Daedra Prince Boethiah."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Boethiah is the Daedra Prince of Cruelty and Torture. Not a nice lady.",
        "<--->",
        "She's a Prince of Oblivion, one of the Daedric Regents, and a real killer."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_artifact_ protects its wearer from many kinds of harm. Fire and life-draining are the two commonly known."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I have made a contract with Boethiah,",
        " for the murder of a spellsword named =monster_,",
        " who lives in %g3 fortress of ___mondung_,",
        " in exchange for the artifact called _artifact_.",
        " I need to slay the spellsword and meet Boethiah's",
        " contact, _qgfriend_ in __qgfriend_",
        " of ___qgfriend_ in =1stparton_ days."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                You have kept your part of the bargain",
        "<ce>                  with Boethiah -- =monster_ is dead."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "=monster_:",
        " ",
        " Get out of ___mondung_ immediately!",
        " I have learned that Boethiah has",
        " arranged to have you killed.  We",
        " can discuss your imprudent behavior",
        " another time, but for now you should",
        " go to our usual meeting place.  When",
        " I have completed the arrangements for",
        " getting you out of %reg, I will come",
        " meet you myself.",
        " ",
        "<ce>                            Watch your back,",
        "<ce>                                    ",
        "<ce>                               _mfriend_",
        "<ce>                              ___mfriend_"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                   How did you get in here ... %oth!",
        "<ce>                         I knew =monster_ would",
        "<ce>                    get me killed one day.  Listen,",
        "<ce>                     since %g doesn't value my life",
        "<ce>                     enough not to leave my letter",
        "<ce>                      lying around, %g isn't worth",
        "<ce>                      protecting any longer.  You",
        "<ce>                      can find %g2 in ___hideout_.",
        "<ce>                    I wash my hands of %g2 at last."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "%qdt:",
        " =monster_ eluded me in",
        " ___mondung_, but I have",
        " learned that %g is now",
        " hiding in ___hideout_.",
        " %G will not get away a",
        " second time."
      ]
    }
  ]
};
