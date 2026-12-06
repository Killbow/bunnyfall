// Translated from vendor/dfu-quests/Quests/90C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "90C00Y00",
  "title": "Vaernima's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/90C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the _monster_ in ___mondung_, the faithless servant who spurned Vaernima",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Bring the lich's dust on your hands to _qgfriend_ at __qgfriend_ in ___qgfriend_ for the _artifact_",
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
        "text": "The lich is dust, and Vaernima's servant gave you the _artifact_. Your sins will reach Vaernima embellished.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The days ran out, and Vaernima's Skull went to some other corruptible soul.",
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
      "item": "artifact Skull_of_Corruption anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Vaernima anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian anyInfo 1011 rumors 1012"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Lich"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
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
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1015 "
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
        "clear _npcclicked_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    A very wise %ra once said that",
        "<ce>                   power corrupts, and absolute power",
        "<ce>                   is absolutely fabulous. That's why",
        "<ce>                    I am going to help you. Now, I'm",
        "<ce>                  sure you have certain moral problems",
        "<ce>                  with murdering an innocent who never",
        "<ce>                   hurt you in any way. But you'll do",
        "<ce>                 it to win my Skull of Corruption, yes?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                          No? Why ... you ...",
        "<ce>                        contemptible, sniveling,",
        "<ce>                        virtuous, sterling piece",
        "<ce>                        of goblin snot! I'm not",
        "<ce>                       going to waste my precious",
        "<ce>                          time with anyone so",
        "<ce>                           poisonously moral."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Grand. The particular innocent I have in",
        "<ce>                      mind is a _monster_. You're",
        "<ce>               probably thinking, an innocent lich? Well,",
        "<ce>                    innocent to you. To me, he is a",
        "<ce>                  treacherous former servant who took",
        "<ce>                all the power I offered him, and ignored",
        "<ce>                my orders. You will find his cadaverous",
        "<ce>                        presence in ___mondung_.",
        "<ce>                He's nervous, so be ready for a battle.",
        "<ce>                After your victory, go to ___qgfriend_,",
        "<ce>                  and look for my servant _qgfriend_,",
        "<ce>                      a =qgfriend_ at __qgfriend_."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       Why, you treacherous %ra.",
        "<ce>                    Are you pretending you've slain",
        "<ce>                   the lich to get your grabby hands",
        "<ce>                    on the Skull? Vaernima would be",
        "<ce>                     amused, but, alas, I am under",
        "<ce>                     strict orders. Come back when",
        "<ce>                    you've fulfilled your contract."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 So, did the lich cough up a cloud of",
        "<ce>                     dust when it died? _qgfriend_",
        "<ce>                    here, %pcf. Vaernima will be so",
        "<ce>                   pleased with the news. I hope you",
        "<ce>                   won't mind if I embellish a little",
        "<ce>                  about some horrible outrageous sins",
        "<ce>                   you committed in your journey. Here",
        "<ce>                   is _artifact_. Use it whenever you",
        "<ce>                  want a target to be faced with their",
        "<ce>                     darkest side. Farewell, %pcf,",
        "<ce>                              but do bad."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There is a curse on this land while that lich remains in ___mondung_.",
        "<--->",
        "If only some great hero would come to slay that ancient lich in ___mondung_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That lich left ___mondung_, but it's not dead. It'll be back when it's ready.",
        "<--->",
        "I'm just happy that lich is gone, even if it isn't dead."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear %god sent us an angel to rid ___mondung_ of that accursed lich.",
        "<--->",
        "We may never know who destroyed that lich in ___mondung_, but he's in our prayers."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is that creepy =qgfriend_ over at __qgfriend_ to the %di.",
        "<--->",
        "_qgfriend_ is the foul-smelling =qgfriend_ I saw at __qgfriend_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is one of Vaernima's agents of corruption in %reg.",
        "<--->",
        "_qgfriend_ is one of Vaernima's dirty little spreaders of corruption."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Vaernima is the Daedra Lady of Corruption and Decay. Not nice to look at.",
        "<--->",
        "Vaernima is a Regent of Oblivion, and her sphere is Corruption and Decay."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The Skull of Corruption creates dark and oppositional duplicates of a target.",
        "<--->",
        "The Skull brings forth a target's dark half from Vaernima's plane of Oblivion."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                     You have slain the _monster_,",
        "<ce>                  fulfilling your part of the bargain",
        "<ce>                          with Lady Vaernima."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have made a contract with the Daedra Prince Vaernima.",
        " She will order her agent in ___qgfriend_",
        " to give me her artifact, _artifact_, if",
        " I can meet %g2 at __qgfriend_ with the",
        " dust of a certain _monster_ on my hands",
        " in =1stparton_ days or less.",
        " All I know about the _monster_ is that it",
        " lives in ___mondung_."
      ]
    }
  ]
};
