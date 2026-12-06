// Translated from vendor/dfu-quests/Quests/X0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "X0C00Y00",
  "title": "Hircine's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/X0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Hunt Hircine's wereboar child to its den in ___mondung_ and end its misery",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Meet Hircine's contact _contact_ at __contact_ in ___contact_ for the _artifact_",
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
        "text": "The wereboar has had its lesson, the hunt is won, and Hircine's _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The quarry outran the hunter, and Hircine's offer ran out with the days.",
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
      "item": "artifact Hircine_Ring anyInfo 1013"
    },
    "_questgiver_": {
      "person": "face 112 named Hircine anyInfo 1011"
    },
    "_contact_": {
      "person": "face 238 faction The_Cabal female remote"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Wereboar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_",
        "reveal _mondung_",
        "log 1020 step 0",
        "place foe _monster_ at _mondung_"
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _mondead_ and _qgclicked_",
        "give pc _artifact_",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_",
        "say 1030",
        "create npc _contact_"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _contact_"
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest"
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _mondead_ and _qgclicked_",
        "say 1003",
        "clear _qgclicked_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  If you would not mind doing a small",
        "<ce>                    favor for me, I can put in your",
        "<ce>                  possession a most excellent reward,",
        "<ce>                      _artifact_. I have a child,",
        "<ce>                   apparently miserable with all the",
        "<ce>                    blessings I have given him, who",
        "<ce>                   needs ... what is the euphemism?",
        "<ce>                     To be taught a lesson? A very",
        "<ce>                    serious lesson. Does this sound",
        "<ce>                   like an agreeable contract, %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   I am gravely disappointed, %pct.",
        "                                     <--->",
        "<ce>                 Seldom am I summoned, even rarer are",
        "<ce>                    the occasions when I am free to",
        "<ce>                 answer a summoning. To be perfectly",
        "<ce>                  blunt, this was a waste of my very",
        "<ce>                            precious time."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Ah, good. This child of mine is a",
        "<ce>                  wereboar who has made his den in a",
        "<ce>                       place called ___mondung_.",
        "<ce>                You should have no trouble finding it.",
        "<ce>                   After you have put him out of his",
        "<ce>                 obvious misery, which should not take",
        "<ce>                  more than =1stparton_ days, go to a",
        "<ce>                place called __contact_ in ___contact_",
        "<ce>                and look for a person named _contact_.",
        "<ce>           If you arrive there within =1stparton_ days from",
        "<ce>                  now with the wereboar dead, %g will",
        "<ce>                         give you _artifact_.",
        "<ce>                  A pleasure doing business with you,",
        "<ce>                     %pct. Good luck and farewell."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                           Listen, %pcf, you",
        "<ce>                    and I both know that wereboar's",
        "<ce>                    still breathing. A contract is",
        "<ce>                              a contract."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Hello, %pcf. You made it.",
        "<ce>                     Hircine's impressed with you,",
        "<ce>                   which is no small accomplishment.",
        "<ce>                         Here's _artifact_ you",
        "<ce>                       were promised. Take care."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Real nasty squeals and grunts coming out of ___mondung_, %di of here.",
        "<--->",
        "I hear there's some kind of mad half-pig thing in ___mondung_ to the %di."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That pig-thing that was here ran up north, like there was something after it.",
        "<--->",
        "Wonder what would spook a wereboar, make it run away like it did."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Real quiet around ___mondung_ lately.",
        "<--->",
        "Wonder what happened to that pig-thing that used to run around these parts."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "The least of the daedra princes. He is their Master of the Hunt.",
        "<--->",
        "Hircine is supposed to be the creator of all lycanthropes."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Some weird-acting =contact_ in __contact_, %di of here.",
        "<--->",
        "A =contact_ by that name was in __contact_, %di of here, fairly recently."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                 I have no idea what _artifact_ does."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " In return for _artifact_",
        " I have been asked by the Daedra",
        " Prince Hircine to slay a wereboar",
        " in ___mondung_.",
        " The wereboar must be dead in =1stparton_ days,",
        " and I must be in __contact_ in ___contact_",
        " in =1stparton_ days to meet with _contact_,",
        " a =contact_, about _artifact_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                         The wereboar is dead,",
        "<ce>                        as you promised Daedra",
        "<ce>                            Prince Hircine."
      ]
    }
  ]
};
