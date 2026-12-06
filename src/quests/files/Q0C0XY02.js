// Translated from vendor/dfu-quests/Quests/Q0C0XY02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C0XY02",
  "title": "A Treacherous Gift",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C0XY02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "gift",
        "text": "Give the _jewelry_ to _man_ at _tavern_ in __tavern_, as a gift from an old lover",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "return",
        "text": "Return to ==qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "any": [
            {
              "task": "_reward_"
            },
            {
              "task": "_S.08_"
            }
          ]
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_man_ wore the coven's gift, and now looks as foul as he truly is.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "slain",
        "text": "You killed what _man_ became. It was too quick a death for ==qgiver_, who cursed you with the pox for it.",
        "on": {
          "task": "_S.08_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_man_ laughs still at what he owes ==qgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_jewelry_": {
      "item": "trinket"
    },
    "_mitem_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_daedra_": {
      "person": "face 1 factiontype Daedra remote"
    },
    "_man_": {
      "person": "faction Dancers male remote"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_zombie_": {
      "foe": "is Zombie"
    },
    "_harpy_": {
      "foe": "is Harpy"
    },
    "_daedroth_": {
      "foe": "is Daedroth"
    },
    "_giant_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _daedra_ ",
        "start timer _queston_ ",
        "log 1020 step 0 ",
        "get item _jewelry_ ",
        "place npc _man_ at _tavern_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "toting _jewelry_ and _man_ clicked ",
        "pick one of _S.04_ _S.02_ _S.03_ _S.05_ ",
        "hide npc _man_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "place foe _giant_ at _tavern_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "place foe _harpy_ at _tavern_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "place foe _daedroth_ at _tavern_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _zombie_ at _tavern_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "killed 1 _giant_ ",
        "killed 1 _harpy_ ",
        "killed 1 _zombie_ ",
        "killed 1 _daedroth_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _qgclicked_ and _S.06_ ",
        "say 1012",
        "change repute with _man_ by -15 ",
        "make pc ill with Witches'_Pox ",
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ and not _S.06_ ",
        "give pc _mitem_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _S.10_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     Thou wouldst help ==qgiver_,",
        "<ce>                    %pcf? Many come to us for aid,",
        "<ce>                   and then turn from us once their",
        "<ce>                   wishes have been met, their oaths",
        "<ce>                    are curses, their promises are",
        "<ce>                    abominations. For the gratitude",
        "<ce>                         of ==qgiver_, wouldst",
        "<ce>                     thou punish one transgressor",
        "<ce>                          for the sisterhood?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Not even that wouldst thou do?",
        "<ce>                         %oth, by ==daedra_, I",
        "<ce>                  suppose it is better not to promise",
        "<ce>                  what thou cannot deliver, yet still",
        "<ce>                            I am aggrieved."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Wilt thou truly? If thou wilt, a fine",
        "<ce>                        _mitem_ will be crafted",
        "<ce>                for thee. Now, journey thou to farthest",
        "<ce>                     __tavern_ and seek he who has",
        "<ce>                    betrayed us, a villainous =man_",
        "<ce>                       who calls %g2-self _man_.",
        "<ce>                Give to %g2 this _jewelry_, tell %g2 it",
        "<ce>                is a gift from %g3 old lover, and then",
        "<ce>                 come back to us. Thou must to hurry,",
        "<ce>                 for the _jewelry_ will transform %g3",
        "<ce>                 outerself to a semblance of %g3 inner",
        "<ce>                        beauty. ==qgiver_ wilt",
        "<ce>                  expect thee in =queston_ days. May",
        "<ce>                        ==daedra_ smile on thy",
        "<ce>                             sacred quest."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Good %pcf, thy promise to",
        "<ce>                      ==qgiver_ is fulfilled.",
        "<ce>                         Here is the _mitem_ I",
        "<ce>                         promised. Poor _man_.",
        "<ce>                I hope they allow %g2 to suffer deeply,",
        "<ce>                      before %g is put to death."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_man_ is a true example of a self-made =man_. A marvel to behold.",
        "<--->",
        "==qgiver_ can be extremely vengeful."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_man_ is laughing at the idea that %g owes anything to ==qgiver_.",
        "<--->",
        "_man_ has left __tavern_. And %g will be sorely missed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_man_ transformed into a horrible beast before the tavernfolk at _tavern_.",
        "<--->",
        "_man_ must have been trafficking with daedra. %oth, what a fate."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Truly, I hope thou art enjoying thy _mitem_, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      Our vengeance against _man_",
        "<ce>                 is not complete! Get thee from here,",
        "<ce>                 or %g3 deserved fate wilt be visited",
        "<ce>                           upon thou, %pcf."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         _man_ thanks you for",
        "<ce>                   the _jewelry_. %G tries it on as",
        "<ce>                 you are telling %g2 who sent it. %G3",
        "<ce>                   eyes light up in fear at the name",
        "<ce>                      of ==qgiver_, and then the",
        "<ce>                          fear turns to pain."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                     Thou wert not to kill _man_,",
        "<ce>                   merely give to %g2 the _jewelry_!",
        "<ce>                         Oaf! Assassin! _man_",
        "<ce>                was to suffer deeply for %g3 insolence,",
        "<ce>                       not be painlessly slain.",
        "<ce>                            ==daedra_ curse",
        "<ce>                              thee, %pcf."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " ==qgiver_ of",
        " %reg has sent me to bring a",
        " _jewelry_ to a =man_ by the name of",
        " _man_ in __tavern_.",
        " I was told to move hastily for the",
        " _jewelry_ would \"transform %g3",
        " outerself to a semblance of %g3",
        " inner beauty.\" I must have the",
        " _jewelry_ in %g3 hands and",
        " get back with ==qgiver_ in",
        " no more than =queston_ days."
      ]
    }
  ]
};
