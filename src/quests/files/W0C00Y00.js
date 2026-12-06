// Translated from vendor/dfu-quests/Quests/W0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "W0C00Y00",
  "title": "Hermaeus Mora's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/W0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill _enemy_, who went back on a contract with Hermaeus Mora, in the palace of __palace_",
        "done": {
          "task": "_mondead_"
        },
        "fail": {
          "item": "_magic_"
        },
        "mark": "_palace_"
      },
      {
        "id": "claim",
        "text": "Meet Mora's servant _contact_ in the library at __contact_ in ___contact_ for the _artifact_",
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
        "text": "_enemy_ is dead, and the _artifact_ opened its pages to you, but only once.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "spared",
        "text": "You spared _enemy_ for a _magic_, and Hermaeus Mora wanted blood, not trinkets.",
        "on": {
          "all": [
            {
              "not": {
                "task": "_mondead_"
              }
            },
            {
              "any": [
                {
                  "task": "_S.11_"
                },
                {
                  "item": "_magic_"
                }
              ]
            }
          ]
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The days ran out, and the _artifact_ stayed shut to you.",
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
      "item": "artifact Oghma_Infinium anyInfo 1013"
    },
    "_magic_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "face 112 named Hermaeus_Mora anyInfo 1012"
    },
    "_contact_": {
      "person": "group Librarian remote anyInfo 1011"
    },
    "_enemy_": {
      "person": "face 1 factiontype Province remote"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_L.01_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Spellsword"
    },
    "_guard1_": {
      "foe": "is Barbarian"
    },
    "_guard2_": {
      "foe": "is Ranger"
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
        "when _S.10_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "create foe _guard2_ every 3 minutes 5 times with 50% success ",
        "say 1030 "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _contact_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _mondead_ and _npcclicked_",
        "say 1003 ",
        "clear _npcclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "hide npc _enemy_ ",
        "restrain foe _monster_ ",
        "place foe _monster_ at _palace_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _monster_ ",
        "prompt 1035 yes yes no _no_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "get item _magic_ ",
        "place foe _monster_ at _L.01_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "create foe _guard1_ every 2 minutes 5 times with 35% success "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "toting _magic_ and _contact_ clicked ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.10_ and not _mondead_ ",
        "say 1045 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Power, yes, is an allusive but eloquent",
        "<ce>               prosecution. One of my minions possesses",
        "<ce>              an ancient tome called the Oghma Infinium,",
        "<ce>               which bequeaths great power on those who",
        "<ce>                 read its pages. If you exterminate a",
        "<ce>                 certain scrofulous patrician who has",
        "<ce>                aroused my displeasure, I will arrange",
        "<ce>                  a meeting between you and the book.",
        "<ce>                          Is this agreeable?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               You answer negatively. Am I to understand",
        "<ce>                that you sought power, but seek it for",
        "<ce>                 free? You ought to have sought wisdom",
        "<ce>                 instead, for that is what you need. I",
        "<ce>                 bid you a very disappointed goodbye."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Very well. This socialite I referred to",
        "<ce>                  resides at the palace of __palace_.",
        "<ce>                For the record, the name of your quarry",
        "<ce>                              is _enemy_.",
        "<ce>                 Kill %g2 and proceed to ___contact_,",
        "<ce>                      where my servant _contact_",
        "<ce>                 will wait for you in a library. I do",
        "<ce>                   not think there is anything to be",
        "<ce>                 gained by continuing this interview.",
        "<ce>                    Fail me not in this, %pcf, and",
        "<ce>                 the power thou craves will be thine."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        Listen, if you're %pcf,",
        "<ce>                       go back and kill _enemy_",
        "<ce>                     again. Hermaeus Mora tells me",
        "<ce>                       not to give you the book,",
        "<ce>                       'cause %g's still alive.",
        "<ce>                      I'm sorry, but that's that."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                %pcf, I underestimated you. I told Mora",
        "<ce>             you couldn't do it, but here you are, and all",
        "<ce>                  %reg is in an uproar over _enemy_'s",
        "<ce>                death. As promised, the book. Remember:",
        "<ce>                      you can only read it once.",
        "<ce>                         See you later, maybe."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They say _enemy_ got all %g3 power direct from the daedra themselves.",
        "<--->",
        "_enemy_ must have made a deal with the daedra. No one can be that lucky."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_enemy_ left %reg quick as you like. I guess %g3 past caught up with %g2.",
        "<--->",
        "You can cheat the daedra. _enemy_ did. Had to run away, but %g's still alive."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "What goes around, comes around. _enemy_ tried to cheat fate, so they say.",
        "<--->",
        "I can still hear _enemy_ bragging about cheating the daedra. What a fool."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Just a =contact_ who deals with the daedra.",
        "<--->",
        "Some =contact_ who practically lives at __contact_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "The Daedra Prince of Forbidden Knowledge, the wisest of the infernal ones.",
        "<--->",
        "Hermaeus Mora has a mind as old as Tamriel. And a body of slime."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "The Oghma Infinium is the book of knowledge. But knowledge can be forgotten.",
        "<--->",
        "It is the book that gifts its readers with stronger bodies and abler minds."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Daedric Prince Hermaeus Mora",
        " wants me to assassinate a spellsword who went",
        " back on a contract with him. _enemy_",
        " resides in the Palace of __palace_.",
        " In exchange for killing %g2 and getting to",
        " Hermaeus Mora's contact in ___contact_,",
        " _contact_, in =1stparton_ days or",
        " less, I will be given the book of knowledge,",
        " the Oghma Infinium. _contact_",
        " will be waiting in a library there."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                    Hermaeus Mora will be pleased--",
        "<ce>                        you have slain _enemy_."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>             No!  Wait!  I swear, I meant to pay Lord Mora",
        "<ce>                  back.  Don't kill me, I beg of you!",
        "<ce>            Here, spare my life and take this _magic_ back",
        "<ce>              to him as a token of my goodwill and a down",
        "<ce>               payment on what I owe.  Please, will you?"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>             Hmm, well, thanks for the _magic_, I guess...",
        "<ce>                   Now, let's get down to business."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>              You're telling me you let that little worm",
        "<ce>             live, and you bring me this pathetic _magic_",
        "<ce>               instead of _enemy_'s blood on your hands?",
        "<ce>             Hermaeus Mora will be very unhappy with this",
        "<ce>                                 news."
      ]
    }
  ]
};
