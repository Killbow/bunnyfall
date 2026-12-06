// Translated from vendor/dfu-quests/Quests/Y0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Y0C00Y00",
  "title": "Mehrunes Dagon's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/Y0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slaughter the frost daedra in ___mondung_, Mehrunes Dagon's straying child",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "See Dagon's agent _contact_ at _tavern_ in __tavern_ for the _artifact_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "mark": "_tavern_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "Dagon's prey has returned to Oblivion, and the _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The Mundal nights ran out before you claimed Dagon's _artifact_.",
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
      "item": "artifact Mehrunes_Razor anyInfo 1013"
    },
    "_questgiver_": {
      "person": "face 112 named Mehrunes_Dagon anyInfo 1011"
    },
    "_contact_": {
      "person": "face 239 faction The_Cabal female remote anyInfo 1012"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_monster_": {
      "foe": "is Frost_daedra"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ ",
        "place npc _contact_ at _tavern_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _contact_ "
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
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  So you want power? Yes, many covet",
        "<ce>                    power, yes, but so few know why.",
        "<ce>                      Want you _artifact_? Is very",
        "<ce>                       special, _artifact_. Very",
        "<ce>                   nice, yes yes. Just, do one thing,",
        "<ce>                   and you have it, mmmm. Child have",
        "<ce>                   I that needs to be punished, yes.",
        "<ce>                      You will do this for lovely,",
        "<ce>                        lovely _artifact_, yes?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               Scruh! Mortalcreature say no to Mehrunes",
        "<ce>               Dagon! Mortalcreature know you time means",
        "<ce>              nothing to Dagon, he remembers insult, yes.",
        "<ce>                Hamita too black for Mortalcreature, no,",
        "<ce>                        I ... will ... remember",
        "<ce>                                 %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>              Mmm, Mortalcreature brave, good good. Now,",
        "<ce>                  go to ___mondung_, kill frost daedra",
        "<ce>                there. It thinks safe, ha, we slaughter",
        "<ce>               frostflesh tight and everywhere. You kill",
        "<ce>                        it and go =contact_, %g2",
        "<ce>                        _contact_ in __tavern_.",
        "<ce>                   Got good good _artifact_ for you.",
        "<ce>                  Kill frost daedra and see _contact_",
        "<ce>                   before =1stparton_ Mundal nights.",
        "<ce>                       Go now, %pcn. Dagon waits."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Hello. %pcn, I trust?",
        "<ce>                      I'm _contact_. If you would",
        "<ce>              permit me, a word of advice: Mehrunes Dagon",
        "<ce>              may seem like a witless toad, but he isn't.",
        "<ce>               He knows that the frost daedra is not yet",
        "<ce>              dead, and you would do well to fulfill your",
        "<ce>                           contract with him."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Ah, you're %pcn, yes?",
        "<ce>                      _contact_ here. I understand",
        "<ce>               you successfully corrected one of Mehrunes",
        "<ce>                 Dagon's straying children. Excellent.",
        "<ce>                        Well, here is _artifact_",
        "<ce>               you were promised. Enjoy it. I don't think",
        "<ce>                    that we'll meet again. Goodbye."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There are cold winds blowing in from the direction of ___mondung_.",
        "<--->",
        "It's rather more cold lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Crazy =contact_ came through here, screaming about a %ra adventurer.",
        "<--->",
        "The stars of Mehrunes Dagon are blazing tonight."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It's considerably warmer than it has been lately.",
        "<--->",
        "The weather isn't as biting as it used to be."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Mehrunes Dagon is the Lord of Destruction, the most violent of the Daedra.",
        "<--->",
        "Dagon seems like an ignorant brute, but he is really rather cunning."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Really creepy =contact_ called _contact_ -- I saw %g2 in _tavern_.",
        "<--->",
        "Over %di of here there's a place called _tavern_. Look there."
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
        "%qdt: ",
        " The Daedric Prince Mehrunes Dagon",
        " wants me to slay a frost daedra in",
        " ___mondung_.  After the extermination",
        " is complete, I have =1stparton_ days",
        " to meet with _contact_ and receive",
        " _artifact_ for slaying the frost",
        " daedra for Mehrunes Dagon.",
        " %G will wait for me at _tavern_",
        " in __tavern_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Dagon's prey returns to Oblivion."
      ]
    }
  ]
};
